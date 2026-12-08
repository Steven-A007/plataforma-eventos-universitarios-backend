// Pruebas de seguridad de la API (CL23).
// Se ejecutan con:  npm test
//
// A diferencia de las pruebas de CL13 a CL16 (que prueban cada middleware por separado),
// aquí se levanta la API COMPLETA (Express + rutas + middlewares + controladores reales)
// y se le hacen peticiones HTTP de verdad. Lo único que se simula son los modelos, para
// no necesitar base de datos. Así se prueba lo que ve un atacante: la respuesta HTTP.
//
// Qué se prueba (los resultados se documentan en docs/pruebas-seguridad.md):
//   1. Token alterado, falso o vencido        -> 401
//   2. ID de un evento ajeno en la URL        -> 403
//   3. Rol incorrecto                         -> 403
//   4. Datos inválidos                        -> 400
//   5. Cosas extra: suplantar al dueño por el cuerpo, no filtrar datos, errores 500.

// El secreto se fija ANTES de cargar la app (el middleware lo lee de process.env).
process.env.JWT_SECRET = 'secreto-solo-para-pruebas-cl23';

const { test, describe, before, after, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const routes = require('../src/routes');
const { rutaNoEncontrada, manejarErrores } = require('../src/middlewares/errores');
const eventoModel = require('../src/models/eventoModel');
const inscripcionModel = require('../src/models/inscripcionModel');
const inscritoModel = require('../src/models/inscritoModel');
const usuarioModel = require('../src/models/usuarioModel');

const SECRETO = process.env.JWT_SECRET;

const MENSAJE_SIN_TOKEN = 'Falta el token de autenticación';
const MENSAJE_TOKEN_INVALIDO = 'Token inválido';
const MENSAJE_TOKEN_VENCIDO = 'El token venció, inicia sesión de nuevo';
const MENSAJE_ROL = 'No tienes permiso para realizar esta acción';
const MENSAJE_DUENO = 'Solo el organizador que creó el evento puede modificarlo';

// ---------------------------------------------------------------- datos de prueba

const ESTUDIANTE = { id: 1, rol: 'estudiante' };
const ORGANIZADOR_DUENO = { id: 2, rol: 'organizador' };
const OTRO_ORGANIZADOR = { id: 3, rol: 'organizador' };

// Evento 1 pertenece al organizador 2. La inscripción 5 es de ese evento.
const EVENTO = {
  id: 1,
  titulo: 'Feria de Ciencias',
  descripcion: 'Exposición de proyectos.',
  fecha: '2099-12-15',
  lugar: 'Auditorio Central',
  cupo: 30,
  cupos_disponibles: 12,
  id_organizador: 2,
};
const INSCRIPCION = { id: 5, id_evento: 1, asistio: false, id_organizador: 2 };

const EVENTO_VALIDO = {
  titulo: 'Taller de Programación',
  descripcion: 'Introducción a React.',
  fecha: '2099-12-18',
  lugar: 'Laboratorio 3',
  cupo: 25,
};

// ---------------------------------------------------------------- servidor y peticiones

let servidor;
let base;

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', routes);
  app.use(rutaNoEncontrada);
  app.use(manejarErrores);
  await new Promise((resolver) => {
    servidor = app.listen(0, '127.0.0.1', resolver);
  });
  base = `http://127.0.0.1:${servidor.address().port}/api`;
});

after(async () => {
  await new Promise((resolver) => servidor.close(resolver));
});

// Hace una petición real. `token` va en Authorization; `body` se manda como JSON;
// `crudo` manda el texto tal cual (para probar JSON mal formado).
async function pedir(metodo, ruta, { token, body, crudo, encabezados } = {}) {
  const headers = { ...encabezados };
  if (token !== undefined) headers.Authorization = `Bearer ${token}`;
  let cuerpo;
  if (crudo !== undefined) {
    headers['Content-Type'] = 'application/json';
    cuerpo = crudo;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    cuerpo = JSON.stringify(body);
  }
  const r = await fetch(`${base}${ruta}`, { method: metodo, headers, body: cuerpo });
  const texto = await r.text();
  let json = null;
  try {
    json = JSON.parse(texto);
  } catch {
    // la respuesta no era JSON: se deja en null y la prueba lo detectará
  }
  return { status: r.status, body: json, texto };
}

