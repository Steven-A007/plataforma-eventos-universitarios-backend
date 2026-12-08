const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validarRegistro } = require('../src/utils/validarAuth');
const { validarEvento, parsearId } = require('../src/utils/validarEvento');
const registro = { nombre: 'Estudiante', correo: ' Prueba@Correo.com ', contrasena: 'abcdef' };
const evento = { titulo: 'Feria', descripcion: 'Descripción', fecha: '2099-12-20', lugar: 'Aula', cupo: 5 };
test('registro público normaliza correo y asigna estudiante', () => {
  const { datos } = validarRegistro(registro);
  assert.equal(datos.rol, 'estudiante'); assert.equal(datos.correo, 'prueba@correo.com');
});
test('registro público no permite obtener rol organizador', () => {
  assert.match(validarRegistro({ ...registro, rol: 'organizador' }).error, /autorización/);
});
test('registro rechaza contraseña corta y correo inválido', () => {
  assert.ok(validarRegistro({ ...registro, contrasena: '123' }).error);
  assert.ok(validarRegistro({ ...registro, correo: 'mal' }).error);
});
test('evento válido se acepta y cupos incorrectos se rechazan', () => {
  assert.deepEqual(validarEvento(evento).datos, evento);
  for (const cupo of [0, -1, 1.5, '5', 2147483648]) assert.ok(validarEvento({ ...evento, cupo }).error);
});
test('fecha inexistente y fecha pasada no se aceptan al crear', () => {
  for (const fecha of ['2026-02-30', '2000-01-01']) assert.ok(validarEvento({ ...evento, fecha }).error);
  assert.ok(validarEvento({ ...evento, fecha: '2000-01-01' }, { permitirFechaPasada: true }).datos);
});
test('identificadores válidos sin SQL injection', () => {
  assert.equal(parsearId('1'), 1);
  for (const id of ['0', '-1', '1 OR 1=1', '1.2', '2147483648']) assert.equal(parsearId(id), null);
});
