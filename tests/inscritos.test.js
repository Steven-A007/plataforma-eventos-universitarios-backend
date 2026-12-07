// Pruebas de la lista de inscritos y la asistencia (CL15).
// Se ejecutan con:  npm test
// No necesitan base de datos ni servidor: se simulan las consultas de los modelos.
// Usan node:test, que ya viene con Node (sin dependencias nuevas).

const { test, describe, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');

const permitirRoles = require('../src/middlewares/roles');
const permitirDueno = require('../src/middlewares/dueno');
const permitirDuenoDeInscripcion = require('../src/middlewares/duenoInscripcion');
const eventoModel = require('../src/models/eventoModel');
const inscritoModel = require('../src/models/inscritoModel');
const inscritosController = require('../src/controllers/inscritosController');

const MENSAJE_ROL = 'No tienes permiso para realizar esta acción';
const MENSAJE_DUENO = 'Solo el organizador que creó el evento puede modificarlo';

const estudiante = { id: 1, rol: 'estudiante' };
const organizadorDueno = { id: 2, rol: 'organizador' };
const otroOrganizador = { id: 3, rol: 'organizador' };

// Evento 1 (cupo 30) pertenece al organizador 2. La inscripción 5 es de ese evento.
const EVENTO = { id: 1, cupo: 30, id_organizador: 2 };
const INSCRIPCION = { id: 5, id_evento: 1, asistio: false, id_organizador: 2 };

function simularEvento() {
  return mock.method(eventoModel, 'obtenerEventoPorId', async (id) => (id === EVENTO.id ? { ...EVENTO } : null));
}

function simularInscripcion() {
  return mock.method(inscritoModel, 'obtenerInscripcionConDueno', async (id) =>
    id === INSCRIPCION.id ? { ...INSCRIPCION } : null
  );
}

// Ejecuta una cadena (middlewares + controlador) como lo haría Express.
async function correr(cadena, { usuario, params = {}, body } = {}) {
  const req = { usuario, params, body };
  let status = 200;
  let respuesta;
  let respondio = false;
  const res = {
    status(codigo) {
      status = codigo;
      return this;
    },
    json(cuerpo) {
      respondio = true;
      respuesta = cuerpo;
      return this;
    },
  };

  for (const paso of cadena) {
    let sigue = false;
    await paso(req, res, () => {
      sigue = true;
    });
    if (respondio || !sigue) {
      break;
    }
  }
  return { status, body: respuesta };
}

const cadenaInscritos = [permitirRoles('organizador'), permitirDueno, inscritosController.listarInscritos];
const cadenaAsistencia = [
  permitirRoles('organizador'),
  permitirDuenoDeInscripcion,
  inscritosController.marcarAsistencia,
];

afterEach(() => {
  mock.restoreAll();
});

describe('GET /api/eventos/:id/inscritos', () => {
  test('el organizador dueño ve cupo, total e inscritos', async () => {
    simularEvento();
    const consulta = mock.method(inscritoModel, 'listarInscritosPorEvento', async () => [
      { id: 5, nombre: 'Ana Mamani', correo: 'ana@correo.com', carrera: 'Sistemas', asistio: false },
      { id: 6, nombre: 'Carlos Quispe', correo: 'carlos@correo.com', carrera: null, asistio: true },
    ]);

    const r = await correr(cadenaInscritos, { usuario: organizadorDueno, params: { id: '1' } });

    assert.equal(r.status, 200);
    assert.equal(r.body.cupo, 30);
    assert.equal(r.body.total_inscritos, 2);
    assert.equal(r.body.inscritos.length, 2);
    assert.equal(r.body.inscritos[0].id, 5);
    assert.equal(consulta.mock.calls[0].arguments[0], 1);
  });

  test('un evento sin inscritos devuelve lista vacía', async () => {
    simularEvento();
    mock.method(inscritoModel, 'listarInscritosPorEvento', async () => []);
    const r = await correr(cadenaInscritos, { usuario: organizadorDueno, params: { id: '1' } });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { cupo: 30, total_inscritos: 0, inscritos: [] });
  });

  test('otro organizador recibe 403', async () => {
    simularEvento();
    const r = await correr(cadenaInscritos, { usuario: otroOrganizador, params: { id: '1' } });
    assert.equal(r.status, 403);
    assert.equal(r.body.error, MENSAJE_DUENO);
  });

  test('un estudiante recibe 403 por rol', async () => {
    simularEvento();
    const r = await correr(cadenaInscritos, { usuario: estudiante, params: { id: '1' } });
    assert.equal(r.status, 403);
    assert.equal(r.body.error, MENSAJE_ROL);
  });

  test('un evento que no existe da 404', async () => {
    simularEvento();
    const r = await correr(cadenaInscritos, { usuario: organizadorDueno, params: { id: '999' } });
    assert.equal(r.status, 404);
    assert.equal(r.body.error, 'Evento no encontrado');
  });

  test('si la base falla responde 500', async () => {
    mock.method(console, 'error', () => {});
    simularEvento();
    mock.method(inscritoModel, 'listarInscritosPorEvento', async () => {
      throw new Error('base caída');
    });
    const r = await correr(cadenaInscritos, { usuario: organizadorDueno, params: { id: '1' } });
    assert.equal(r.status, 500);
  });
});