// Toda respuesta de error debe ser { error: "texto" } y nada más.
function esperarError(r, status, mensaje) {
  assert.equal(r.status, status, `se esperaba ${status} y llegó ${r.status}: ${r.texto}`);
  assert.ok(r.body && typeof r.body.error === 'string', 'la respuesta debe ser { error: "texto" }');
  assert.deepEqual(Object.keys(r.body), ['error']);
  if (mensaje) assert.equal(r.body.error, mensaje);
}

// ---------------------------------------------------------------- fabricación de tokens

const firmar = (usuario, opciones = {}) =>
  jwt.sign({ id: usuario.id, rol: usuario.rol }, SECRETO, { algorithm: 'HS256', expiresIn: '2h', ...opciones });

const aBase64Url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');

// Token REAL de estudiante al que se le cambia el rol a "organizador" en el payload
// pero se conserva la firma original: la firma ya no coincide.
function tokenConRolAlterado() {
  const [cabecera, , firma] = firmar(ESTUDIANTE).split('.');
  const payload = aBase64Url({ id: ESTUDIANTE.id, rol: 'organizador', exp: Math.floor(Date.now() / 1000) + 7200 });
  return `${cabecera}.${payload}.${firma}`;
}

// Mismo ataque pero cambiando el id para hacerse pasar por el organizador dueño.
function tokenConIdAlterado() {
  const [cabecera, , firma] = firmar(OTRO_ORGANIZADOR).split('.');
  const payload = aBase64Url({ id: ORGANIZADOR_DUENO.id, rol: 'organizador', exp: Math.floor(Date.now() / 1000) + 7200 });
  return `${cabecera}.${payload}.${firma}`;
}

// Token con algoritmo "none" (sin firma): ataque clásico contra librerías JWT mal configuradas.
function tokenAlgNone() {
  const cabecera = aBase64Url({ alg: 'none', typ: 'JWT' });
  const payload = aBase64Url({ id: ORGANIZADOR_DUENO.id, rol: 'organizador', exp: Math.floor(Date.now() / 1000) + 7200 });
  return `${cabecera}.${payload}.`;
}

// ---------------------------------------------------------------- simulación de la base

let espias;

beforeEach(() => {
  espias = {
    obtenerEventoPorId: mock.method(eventoModel, 'obtenerEventoPorId', async (id) =>
      id === EVENTO.id ? { ...EVENTO } : null
    ),
    listarEventos: mock.method(eventoModel, 'listarEventos', async () => [{ ...EVENTO }]),
    crearEvento: mock.method(eventoModel, 'crearEvento', async (datos, idOrganizador) => ({
      id: 99,
      ...datos,
      cupos_disponibles: datos.cupo,
      id_organizador: idOrganizador,
    })),
    actualizarEvento: mock.method(eventoModel, 'actualizarEvento', async (id, datos) => ({
      evento: { id, ...datos, cupos_disponibles: datos.cupo, id_organizador: 2 },
    })),
    eliminarEvento: mock.method(eventoModel, 'eliminarEvento', async () => true),
    inscribir: mock.method(inscripcionModel, 'inscribir', async (idEvento) => ({
      inscripcion: { id: 7, id_evento: idEvento, asistio: false },
      cuposDisponibles: 11,
    })),
    cancelar: mock.method(inscripcionModel, 'cancelar', async () => ({ cuposDisponibles: 12 })),
    listarPorUsuario: mock.method(inscripcionModel, 'listarPorUsuario', async () => []),
    listarInscritosPorEvento: mock.method(inscritoModel, 'listarInscritosPorEvento', async () => []),
    obtenerInscripcionConDueno: mock.method(inscritoModel, 'obtenerInscripcionConDueno', async (id) =>
      id === INSCRIPCION.id ? { ...INSCRIPCION } : null
    ),
    actualizarAsistencia: mock.method(inscritoModel, 'actualizarAsistencia', async (id, asistio) => ({
      id,
      id_evento: 1,
      asistio,
    })),
    crearUsuario: mock.method(usuarioModel, 'crearUsuario', async (d) => ({
      usuario: { id: 10, nombre: d.nombre, correo: d.correo, rol: d.rol, carrera: d.carrera, contrasena: d.contrasenaHash },
    })),
    buscarPorCorreo: mock.method(usuarioModel, 'buscarPorCorreo', async (correo) =>
      correo === 'ana@correo.com'
        ? { id: 1, nombre: 'Ana', correo, rol: 'estudiante', carrera: null, contrasena: bcrypt.hashSync('123456', 4) }
        : null
    ),
  };
});

