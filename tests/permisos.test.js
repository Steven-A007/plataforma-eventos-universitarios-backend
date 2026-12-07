// Pruebas de permisos por rol y por dueño (CL13).
// Se ejecutan con:  npm test
// No necesitan base de datos ni servidor: se prueban los middlewares y se simula
// la consulta del evento. Usan node:test, que ya viene con Node (sin dependencias nuevas).

const { test, describe, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');

const permitirRoles = require('../src/middlewares/roles');
const permitirDueno = require('../src/middlewares/dueno');
const eventoModel = require('../src/models/eventoModel');

const MENSAJE_ROL = 'No tienes permiso para realizar esta acción';
const MENSAJE_DUENO = 'Solo el organizador que creó el evento puede modificarlo';

// Usuarios tal como los deja verificarToken en req.usuario ({ id, rol }).
const estudiante = { id: 1, rol: 'estudiante' };
const organizadorDueno = { id: 2, rol: 'organizador' };
const otroOrganizador = { id: 3, rol: 'organizador' };

// Evento 1 pertenece al organizador 2. Cualquier otro id no existe.
const EVENTO = { id: 1, titulo: 'Feria de Ciencias', id_organizador: 2 };

function simularConsultaDeEvento() {
  return mock.method(eventoModel, 'obtenerEventoPorId', async (id) => (id === EVENTO.id ? { ...EVENTO } : null));
}

// Ejecuta una cadena de middlewares como lo haría Express.
// Devuelve { status, body } si alguno responde, o { llegoAlControlador: true, req } si todos dejan pasar.
async function correr(cadena, { usuario, params = {} }) {
  const req = { usuario, params };
  let status;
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

  for (const middleware of cadena) {
    let sigue = false;
    await middleware(req, res, () => {
      sigue = true;
    });
    if (!sigue) {
      return { status, body, llegoAlControlador: false };
    }
  }
  return { llegoAlControlador: true, req };
}

const cadenaCrear = [permitirRoles('organizador')];
const cadenaEditarOEliminar = [permitirRoles('organizador'), permitirDueno];

afterEach(() => {
  mock.restoreAll();
});

describe('Crear evento (POST /api/eventos): solo organizador', () => {
  test('un estudiante recibe 403', async () => {
    const r = await correr(cadenaCrear, { usuario: estudiante });
    assert.equal(r.status, 403);
    assert.equal(r.body.error, MENSAJE_ROL);
  });

  test('un organizador puede crear', async () => {
    const r = await correr(cadenaCrear, { usuario: organizadorDueno });
    assert.equal(r.llegoAlControlador, true);
  });

  test('sin usuario autenticado recibe 401', async () => {
    const r = await correr(cadenaCrear, { usuario: undefined });
    assert.equal(r.status, 401);
  });
});

describe('Editar o eliminar (PUT/DELETE /api/eventos/:id): solo el organizador dueño', () => {
  test('el organizador dueño puede, y el controlador recibe el evento en req.evento', async () => {
    simularConsultaDeEvento();
    const r = await correr(cadenaEditarOEliminar, { usuario: organizadorDueno, params: { id: '1' } });
    assert.equal(r.llegoAlControlador, true);
    assert.equal(r.req.evento.id, 1);
  });

  test('otro organizador (no es el dueño) recibe 403', async () => {
    simularConsultaDeEvento();
    const r = await correr(cadenaEditarOEliminar, { usuario: otroOrganizador, params: { id: '1' } });
    assert.equal(r.status, 403);
    assert.equal(r.body.error, MENSAJE_DUENO);
  });

  test('un estudiante recibe 403 por rol, sin ni siquiera consultar la base', async () => {
    const consulta = simularConsultaDeEvento();
    const r = await correr(cadenaEditarOEliminar, { usuario: estudiante, params: { id: '1' } });
    assert.equal(r.status, 403);
    assert.equal(r.body.error, MENSAJE_ROL);
    assert.equal(consulta.mock.callCount(), 0);
  });

  test('un evento que no existe da 404 al organizador', async () => {
    simularConsultaDeEvento();
    const r = await correr(cadenaEditarOEliminar, { usuario: organizadorDueno, params: { id: '999' } });
    assert.equal(r.status, 404);
    assert.equal(r.body.error, 'Evento no encontrado');
  });

  test('un estudiante recibe 403 aunque el evento no exista (no se revela qué ids existen)', async () => {
    simularConsultaDeEvento();
    const r = await correr(cadenaEditarOEliminar, { usuario: estudiante, params: { id: '999' } });
    assert.equal(r.status, 403);
  });

  test('un id que no es un número válido da 404 sin consultar la base', async () => {
    const consulta = simularConsultaDeEvento();
    for (const id of ['abc', '0', '-1', '1.5', '1;DROP TABLE eventos', '99999999999999']) {
      const r = await correr(cadenaEditarOEliminar, { usuario: organizadorDueno, params: { id } });
      assert.equal(r.status, 404, `el id "${id}" debería dar 404`);
    }
    assert.equal(consulta.mock.callCount(), 0);
  });

  test('sin usuario autenticado recibe 401', async () => {
    simularConsultaDeEvento();
    const r = await correr([permitirDueno], { usuario: undefined, params: { id: '1' } });
    assert.equal(r.status, 401);
  });

  test('si la base falla responde 500 y no deja pasar a nadie', async () => {
    mock.method(console, 'error', () => {});
    mock.method(eventoModel, 'obtenerEventoPorId', async () => {
      throw new Error('base caída');
    });
    const r = await correr(cadenaEditarOEliminar, { usuario: organizadorDueno, params: { id: '1' } });
    assert.equal(r.status, 500);
    assert.equal(r.llegoAlControlador, false);
  });
});
