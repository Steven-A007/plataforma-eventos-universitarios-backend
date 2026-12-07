# Pruebas de seguridad (CL23)

Este documento recoge qué se probó para comprobar que la API rechaza lo que debe rechazar, cómo repetir las pruebas y qué se observó.

- **Archivo de pruebas:** `tests/seguridad.test.js`
- **Cómo ejecutarlas:** `npm test` (no necesitan base de datos: se levanta la API completa con Express, rutas, middlewares y controladores reales, y solo se simulan los modelos).
- **Contrato de referencia:** `docs/acuerdos-api.md`. Orden de revisión: 401 (token) → 403 (rol) → 404 (no existe) → 403 (no es el dueño) → 400 (datos) → 409 (conflicto).

## Resumen de los cuatro casos pedidos

| # | Ataque | Respuesta esperada | Mensaje |
|---|---|---|---|
| 1 | Token alterado, falso, vencido o ausente | **401** | `Token inválido` / `El token venció, inicia sesión de nuevo` / `Falta el token de autenticación` |
| 2 | ID de un evento ajeno en la URL | **403** | `Solo el organizador que creó el evento puede modificarlo` |
| 3 | Rol incorrecto | **403** | `No tienes permiso para realizar esta acción` |
| 4 | Datos inválidos | **400** | Un mensaje claro del primer problema encontrado |

En todos los casos la respuesta tiene el formato `{ "error": "mensaje" }` y **no se ejecuta ninguna escritura en la base** (las pruebas lo comprueban vigilando que los modelos `crearEvento`, `actualizarEvento`, `eliminarEvento`, `inscribir`, `cancelar` y `actualizarAsistencia` no se llamen).

## 1. Token alterado (401)

Cada caso se prueba contra las 10 rutas protegidas de la API.

| Caso | Cómo se simula | Resultado esperado |
|---|---|---|
| Sin header `Authorization` | Petición sin token | 401 `Falta el token de autenticación` |
| Esquema incorrecto | `Basic ...`, `Bearer` vacío, `Token ...` | 401 `Falta el token de autenticación` |
| Texto basura | `Authorization: Bearer esto-no-es-un-jwt` | 401 `Token inválido` |
| Rol alterado | Token real de estudiante con el payload cambiado a `organizador` y la firma original | 401 `Token inválido` |
| Id alterado | Token real del organizador 3 con el payload cambiado al id 2 (el dueño) | 401 `Token inválido` |
| Otro secreto | Token firmado con un secreto distinto a `JWT_SECRET` | 401 `Token inválido` |
| Algoritmo `none` | Token sin firma | 401 `Token inválido` |
| Otro algoritmo | Token HS384 (el backend solo acepta HS256) | 401 `Token inválido` |
| Vencido | Token con `exp` en el pasado | 401 `El token venció, inicia sesión de nuevo` |
| Sin id o rol | Token bien firmado pero sin `id` ni `rol` | 401 `Token inválido` |

Por qué se comporta así: `src/middlewares/auth.js` verifica la firma con `jwt.verify(..., { algorithms: ['HS256'] })`, así que cualquier cambio en el payload invalida la firma, y fijar el algoritmo cierra el ataque de `alg: none`. Además, el rol y el id que usa el backend salen **del token verificado**, nunca de lo que mande el cliente.

## 2. ID de un evento ajeno en la URL (403)

Situación: el evento 1 es del organizador 2. El organizador 3 (que también tiene un token válido) intenta tocarlo.

| Petición del organizador 3 | Resultado esperado |
|---|---|
| `PUT /api/eventos/1` | 403, el evento no cambia |
| `DELETE /api/eventos/1` | 403, el evento no se elimina |
| `GET /api/eventos/1/inscritos` | 403, no se leen nombres ni correos de los estudiantes |
| `PATCH /api/inscripciones/5/asistencia` (la inscripción 5 es del evento 1) | 403, no se marca asistencia |
| `PUT /api/eventos/1` con `id_organizador: 3` en el cuerpo | 403: el dueño se compara con el token, no con el cuerpo |
| `PUT /api/eventos/1` con cuerpo inválido | 403 (no 400): un ajeno no aprende nada de las validaciones |