afterEach(() => {
  mock.restoreAll();
});

// Los modelos que ESCRIBEN datos: si una petición es rechazada, ninguno debe haberse llamado.
function nadieEscribio() {
  for (const nombre of ['crearEvento', 'actualizarEvento', 'eliminarEvento', 'inscribir', 'cancelar', 'actualizarAsistencia']) {
    assert.equal(espias[nombre].mock.callCount(), 0, `${nombre} no debió ejecutarse`);
  }
}

// Todas las rutas protegidas de la API, para probarlas en bloque.
const RUTAS_PROTEGIDAS = [
  ['GET', '/eventos'],
  ['GET', '/eventos/1'],
  ['POST', '/eventos'],
  ['PUT', '/eventos/1'],
  ['DELETE', '/eventos/1'],
  ['POST', '/eventos/1/inscribirse'],
  ['DELETE', '/eventos/1/inscripcion'],
  ['GET', '/mis-inscripciones'],
  ['GET', '/eventos/1/inscritos'],
  ['PATCH', '/inscripciones/5/asistencia'],
];

// =====================================================================================
// 1. TOKEN ALTERADO, FALSO O VENCIDO  ->  401
// =====================================================================================

describe('1. Token alterado, falso o vencido (401)', () => {
  const casos = [
    ['sin header Authorization', undefined, MENSAJE_SIN_TOKEN],
    ['token con texto basura', 'esto-no-es-un-jwt', MENSAJE_TOKEN_INVALIDO],
    ['token con el rol alterado (estudiante -> organizador) y la firma original', tokenConRolAlterado(), MENSAJE_TOKEN_INVALIDO],
    ['token con el id alterado (se hace pasar por el dueño) y la firma original', tokenConIdAlterado(), MENSAJE_TOKEN_INVALIDO],
    ['token firmado con otro secreto', jwt.sign(ORGANIZADOR_DUENO, 'otro-secreto'), MENSAJE_TOKEN_INVALIDO],
    ['token con algoritmo "none" (sin firma)', tokenAlgNone(), MENSAJE_TOKEN_INVALIDO],
    ['token firmado con HS384 (algoritmo no permitido)', jwt.sign(ORGANIZADOR_DUENO, SECRETO, { algorithm: 'HS384' }), MENSAJE_TOKEN_INVALIDO],
    ['token vencido', firmar(ORGANIZADOR_DUENO, { expiresIn: -10 }), MENSAJE_TOKEN_VENCIDO],
    ['token válido pero sin id ni rol', jwt.sign({ nombre: 'x' }, SECRETO), MENSAJE_TOKEN_INVALIDO],
  ];

  for (const [descripcion, token, mensaje] of casos) {
    test(`${descripcion}: las ${RUTAS_PROTEGIDAS.length} rutas protegidas responden 401`, async () => {
      for (const [metodo, ruta] of RUTAS_PROTEGIDAS) {
        const r = await pedir(metodo, ruta, { token, body: metodo === 'GET' || metodo === 'DELETE' ? undefined : EVENTO_VALIDO });
        esperarError(r, 401, mensaje);
      }
      nadieEscribio();
    });
  }

  test('encabezado con otro esquema (Basic) o sin el token: 401', async () => {
    for (const valor of ['Basic abc123', 'Bearer', 'Bearer ', `Token ${firmar(ORGANIZADOR_DUENO)}`]) {
      const r = await pedir('GET', '/eventos', { encabezados: { Authorization: valor } });
      esperarError(r, 401, MENSAJE_SIN_TOKEN);
    }
  });

  test('con un token alterado no se consulta ni se escribe nada en la base', async () => {
    await pedir('DELETE', '/eventos/1', { token: tokenConIdAlterado() });
    assert.equal(espias.obtenerEventoPorId.mock.callCount(), 0);
    nadieEscribio();
  });

  test('control: un token válido SÍ entra', async () => {
    const r = await pedir('GET', '/eventos', { token: firmar(ESTUDIANTE) });
    assert.equal(r.status, 200);
  });

  test('las rutas públicas no piden token (login y registro)', async () => {
    const login = await pedir('POST', '/auth/login', { body: { correo: 'ana@correo.com', contrasena: '123456' } });
    assert.equal(login.status, 200);
    assert.ok(login.body.token);
  });
});

