// Pruebas de inscripciones (CL14): respuestas de la API y regla de cupos con peticiones simultáneas.
// Se ejecutan con:  npm test
// No necesitan base de datos: el controlador se prueba con el modelo simulado, y el modelo se
// prueba contra una "base falsa" en memoria que imita el bloqueo SELECT ... FOR UPDATE de PostgreSQL.

const { test, describe, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');

const permitirRoles = require('../src/middlewares/roles');
const inscripcionModel = require('../src/models/inscripcionModel');
const inscripcionesController = require('../src/controllers/inscripcionesController');
const { pool } = require('../src/config/db');

afterEach(() => {
  mock.restoreAll();
});

// ---------------------------------------------------------------------------
// Ayudas
// ---------------------------------------------------------------------------

async function ejecutar(manejador, req) {
  let status = 200;
  let body;
  const res = {
    status(codigo) {
      status = codigo;
      return this;
    },
    json(cuerpo) {
      body = cuerpo;
      return this;
    },
  };
  await manejador(req, res);
  return { status, body };
}

const estudiante = { id: 10, rol: 'estudiante' };

// Base falsa en memoria. Imita lo que importa de PostgreSQL para esta regla:
// SELECT ... FOR UPDATE sobre el evento hace esperar a las demás transacciones hasta COMMIT/ROLLBACK.
// Con { sinBloqueo: true } ese bloqueo no existe, para demostrar que la prueba sí detecta la carrera.
function instalarBaseFalsa({ cupo = 1, eventoExiste = true, sinBloqueo = false } = {}) {
  const inscripciones = [];
  let siguienteId = 1;
  let ocupado = false;
  const cola = [];

  const pedirBloqueo = () =>
    new Promise((resolver) => {
      if (sinBloqueo || !ocupado) {
        ocupado = !sinBloqueo;
        resolver();
      } else {
        cola.push(resolver);
      }
    });
  const soltarBloqueo = () => {
    const siguiente = cola.shift();
    if (siguiente) siguiente();
    else ocupado = false;
  };

  mock.method(pool, 'connect', async () => {
    let tengoBloqueo = false;
    return {
      async query(sql, params = []) {
        const texto = sql.replace(/\s+/g, ' ').trim();
        // Cede el turno en cada consulta para que las peticiones simultáneas se mezclen de verdad.
        await new Promise((resolver) => setImmediate(resolver));

        if (texto === 'BEGIN') return { rowCount: 0, rows: [] };
        if (texto === 'COMMIT' || texto === 'ROLLBACK') {
          if (tengoBloqueo) {
            tengoBloqueo = false;
            soltarBloqueo();
          }
          return { rowCount: 0, rows: [] };
        }
        if (texto.includes('FROM eventos') && texto.includes('FOR UPDATE')) {
          if (!eventoExiste) return { rowCount: 0, rows: [] };
          await pedirBloqueo();
          tengoBloqueo = !sinBloqueo;
          return { rowCount: 1, rows: [{ cupo }] };
        }
        if (texto.startsWith('SELECT 1 FROM inscripciones')) {
          const hay = inscripciones.some((i) => i.id_usuario === params[0] && i.id_evento === params[1] && !i.cancelada);
          return { rowCount: hay ? 1 : 0, rows: hay ? [{}] : [] };
        }
        if (texto.includes('COUNT(*)')) {
          return { rowCount: 1, rows: [{ total: inscripciones.filter((i) => i.id_evento === params[0] && !i.cancelada).length }] };
        }
        if (texto.startsWith('INSERT INTO inscripciones')) {
          let fila = inscripciones.find(i=>i.id_usuario===params[0] && i.id_evento===params[1]);
          if (fila) { fila.cancelada=false; fila.asistio=false; } else { fila={ id:siguienteId++,id_usuario:params[0],id_evento:params[1],asistio:false,cancelada:false }; inscripciones.push(fila); }
          return { rowCount: 1, rows: [{ id: fila.id, id_evento: fila.id_evento, asistio: false }] };
        }
        if (texto.startsWith('UPDATE inscripciones SET cancelada')) {
          const fila=inscripciones.find(i=>i.id_usuario===params[0] && i.id_evento===params[1] && !i.cancelada);
          if(fila){fila.cancelada=true;fila.asistio=false;}
          return {rowCount:fila?1:0,rows:[]};
        }
        throw new Error(`Consulta no prevista en la base falsa: ${texto}`);
      },
      release() {},
    };
  });

  return { inscripciones };
}

// ---------------------------------------------------------------------------
// Rol
// ---------------------------------------------------------------------------

describe('Solo los estudiantes pueden inscribirse', () => {
  test('un organizador recibe 403', async () => {
    let paso = false;
    const res = {
      codigo: null,
      status(c) {
        this.codigo = c;
        return this;
      },
      json() {
        return this;
      },
    };
    await permitirRoles('estudiante')({ usuario: { id: 2, rol: 'organizador' } }, res, () => {
      paso = true;
    });
    assert.equal(res.codigo, 403);
    assert.equal(paso, false);
  });
});

// ---------------------------------------------------------------------------
// Controlador: códigos HTTP y mensajes del contrato (docs/acuerdos-api.md)
// ---------------------------------------------------------------------------

describe('POST /eventos/:id/inscribirse', () => {
  test('inscripción correcta: 201 con la inscripción y los cupos que quedan', async () => {
    mock.method(inscripcionModel, 'inscribir', async () => ({
      inscripcion: { id: 5, id_evento: 1, asistio: false },
      cuposDisponibles: 11,
    }));
    const r = await ejecutar(inscripcionesController.inscribirse, { params: { id: '1' }, usuario: estudiante });
    assert.equal(r.status, 201);
    assert.deepEqual(r.body, { inscripcion: { id: 5, id_evento: 1, asistio: false }, cupos_disponibles: 11 });
  });

  test('usa el id del token y nunca uno que venga del cliente', async () => {
    const modelo = mock.method(inscripcionModel, 'inscribir', async () => ({ cupoAgotado: true }));
    await ejecutar(inscripcionesController.inscribirse, {
      params: { id: '1' },
      usuario: estudiante,
      body: { id_usuario: 999 },
    });
    assert.deepEqual(modelo.mock.calls[0].arguments, [1, 10]);
  });

  test('evento lleno: 409 con el mensaje fijo', async () => {
    mock.method(inscripcionModel, 'inscribir', async () => ({ cupoAgotado: true }));
    const r = await ejecutar(inscripcionesController.inscribirse, { params: { id: '1' }, usuario: estudiante });
    assert.equal(r.status, 409);
    assert.equal(r.body.error, 'El evento ya no tiene cupos disponibles');
  });

  test('doble inscripción: 409 con el mensaje fijo', async () => {
    mock.method(inscripcionModel, 'inscribir', async () => ({ yaInscrito: true }));
    const r = await ejecutar(inscripcionesController.inscribirse, { params: { id: '1' }, usuario: estudiante });
    assert.equal(r.status, 409);
    assert.equal(r.body.error, 'Ya estás inscrito en este evento');
  });

  test('evento inexistente: 404', async () => {
    mock.method(inscripcionModel, 'inscribir', async () => ({ eventoNoExiste: true }));
    const r = await ejecutar(inscripcionesController.inscribirse, { params: { id: '999' }, usuario: estudiante });
    assert.equal(r.status, 404);
    assert.equal(r.body.error, 'Evento no encontrado');
  });

  test('id inválido: 404 sin tocar la base', async () => {
    const modelo = mock.method(inscripcionModel, 'inscribir', async () => ({}));
    for (const id of ['abc', '0', '-3', '1;DROP TABLE inscripciones']) {
      const r = await ejecutar(inscripcionesController.inscribirse, { params: { id }, usuario: estudiante });
      assert.equal(r.status, 404, `el id "${id}" debería dar 404`);
    }
    assert.equal(modelo.mock.callCount(), 0);
  });

  test('si la base falla: 500 con mensaje genérico', async () => {
    mock.method(console, 'error', () => {});
    mock.method(inscripcionModel, 'inscribir', async () => {
      throw new Error('detalle interno que no debe filtrarse');
    });
    const r = await ejecutar(inscripcionesController.inscribirse, { params: { id: '1' }, usuario: estudiante });
    assert.equal(r.status, 500);
    assert.equal(r.body.error, 'Error interno del servidor');
  });
});

describe('DELETE /eventos/:id/inscripcion', () => {
  test('cancelación correcta: 200 con los cupos liberados', async () => {
    mock.method(inscripcionModel, 'cancelar', async () => ({ cuposDisponibles: 12 }));
    const r = await ejecutar(inscripcionesController.cancelar, { params: { id: '1' }, usuario: estudiante });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { mensaje: 'Inscripción cancelada', cupos_disponibles: 12 });
  });

  test('si no estaba inscrito: 404 "No estás inscrito en este evento"', async () => {
    mock.method(inscripcionModel, 'cancelar', async () => ({ noInscrito: true }));
    const r = await ejecutar(inscripcionesController.cancelar, { params: { id: '1' }, usuario: estudiante });
    assert.equal(r.status, 404);
    assert.equal(r.body.error, 'No estás inscrito en este evento');
  });

  test('evento inexistente: 404', async () => {
    mock.method(inscripcionModel, 'cancelar', async () => ({ eventoNoExiste: true }));
    const r = await ejecutar(inscripcionesController.cancelar, { params: { id: '999' }, usuario: estudiante });
    assert.equal(r.status, 404);
    assert.equal(r.body.error, 'Evento no encontrado');
  });
});