Controles que también se prueban:

- El organizador dueño sí puede hacer las cuatro acciones (200).
- Evento inexistente: 404 para un organizador y 403 para un estudiante (no se revela qué ids existen).
- Ids mal formados en la URL (`abc`, `0`, `-1`, `1.5`, `1;DROP TABLE eventos`, `1' OR '1'='1`, `99999999999999`) responden 404 **sin consultar la base**. Las consultas además usan parámetros (`$1`), así que la inyección SQL no es posible.

## 3. Rol incorrecto (403)

| Rol del token | Petición | Resultado esperado |
|---|---|---|
| estudiante | `POST /eventos`, `PUT /eventos/1`, `DELETE /eventos/1` | 403 |
| estudiante | `GET /eventos/1/inscritos`, `PATCH /inscripciones/5/asistencia` | 403 |
| organizador | `POST /eventos/1/inscribirse`, `DELETE /eventos/1/inscripcion`, `GET /mis-inscripciones` | 403 |
| rol inventado (`admin`, `superadmin`, `Organizador`, `ORGANIZADOR`) | crear evento, inscribirse | 403 |

El 403 de rol se revisa antes que el 404 y el 400: un estudiante que manda un cuerpo vacío a `POST /eventos` recibe 403, no 400.

## 4. Datos inválidos (400)

**Eventos** (`POST /eventos` y `PUT /eventos/:id`, mismas reglas):

| Dato inválido | Ejemplo |
|---|---|
| Cuerpo vacío o ausente | `{}` |
| Campo faltante o vacío | sin `titulo`, `titulo: "   "`, sin `descripcion` |
| Tipo incorrecto | `titulo: 12345`, `cupo: "25"` |
| Texto demasiado largo | `titulo` o `lugar` de 151 caracteres |
| Fecha mal escrita | `15/12/2099`, `mañana` |
| Fecha que no existe | `2099-02-30` |
| Fecha en el pasado | `2020-01-01` |
| Cupo inválido | `0`, `-5`, `2.5`, `null`, `99999999999` (fuera del rango de la base) |
| Cupo menor a los inscritos (solo `PUT`) | 400 `El cupo no puede ser menor a la cantidad de inscritos` |

**Asistencia** (`PATCH /inscripciones/:id/asistencia`): `asistio` debe ser `true` o `false`. Se rechazan `"true"`, `1`, `0`, `null`, `"si"`, `[]`, `{}`, el cuerpo vacío y la ausencia de cuerpo.

**Registro y login:** campos faltantes, correo mal escrito, contraseña de menos de 6 caracteres o de más de 72 bytes, nombre de más de 100 caracteres, contraseña que no es texto, y `rol` inventado (`admin`, `superadmin`, `Organizador`, números, booleanos) responden 400 sin crear el usuario.

**JSON mal formado:** 400 con `El cuerpo de la petición no es un JSON válido`.

## 5. Comprobaciones adicionales

| Prueba | Resultado esperado |
|---|---|
| `POST /eventos` con `id_organizador: 99` en el cuerpo | El evento queda a nombre del usuario del token |
| `PUT /eventos/:id` con `id_organizador` en el cuerpo | El campo se ignora, el dueño no cambia |
| `POST /eventos/1/inscribirse` con `id_usuario: 50` en el cuerpo | Se inscribe al usuario del token |
| `GET /mis-inscripciones?id_usuario=50` y cancelar con `id_usuario` en el cuerpo | Se usa siempre el id del token |
| Registro y login | Nunca devuelven la contraseña ni su hash |
| Token del login | Solo lleva `id`, `rol`, `iat` y `exp`; dura 2 horas |
| Login con correo inexistente vs. contraseña incorrecta | Respuesta idéntica (401 `Correo o contraseña incorrectos`) |
| Fallo de la base de datos | 500 `Error interno del servidor`, sin stack ni detalles internos |
| Ruta inexistente | 404 `Ruta no encontrada` en formato `{ error }` |