// =====================================================================================
// 2. ID DE UN EVENTO AJENO EN LA URL  ->  403
// =====================================================================================

describe('2. ID de un evento ajeno en la URL (403)', () => {
  const token = () => firmar(OTRO_ORGANIZADOR); // organizador 3 intenta tocar el evento 1 (del organizador 2)

  test('PUT /eventos/1 de otro organizador: 403 y no se modifica', async () => {
    const r = await pedir('PUT', '/eventos/1', { token: token(), body: EVENTO_VALIDO });
    esperarError(r, 403, MENSAJE_DUENO);
    nadieEscribio();
  });

  test('DELETE /eventos/1 de otro organizador: 403 y no se elimina', async () => {
    const r = await pedir('DELETE', '/eventos/1', { token: token() });
    esperarError(r, 403, MENSAJE_DUENO);
    nadieEscribio();
  });

  test('GET /eventos/1/inscritos de otro organizador: 403 y no se leen los datos de los estudiantes', async () => {
    const r = await pedir('GET', '/eventos/1/inscritos', { token: token() });
    esperarError(r, 403, MENSAJE_DUENO);
    assert.equal(espias.listarInscritosPorEvento.mock.callCount(), 0);
  });

  test('PATCH /inscripciones/5/asistencia de otro organizador: 403 y no se marca asistencia', async () => {
    const r = await pedir('PATCH', '/inscripciones/5/asistencia', { token: token(), body: { asistio: true } });
    esperarError(r, 403, MENSAJE_DUENO);
    nadieEscribio();
  });

  test('el dueño sí puede (control): PUT, DELETE, inscritos y asistencia responden 200', async () => {
    const t = firmar(ORGANIZADOR_DUENO);
    assert.equal((await pedir('PUT', '/eventos/1', { token: t, body: EVENTO_VALIDO })).status, 200);
    assert.equal((await pedir('DELETE', '/eventos/1', { token: t })).status, 200);
    assert.equal((await pedir('GET', '/eventos/1/inscritos', { token: t })).status, 200);
    assert.equal((await pedir('PATCH', '/inscripciones/5/asistencia', { token: t, body: { asistio: true } })).status, 200);
  });

  test('el 403 de dueño llega antes que el 400 de datos: un ajeno no aprende nada con cuerpos inválidos', async () => {
    const r = await pedir('PUT', '/eventos/1', { token: token(), body: { titulo: '' } });
    esperarError(r, 403, MENSAJE_DUENO);
  });

  test('el dueño se toma del TOKEN, no del cuerpo: mandar id_organizador en el PUT no sirve', async () => {
    const r = await pedir('PUT', '/eventos/1', { token: token(), body: { ...EVENTO_VALIDO, id_organizador: 3 } });
    esperarError(r, 403, MENSAJE_DUENO);
    nadieEscribio();
  });

  test('un evento que no existe da 404 al organizador (y 403 al estudiante, para no revelar qué ids existen)', async () => {
    esperarError(await pedir('DELETE', '/eventos/999', { token: firmar(ORGANIZADOR_DUENO) }), 404, 'Evento no encontrado');
    esperarError(await pedir('DELETE', '/eventos/999', { token: firmar(ESTUDIANTE) }), 403, MENSAJE_ROL);
  });

  test('una inscripción que no existe da 404 al organizador', async () => {
    const r = await pedir('PATCH', '/inscripciones/999/asistencia', { token: firmar(ORGANIZADOR_DUENO), body: { asistio: true } });
    esperarError(r, 404, 'Inscripción no encontrada');
  });

  test('IDs mal formados en la URL (texto, cero, negativo, decimal, inyección SQL) dan 404 sin llegar a la base', async () => {
    const t = firmar(ORGANIZADOR_DUENO);
    const ids = ['abc', '0', '-1', '1.5', '1;DROP TABLE eventos', "1' OR '1'='1", '99999999999999'];
    for (const id of ids) {
      const seguro = encodeURIComponent(id);
      for (const [metodo, ruta] of [
        ['GET', `/eventos/${seguro}`],
        ['PUT', `/eventos/${seguro}`],
        ['DELETE', `/eventos/${seguro}`],
        ['GET', `/eventos/${seguro}/inscritos`],
        ['PATCH', `/inscripciones/${seguro}/asistencia`],
      ]) {
        const r = await pedir(metodo, ruta, { token: t, body: metodo === 'PUT' ? EVENTO_VALIDO : metodo === 'PATCH' ? { asistio: true } : undefined });
        assert.equal(r.status, 404, `${metodo} ${ruta} debería dar 404 y dio ${r.status}`);
      }
    }
    assert.equal(espias.obtenerEventoPorId.mock.callCount(), 0);
    assert.equal(espias.obtenerInscripcionConDueno.mock.callCount(), 0);
    nadieEscribio();
  });
});