describe('PATCH /api/inscripciones/:id/asistencia', () => {
  test('el organizador dueño marca la asistencia', async () => {
    simularInscripcion();
    const actualizar = mock.method(inscritoModel, 'actualizarAsistencia', async (id, asistio) => ({
      id,
      id_evento: 1,
      asistio,
    }));

    const r = await correr(cadenaAsistencia, {
      usuario: organizadorDueno,
      params: { id: '5' },
      body: { asistio: true },
    });

    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { inscripcion: { id: 5, id_evento: 1, asistio: true } });
    assert.deepEqual(actualizar.mock.calls[0].arguments, [5, true]);
  });

  test('también se puede desmarcar (asistio: false)', async () => {
    simularInscripcion();
    mock.method(inscritoModel, 'actualizarAsistencia', async (id, asistio) => ({ id, id_evento: 1, asistio }));
    const r = await correr(cadenaAsistencia, {
      usuario: organizadorDueno,
      params: { id: '5' },
      body: { asistio: false },
    });
    assert.equal(r.status, 200);
    assert.equal(r.body.inscripcion.asistio, false);
  });

  test('otro organizador recibe 403 y no se modifica nada', async () => {
    simularInscripcion();
    const actualizar = mock.method(inscritoModel, 'actualizarAsistencia', async () => null);
    const r = await correr(cadenaAsistencia, {
      usuario: otroOrganizador,
      params: { id: '5' },
      body: { asistio: true },
    });
    assert.equal(r.status, 403);
    assert.equal(r.body.error, MENSAJE_DUENO);
    assert.equal(actualizar.mock.callCount(), 0);
  });

  test('un estudiante recibe 403 por rol, sin consultar la base', async () => {
    const consulta = simularInscripcion();
    const r = await correr(cadenaAsistencia, {
      usuario: estudiante,
      params: { id: '5' },
      body: { asistio: true },
    });
    assert.equal(r.status, 403);
    assert.equal(r.body.error, MENSAJE_ROL);
    assert.equal(consulta.mock.callCount(), 0);
  });

  test('una inscripción que no existe da 404', async () => {
    simularInscripcion();
    const r = await correr(cadenaAsistencia, {
      usuario: organizadorDueno,
      params: { id: '999' },
      body: { asistio: true },
    });
    assert.equal(r.status, 404);
    assert.equal(r.body.error, 'Inscripción no encontrada');
  });

  test('un id inválido da 404 sin consultar la base', async () => {
    const consulta = simularInscripcion();
    for (const id of ['abc', '0', '-1', '1.5', '99999999999999']) {
      const r = await correr(cadenaAsistencia, {
        usuario: organizadorDueno,
        params: { id },
        body: { asistio: true },
      });
      assert.equal(r.status, 404, `el id "${id}" debería dar 404`);
    }
    assert.equal(consulta.mock.callCount(), 0);
  });

  test('asistio que no es booleano da 400', async () => {
    simularInscripcion();
    const actualizar = mock.method(inscritoModel, 'actualizarAsistencia', async () => null);
    for (const valor of ['true', 1, 0, null, undefined, 'si']) {
      const r = await correr(cadenaAsistencia, {
        usuario: organizadorDueno,
        params: { id: '5' },
        body: { asistio: valor },
      });
      assert.equal(r.status, 400, `asistio=${String(valor)} debería dar 400`);
      assert.equal(r.body.error, 'El campo asistio debe ser true o false');
    }
    assert.equal(actualizar.mock.callCount(), 0);
  });

  test('sin cuerpo da 400', async () => {
    simularInscripcion();
    const r = await correr(cadenaAsistencia, { usuario: organizadorDueno, params: { id: '5' } });
    assert.equal(r.status, 400);
  });

  test('si el dueño recibe 403, tampoco se revisa el cuerpo (orden: 403 antes que 400)', async () => {
    simularInscripcion();
    const r = await correr(cadenaAsistencia, {
      usuario: otroOrganizador,
      params: { id: '5' },
      body: { asistio: 'no' },
    });
    assert.equal(r.status, 403);
  });

  test('si la inscripción se borró justo antes de actualizar, da 404', async () => {
    simularInscripcion();
    mock.method(inscritoModel, 'actualizarAsistencia', async () => null);
    const r = await correr(cadenaAsistencia, {
      usuario: organizadorDueno,
      params: { id: '5' },
      body: { asistio: true },
    });
    assert.equal(r.status, 404);
  });
});