describe('GET /mis-inscripciones', () => {
  test('pide al modelo solo las inscripciones del usuario del token', async () => {
    const lista = [
      { id: 5, id_evento: 1, asistio: false, evento: { id: 1, titulo: 'Feria', fecha: '2026-12-15', lugar: 'Auditorio' } },
    ];
    const modelo = mock.method(inscripcionModel, 'listarPorUsuario', async () => lista);
    const r = await ejecutar(inscripcionesController.misInscripciones, { usuario: estudiante });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { inscripciones: lista });
    assert.deepEqual(modelo.mock.calls[0].arguments, [10]);
  });

  test('sin inscripciones devuelve una lista vacía', async () => {
    mock.method(inscripcionModel, 'listarPorUsuario', async () => []);
    const r = await ejecutar(inscripcionesController.misInscripciones, { usuario: estudiante });
    assert.deepEqual(r.body, { inscripciones: [] });
  });
});

// ---------------------------------------------------------------------------
// Modelo: la regla de negocio de los cupos, incluso con peticiones simultáneas
// ---------------------------------------------------------------------------

describe('Regla de cupos (modelo)', () => {
  test('se inscribe mientras haya cupo y baja los cupos disponibles', async () => {
    instalarBaseFalsa({ cupo: 3 });
    const a = await inscripcionModel.inscribir(1, 10);
    const b = await inscripcionModel.inscribir(1, 11);
    assert.equal(a.cuposDisponibles, 2);
    assert.equal(b.cuposDisponibles, 1);
    assert.equal(a.inscripcion.asistio, false);
  });

  test('con el evento lleno rechaza la inscripción', async () => {
    instalarBaseFalsa({ cupo: 1 });
    await inscripcionModel.inscribir(1, 10);
    const r = await inscripcionModel.inscribir(1, 11);
    assert.deepEqual(r, { cupoAgotado: true });
  });

  test('no permite inscribirse dos veces al mismo evento', async () => {
    const base = instalarBaseFalsa({ cupo: 5 });
    await inscripcionModel.inscribir(1, 10);
    const r = await inscripcionModel.inscribir(1, 10);
    assert.deepEqual(r, { yaInscrito: true });
    assert.equal(base.inscripciones.length, 1);
  });

  test('si ya estaba inscrito y el evento está lleno, avisa "ya inscrito" y no "sin cupos"', async () => {
    instalarBaseFalsa({ cupo: 1 });
    await inscripcionModel.inscribir(1, 10);
    const r = await inscripcionModel.inscribir(1, 10);
    assert.deepEqual(r, { yaInscrito: true });
  });

  test('evento inexistente', async () => {
    instalarBaseFalsa({ eventoExiste: false });
    assert.deepEqual(await inscripcionModel.inscribir(999, 10), { eventoNoExiste: true });
    assert.deepEqual(await inscripcionModel.cancelar(999, 10), { eventoNoExiste: true });
  });

  test('DOS estudiantes piden el ÚLTIMO cupo a la vez: solo uno lo consigue', async () => {
    const base = instalarBaseFalsa({ cupo: 1 });
    const resultados = await Promise.all([inscripcionModel.inscribir(1, 10), inscripcionModel.inscribir(1, 11)]);

    assert.equal(resultados.filter((r) => r.inscripcion).length, 1);
    assert.equal(resultados.filter((r) => r.cupoAgotado).length, 1);
    assert.equal(base.inscripciones.length, 1);
  });

  test('10 estudiantes a la vez para 3 cupos: entran exactamente 3', async () => {
    const base = instalarBaseFalsa({ cupo: 3 });
    const resultados = await Promise.all(
      Array.from({ length: 10 }, (_, i) => inscripcionModel.inscribir(1, 100 + i))
    );

    assert.equal(resultados.filter((r) => r.inscripcion).length, 3);
    assert.equal(resultados.filter((r) => r.cupoAgotado).length, 7);
    assert.equal(base.inscripciones.length, 3);
  });

  test('el mismo estudiante con doble clic simultáneo: una sola inscripción', async () => {
    const base = instalarBaseFalsa({ cupo: 5 });
    const resultados = await Promise.all([inscripcionModel.inscribir(1, 10), inscripcionModel.inscribir(1, 10)]);

    assert.equal(resultados.filter((r) => r.inscripcion).length, 1);
    assert.equal(resultados.filter((r) => r.yaInscrito).length, 1);
    assert.equal(base.inscripciones.length, 1);
  });

  test('control: SIN el bloqueo FOR UPDATE la carrera sí ocurre (la prueba detecta el problema)', async () => {
    const base = instalarBaseFalsa({ cupo: 1, sinBloqueo: true });
    await Promise.all([inscripcionModel.inscribir(1, 10), inscripcionModel.inscribir(1, 11)]);
    assert.equal(base.inscripciones.length, 2, 'sin bloqueo se supera el cupo de 1');
  });

  test('cancelar libera el cupo y otro estudiante puede inscribirse', async () => {
    instalarBaseFalsa({ cupo: 1 });
    await inscripcionModel.inscribir(1, 10);
    assert.deepEqual(await inscripcionModel.inscribir(1, 11), { cupoAgotado: true });

    assert.deepEqual(await inscripcionModel.cancelar(1, 10), { cuposDisponibles: 1 });

    const r = await inscripcionModel.inscribir(1, 11);
    assert.equal(r.inscripcion.id_evento, 1);
    assert.equal(r.cuposDisponibles, 0);
  });

  test('cancelar conserva la fila y permite reactivar sin duplicar', async () => {
    const base=instalarBaseFalsa({cupo:1});
    const primero=await inscripcionModel.inscribir(1,10);
    await inscripcionModel.cancelar(1,10);
    assert.equal(base.inscripciones[0].cancelada,true);
    const segundo=await inscripcionModel.inscribir(1,10);
    assert.equal(primero.inscripcion.id,segundo.inscripcion.id);
    assert.equal(base.inscripciones.length,1);
    assert.equal(base.inscripciones[0].cancelada,false);
  });
  test('cancelar sin estar inscrito, o la inscripción de otro, no borra nada', async () => {
    const base = instalarBaseFalsa({ cupo: 2 });
    await inscripcionModel.inscribir(1, 10);

    assert.deepEqual(await inscripcionModel.cancelar(1, 11), { noInscrito: true });
    assert.equal(base.inscripciones.length, 1, 'la inscripción del usuario 10 sigue ahí');
  });
});