// =====================================================================================
// 3. ROL INCORRECTO  ->  403
// =====================================================================================

describe('3. Rol incorrecto (403)', () => {
  test('un estudiante no puede crear, editar ni eliminar eventos', async () => {
    const t = firmar(ESTUDIANTE);
    esperarError(await pedir('POST', '/eventos', { token: t, body: EVENTO_VALIDO }), 403, MENSAJE_ROL);
    esperarError(await pedir('PUT', '/eventos/1', { token: t, body: EVENTO_VALIDO }), 403, MENSAJE_ROL);
    esperarError(await pedir('DELETE', '/eventos/1', { token: t }), 403, MENSAJE_ROL);
    nadieEscribio();
  });

  test('un estudiante no puede ver inscritos ni marcar asistencia', async () => {
    const t = firmar(ESTUDIANTE);
    esperarError(await pedir('GET', '/eventos/1/inscritos', { token: t }), 403, MENSAJE_ROL);
    esperarError(await pedir('PATCH', '/inscripciones/5/asistencia', { token: t, body: { asistio: true } }), 403, MENSAJE_ROL);
    assert.equal(espias.listarInscritosPorEvento.mock.callCount(), 0);
    nadieEscribio();
  });

  test('un organizador no puede inscribirse, cancelar ni ver "mis inscripciones"', async () => {
    const t = firmar(ORGANIZADOR_DUENO);
    esperarError(await pedir('POST', '/eventos/1/inscribirse', { token: t }), 403, MENSAJE_ROL);
    esperarError(await pedir('DELETE', '/eventos/1/inscripcion', { token: t }), 403, MENSAJE_ROL);
    esperarError(await pedir('GET', '/mis-inscripciones', { token: t }), 403, MENSAJE_ROL);
    assert.equal(espias.listarPorUsuario.mock.callCount(), 0);
    nadieEscribio();
  });

  test('un token con un rol inventado (admin, superadmin, vacío) no tiene permisos de nada', async () => {
    for (const rol of ['admin', 'superadmin', 'Organizador', 'ORGANIZADOR']) {
      const t = jwt.sign({ id: 2, rol }, SECRETO, { algorithm: 'HS256', expiresIn: '2h' });
      esperarError(await pedir('POST', '/eventos', { token: t, body: EVENTO_VALIDO }), 403, MENSAJE_ROL);
      esperarError(await pedir('POST', '/eventos/1/inscribirse', { token: t }), 403, MENSAJE_ROL);
    }
    nadieEscribio();
  });

  test('el rol del 403 se revisa antes que el 404 y el 400', async () => {
    const t = firmar(ESTUDIANTE);
    esperarError(await pedir('POST', '/eventos', { token: t, body: {} }), 403, MENSAJE_ROL);
    esperarError(await pedir('PUT', '/eventos/999', { token: t, body: {} }), 403, MENSAJE_ROL);
  });

  test('controles: cada rol sí accede a lo suyo', async () => {
    const est = firmar(ESTUDIANTE);
    const org = firmar(ORGANIZADOR_DUENO);
    assert.equal((await pedir('POST', '/eventos/1/inscribirse', { token: est })).status, 201);
    assert.equal((await pedir('GET', '/mis-inscripciones', { token: est })).status, 200);
    assert.equal((await pedir('POST', '/eventos', { token: org, body: EVENTO_VALIDO })).status, 201);
  });
});