## Observaciones y riesgos conocidos

Estas cosas no son fallos de las pruebas, pero conviene tenerlas presentes (y poder explicarlas en la defensa):

1. **Cualquiera puede registrarse como `organizador`.** El contrato (`acuerdos-api.md`) lo permite a propósito para que el proyecto sea fácil de probar. En un sistema real el rol de organizador lo asignaría un administrador o se validaría con un código de invitación. Un tercer rol (por ejemplo `admin`) se agregaría añadiendo el valor en `validarAuth.js` (`ROLES_VALIDOS`), en la tabla `usuarios` y usando `permitirRoles('admin')` en las rutas que correspondan.
2. **El token es sin estado.** Si se borra un usuario o se le cambia el rol, su token sigue sirviendo hasta que venza (2 horas). Es el costo normal de usar JWT sin lista de revocación.
3. **Express envía el header `X-Powered-By: Express`.** Se puede quitar con `app.disable('x-powered-by')` en `src/index.js`. No se agregó aquí para no tocar un archivo compartido sin avisar (ver `REGLAS.md`, sección 1). También se podría sumar `helmet` y limitar intentos de login con `express-rate-limit`.
4. **`cors()` está abierto a cualquier origen.** Para producción conviene limitarlo al dominio del frontend.
5. **Los modelos están simulados** en estas pruebas. Que las consultas SQL usen parámetros (`$1`) se comprobó leyendo el código de `src/models/`, no con una base real.

## Prueba manual contra el servidor real (opcional)

Con la base cargada con `database/seed.sql` y el servidor corriendo (`npm run dev`):

```bash
# 1. Token alterado -> 401
curl -i http://localhost:3000/api/eventos -H "Authorization: Bearer abc.def.ghi"

# Tokens válidos
TOKEN_EST=$(curl -s -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" \
  -d '{"correo":"ana@correo.com","contrasena":"123456"}' | node -pe "JSON.parse(require('fs').readFileSync(0)).token")
TOKEN_ORG=$(curl -s -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" \
  -d '{"correo":"organizador@correo.com","contrasena":"123456"}' | node -pe "JSON.parse(require('fs').readFileSync(0)).token")

# 3. Rol incorrecto: estudiante crea evento -> 403
curl -i -X POST http://localhost:3000/api/eventos -H "Authorization: Bearer $TOKEN_EST" \
  -H "Content-Type: application/json" -d '{"titulo":"x","descripcion":"x","fecha":"2099-01-01","lugar":"x","cupo":5}'

# 2. Evento ajeno: registrar otro organizador y editar el evento 1 -> 403
TOKEN_ORG2=$(curl -s -X POST http://localhost:3000/api/auth/register -H "Content-Type: application/json" \
  -d '{"nombre":"Otro Org","correo":"otro.org@correo.com","contrasena":"123456","rol":"organizador"}' \
  | node -pe "JSON.parse(require('fs').readFileSync(0)).token")
curl -i -X PUT http://localhost:3000/api/eventos/1 -H "Authorization: Bearer $TOKEN_ORG2" \
  -H "Content-Type: application/json" -d '{"titulo":"x","descripcion":"x","fecha":"2099-01-01","lugar":"x","cupo":5}'

# 4. Datos inválidos: cupo negativo -> 400
curl -i -X POST http://localhost:3000/api/eventos -H "Authorization: Bearer $TOKEN_ORG" \
  -H "Content-Type: application/json" -d '{"titulo":"x","descripcion":"x","fecha":"2099-01-01","lugar":"x","cupo":-5}'
```

## Resultado de la última ejecución

> Pegar aquí la salida de `npm test` (las líneas finales con `# tests`, `# pass` y `# fail`) y la fecha en que se corrió.