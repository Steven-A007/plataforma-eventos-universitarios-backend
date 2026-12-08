// Ejecutar únicamente con una base de pruebas, el backend iniciado y usuarios de seed.sql.
// Crea un evento temporal y lo elimina en finally. No altera los eventos existentes.
const assert = require('node:assert/strict');
const API = (process.env.API_URL || 'http://localhost:3000/api').replace(/\/$/, '');
let organizador, id;
let aprobadas = 0;
async function pedir(method, ruta, token, body, esperado = 200) {
  const r = await fetch(API + ruta, {
    method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  const data = await r.json();
  assert.equal(r.status, esperado, `${method} ${ruta}: ${r.status} — ${data.error || ''}`);
  aprobadas++; console.log(`OK ${method} ${ruta} (${r.status})`);
  return data;
}
async function main() {
  await pedir('GET', '/health');
  await pedir('GET', '/eventos', null, undefined, 401);
  organizador = (await pedir('POST', '/auth/login', null, { correo: process.env.TEST_ORG_EMAIL || 'organizador@correo.com', contrasena: process.env.TEST_ORG_PASSWORD || '123456' })).token;
  const estudiante = (await pedir('POST', '/auth/login', null, { correo: process.env.TEST_EST_EMAIL || 'ana@correo.com', contrasena: process.env.TEST_EST_PASSWORD || '123456' })).token;
  await pedir('POST', '/auth/login', null, { correo: 'sin-cuenta@example.invalid', contrasena: '123456' }, 401);
  await pedir('POST', '/auth/register', null, { nombre: 'Prueba', correo: 'no-crear@example.invalid', contrasena: '123456', rol: 'organizador' }, 400);
  await pedir('POST', '/auth/register', null, { nombre: 'Prueba', correo: 'sin-carrera@example.invalid', contrasena: '123456' }, 400);
  const fecha = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const datos = { titulo: `Prueba temporal ${Date.now()}`, descripcion: 'Prueba automatizada de integración', fecha, lugar: 'Aula de pruebas', cupo: 1, hora: '14:30', categoria: 'Tecnología' };
  await pedir('POST', '/eventos', estudiante, datos, 403);
  const nuevo = await pedir('POST', '/eventos', organizador, datos, 201);
  id = nuevo.evento.id;
  assert.equal(nuevo.evento.cupos_disponibles, 1);
  assert.equal(nuevo.evento.hora, "14:30");
  assert.equal(nuevo.evento.categoria, "Tecnología");
  const lista = await pedir('GET', '/eventos', estudiante);
  assert.ok(lista.eventos.some(e => e.id === id));
  await pedir('PUT', `/eventos/${id}`, estudiante, datos, 403);
  const actualizado = await pedir('PUT', `/eventos/${id}`, organizador, { ...datos, lugar: 'Aula modificada' });
  assert.equal(actualizado.evento.lugar, 'Aula modificada');
  const inscrito = await pedir('POST', `/eventos/${id}/inscribirse`, estudiante, undefined, 201);
  assert.equal(inscrito.cupos_disponibles, 0);
  await pedir('POST', `/eventos/${id}/inscribirse`, estudiante, undefined, 409);
  await pedir('POST', `/eventos/${id}/inscribirse`, organizador, undefined, 403);
  const detalle = await pedir('GET', `/eventos/${id}`, estudiante);
  assert.equal(detalle.evento.cupos_disponibles, 0);
  const propios = await pedir('GET', '/mis-inscripciones', estudiante);
  assert.ok(propios.inscripciones.some(i => i.id_evento === id));
  await pedir('GET', `/eventos/${id}/inscritos`, estudiante, undefined, 403);
  const inscritos = await pedir('GET', `/eventos/${id}/inscritos`, organizador);
  assert.equal(inscritos.total_inscritos, 1);
  const inscripcion = inscritos.inscritos[0].id;
  await pedir('PATCH', `/inscripciones/${inscripcion}/asistencia`, estudiante, { asistio: true }, 403);
  await pedir('PATCH', `/inscripciones/${inscripcion}/asistencia`, organizador, { asistio: true });
  const asistencia = await pedir('GET', `/eventos/${id}/inscritos`, organizador);
  assert.equal(asistencia.inscritos[0].asistio, true);
  await pedir('PATCH', `/inscripciones/${inscripcion}/asistencia`, organizador, { asistio: false });
  const cancelada = await pedir('DELETE', `/eventos/${id}/inscripcion`, estudiante);
  assert.equal(cancelada.cupos_disponibles, 1);
  const historial = await pedir('GET','/mis-inscripciones', estudiante);
  assert.ok(historial.inscripciones.some(i=>i.id_evento===id && i.cancelada===true));
  const reactivar = await pedir('POST', `/eventos/${id}/inscribirse`, estudiante, undefined, 201);
  assert.equal(reactivar.cupos_disponibles,0);
  await pedir('DELETE', `/eventos/${id}`, estudiante, undefined, 403);
  await pedir('DELETE', `/eventos/${id}`, organizador);
  await pedir('GET', `/eventos/${id}`, estudiante, undefined, 404);
  id = null;
  console.log(`\n${aprobadas} peticiones verificadas. Integración básica correcta.`);
}
main().catch(err => { console.error('FALLO:', err.message); process.exitCode = 1; }).finally(async () => {
  if (id && organizador) {
    try { await pedir('DELETE', `/eventos/${id}`, organizador); }
    catch { console.error(`Revisar/eliminar manualmente evento temporal ${id}`); }
  }
});