// =====================================================================================
// 4. DATOS INVÁLIDOS  ->  400
// =====================================================================================

describe('4. Datos inválidos (400)', () => {
  const org = () => firmar(ORGANIZADOR_DUENO);

  const eventosInvalidos = [
    ['cuerpo vacío', {}],
    ['sin título', { ...EVENTO_VALIDO, titulo: undefined }],
    ['título solo espacios', { ...EVENTO_VALIDO, titulo: '   ' }],
    ['título que no es texto', { ...EVENTO_VALIDO, titulo: 12345 }],
    ['título de más de 150 caracteres', { ...EVENTO_VALIDO, titulo: 'a'.repeat(151) }],
    ['lugar de más de 150 caracteres', { ...EVENTO_VALIDO, lugar: 'a'.repeat(151) }],
    ['sin descripción', { ...EVENTO_VALIDO, descripcion: undefined }],
    ['fecha con formato incorrecto (15/12/2099)', { ...EVENTO_VALIDO, fecha: '15/12/2099' }],
    ['fecha que no existe (2099-02-30)', { ...EVENTO_VALIDO, fecha: '2099-02-30' }],
    ['fecha en texto', { ...EVENTO_VALIDO, fecha: 'mañana' }],
    ['fecha en el pasado', { ...EVENTO_VALIDO, fecha: '2020-01-01' }],
    ['cupo cero', { ...EVENTO_VALIDO, cupo: 0 }],
    ['cupo negativo', { ...EVENTO_VALIDO, cupo: -5 }],
    ['cupo decimal', { ...EVENTO_VALIDO, cupo: 2.5 }],
    ['cupo como texto', { ...EVENTO_VALIDO, cupo: '25' }],
    ['cupo fuera del rango de la base (más de 2147483647)', { ...EVENTO_VALIDO, cupo: 99999999999 }],
    ['cupo nulo', { ...EVENTO_VALIDO, cupo: null }],
  ];

  for (const [descripcion, cuerpo] of eventosInvalidos) {
    test(`POST /eventos con ${descripcion}: 400 y no se crea`, async () => {
      esperarError(await pedir('POST', '/eventos', { token: org(), body: cuerpo }), 400);
      nadieEscribio();
    });
  }

  test('POST /eventos sin cuerpo: 400', async () => {
    esperarError(await pedir('POST', '/eventos', { token: org() }), 400);
    nadieEscribio();
  });

  test('PUT /eventos/:id con datos inválidos: 400 y no se modifica', async () => {
    for (const [, cuerpo] of eventosInvalidos) {
      esperarError(await pedir('PUT', '/eventos/1', { token: org(), body: cuerpo }), 400);
    }
    nadieEscribio();
  });

  test('PUT /eventos/:id con un cupo menor a los inscritos: 400', async () => {
    mock.method(eventoModel, 'actualizarEvento', async () => ({ cupoInsuficiente: true }));
    const r = await pedir('PUT', '/eventos/1', { token: org(), body: { ...EVENTO_VALIDO, cupo: 1 } });
    esperarError(r, 400, 'El cupo no puede ser menor a la cantidad de inscritos');
  });

  test('PATCH asistencia con "asistio" que no es booleano: 400 y no se marca', async () => {
    for (const asistio of ['true', 'false', 1, 0, null, 'si', [], {}]) {
      esperarError(await pedir('PATCH', '/inscripciones/5/asistencia', { token: org(), body: { asistio } }), 400, 'El campo asistio debe ser true o false');
    }
    esperarError(await pedir('PATCH', '/inscripciones/5/asistencia', { token: org(), body: {} }), 400);
    esperarError(await pedir('PATCH', '/inscripciones/5/asistencia', { token: org() }), 400);
    nadieEscribio();
  });

  test('JSON mal formado: 400 con el mensaje de la API (no el error crudo de Express)', async () => {
    const r = await pedir('POST', '/eventos', { token: org(), crudo: '{"titulo": "falta cerrar' });
    esperarError(r, 400, 'El cuerpo de la petición no es un JSON válido');
    nadieEscribio();
  });

  test('registro con datos inválidos: 400 y no se crea el usuario', async () => {
    const valido = { nombre: 'Ana', correo: 'nueva@correo.com', contrasena: '123456', carrera: 'Sistemas' };
    const invalidos = [
      ['sin cuerpo', undefined],
      ['sin nombre', { ...valido, nombre: undefined }],
      ['sin carrera', { ...valido, carrera: undefined }],
      ['sin correo', { ...valido, correo: undefined }],
      ['sin contraseña', { ...valido, contrasena: undefined }],
      ['correo mal escrito', { ...valido, correo: 'no-es-un-correo' }],
      ['contraseña de menos de 6 caracteres', { ...valido, contrasena: '123' }],
      ['contraseña de más de 72 bytes', { ...valido, contrasena: 'a'.repeat(73) }],
      ['nombre de más de 100 caracteres', { ...valido, nombre: 'a'.repeat(101) }],
      ['contraseña que no es texto', { ...valido, contrasena: 123456 }],
    ];
    for (const [descripcion, cuerpo] of invalidos) {
      const r = await pedir('POST', '/auth/register', { body: cuerpo });
      assert.equal(r.status, 400, `registro ${descripcion} debería dar 400 y dio ${r.status}`);
    }
    assert.equal(espias.crearUsuario.mock.callCount(), 0);
  });

  test('registro con un rol inventado (admin): 400, no se puede crear un rol que no existe', async () => {
    for (const rol of ['admin', 'superadmin', 'Organizador', 123, true]) {
      const r = await pedir('POST', '/auth/register', { body: { nombre: 'X', correo: 'x@correo.com', contrasena: '123456', rol } });
      esperarError(r, 400, 'El rol debe ser estudiante u organizador');
    }
    assert.equal(espias.crearUsuario.mock.callCount(), 0);
  });

  test('login con datos incompletos: 400', async () => {
    esperarError(await pedir('POST', '/auth/login', { body: {} }), 400);
    esperarError(await pedir('POST', '/auth/login', { body: { correo: 'ana@correo.com' } }), 400);
    esperarError(await pedir('POST', '/auth/login', { body: { contrasena: '123456' } }), 400);
  });
});

