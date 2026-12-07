// Pruebas del manejador central de errores (CL16).
// Se ejecutan con:  npm test
// No necesitan base de datos ni servidor: se llama al manejador con req/res simulados.

const { test, describe, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');

const ErrorApi = require('../src/utils/errorApi');
const { rutaNoEncontrada, manejarErrores } = require('../src/middlewares/errores');

function simularRespuesta() {
  const res = {
    headersSent: false,
    status(codigo) {
      res.codigo = codigo;
      return res;
    },
    json(cuerpo) {
      res.cuerpo = cuerpo;
      return res;
    },
  };
  return res;
}

function manejar(err, res = simularRespuesta()) {
  let siguiente;
  manejarErrores(err, {}, res, (e) => {
    siguiente = e;
  });
  return { res, siguiente };
}

afterEach(() => {
  mock.restoreAll();
});

describe('rutaNoEncontrada', () => {
  test('responde 404 con { error }', () => {
    const res = simularRespuesta();
    rutaNoEncontrada({}, res);
    assert.equal(res.codigo, 404);
    assert.deepEqual(res.cuerpo, { error: 'Ruta no encontrada' });
  });
});

describe('manejarErrores', () => {
  test('ErrorApi usa su propio código y mensaje', () => {
    const { res } = manejar(new ErrorApi(409, 'Ya estás inscrito en este evento'));
    assert.equal(res.codigo, 409);
    assert.deepEqual(res.cuerpo, { error: 'Ya estás inscrito en este evento' });
  });

  test('JSON mal formado responde 400', () => {
    const err = Object.assign(new SyntaxError('Unexpected token'), { type: 'entity.parse.failed' });
    const { res } = manejar(err);
    assert.equal(res.codigo, 400);
    assert.deepEqual(res.cuerpo, { error: 'El cuerpo de la petición no es un JSON válido' });
  });

  test('cuerpo demasiado grande responde 400', () => {
    const err = Object.assign(new Error('too large'), { type: 'entity.too.large', status: 413 });
    const { res } = manejar(err);
    assert.equal(res.codigo, 400);
    assert.deepEqual(res.cuerpo, { error: 'El cuerpo de la petición es demasiado grande' });
  });

  test('violación de unicidad de la base responde 409', () => {
    const { res } = manejar(Object.assign(new Error('duplicate key'), { code: '23505' }));
    assert.equal(res.codigo, 409);
    assert.ok(res.cuerpo.error);
  });

  test('dato con formato inválido para la base responde 400', () => {
    const { res } = manejar(Object.assign(new Error('invalid input syntax'), { code: '22P02' }));
    assert.equal(res.codigo, 400);
    assert.ok(res.cuerpo.error);
  });

  test('error desconocido responde 500 sin mostrar detalles internos', () => {
    mock.method(console, 'error', () => {});
    const { res } = manejar(new Error('password authentication failed for user "postgres"'));
    assert.equal(res.codigo, 500);
    assert.deepEqual(res.cuerpo, { error: 'Error interno del servidor' });
  });

  test('si ya se empezó a responder, pasa el error a Express', () => {
    const res = simularRespuesta();
    res.headersSent = true;
    const err = new Error('tarde');
    const { siguiente } = manejar(err, res);
    assert.equal(siguiente, err);
    assert.equal(res.codigo, undefined);
  });
});