// =====================================================================================
// 5. OTRAS COMPROBACIONES DE SEGURIDAD
// =====================================================================================

describe('5. Otras comprobaciones', () => {
  test('el dueño de un evento nuevo es el del token, aunque el cuerpo diga otro id_organizador', async () => {
    const r = await pedir('POST', '/eventos', { token: firmar(ORGANIZADOR_DUENO), body: { ...EVENTO_VALIDO, id_organizador: 99 } });
    assert.equal(r.status, 201);
    assert.equal(espias.crearEvento.mock.calls[0].arguments[1], ORGANIZADOR_DUENO.id);
    assert.equal(r.body.evento.id_organizador, ORGANIZADOR_DUENO.id);
  });

  test('PUT no deja cambiar el dueño del evento por el cuerpo', async () => {
    await pedir('PUT', '/eventos/1', { token: firmar(ORGANIZADOR_DUENO), body: { ...EVENTO_VALIDO, id_organizador: 3 } });
    const datos = espias.actualizarEvento.mock.calls[0].arguments[1];
    assert.equal('id_organizador' in datos, false);
  });

  test('al inscribirse, el estudiante es el del token, aunque el cuerpo traiga otro id_usuario', async () => {
    await pedir('POST', '/eventos/1/inscribirse', { token: firmar(ESTUDIANTE), body: { id_usuario: 50 } });
    assert.deepEqual(espias.inscribir.mock.calls[0].arguments, [1, ESTUDIANTE.id]);
  });

  test('"mis inscripciones" y "cancelar" usan siempre el id del token', async () => {
    const t = firmar(ESTUDIANTE);
    await pedir('GET', '/mis-inscripciones?id_usuario=50', { token: t });
    await pedir('DELETE', '/eventos/1/inscripcion', { token: t, body: { id_usuario: 50 } });
    assert.equal(espias.listarPorUsuario.mock.calls[0].arguments[0], ESTUDIANTE.id);
    assert.deepEqual(espias.cancelar.mock.calls[0].arguments, [1, ESTUDIANTE.id]);
  });

  test('el registro y el login nunca devuelven la contraseña ni su hash', async () => {
    const registro = await pedir('POST', '/auth/register', { body: { nombre: 'Nueva', correo: 'nueva@correo.com', contrasena: '123456', carrera: 'Sistemas' } });
    assert.equal(registro.status, 201);
    assert.equal('contrasena' in registro.body.usuario, false);
    assert.equal(registro.texto.includes('$2'), false, 'no debe aparecer ningún hash bcrypt');

    const login = await pedir('POST', '/auth/login', { body: { correo: 'ana@correo.com', contrasena: '123456' } });
    assert.equal(login.status, 200);
    assert.equal('contrasena' in login.body.usuario, false);
    assert.equal(login.texto.includes('$2'), false);
  });

  test('el token del login lleva solo { id, rol } y vence en 2 horas', async () => {
    const login = await pedir('POST', '/auth/login', { body: { correo: 'ana@correo.com', contrasena: '123456' } });
    const payload = jwt.verify(login.body.token, SECRETO);
    assert.deepEqual(Object.keys(payload).sort(), ['exp', 'iat', 'id', 'rol']);
    assert.equal(payload.exp - payload.iat, 2 * 60 * 60);
  });

  test('login: correo inexistente y contraseña incorrecta dan EXACTAMENTE la misma respuesta', async () => {
    const noExiste = await pedir('POST', '/auth/login', { body: { correo: 'nadie@correo.com', contrasena: '123456' } });
    const mala = await pedir('POST', '/auth/login', { body: { correo: 'ana@correo.com', contrasena: 'incorrecta' } });
    esperarError(noExiste, 401, 'Correo o contraseña incorrectos');
    esperarError(mala, 401, 'Correo o contraseña incorrectos');
    assert.equal(noExiste.texto, mala.texto);
  });

  test('un fallo de la base responde 500 genérico, sin stack ni detalles internos', async () => {
    mock.method(console, 'error', () => {});
    mock.method(eventoModel, 'listarEventos', async () => {
      throw new Error('password authentication failed for user "postgres" at 10.0.0.5');
    });
    const r = await pedir('GET', '/eventos', { token: firmar(ESTUDIANTE) });
    esperarError(r, 500, 'Error interno del servidor');
    assert.equal(r.texto.includes('postgres'), false);
    assert.equal(r.texto.includes('10.0.0.5'), false);
  });

  test('una ruta que no existe responde 404 con { error }', async () => {
    esperarError(await pedir('GET', '/no-existe', { token: firmar(ESTUDIANTE) }), 404, 'Ruta no encontrada');
  });
});