# Acuerdos de la API

Este documento es el contrato entre backend y frontend. Si cambia un endpoint, un campo o un mensaje de error, se actualiza aquí en el mismo PR y se avisa al grupo.

- **URL base:** `http://localhost:3000/api` (en el frontend es `VITE_API_URL`).
- **Formato:** todo se envía y se recibe en JSON (`Content-Type: application/json`).
- **Autenticación:** header `Authorization: Bearer <token>` en todas las rutas, excepto `/health`, `/auth/register` y `/auth/login`.
- **Token (JWT):** se firma con `JWT_SECRET`, contiene `{ id, rol }` y vence a las 2 horas.
- **Roles:** `estudiante` y `organizador`.
- **Fechas:** texto `YYYY-MM-DD` (por ejemplo `2026-12-15`).

## Formato de errores

Todas las respuestas de error usan este formato, siempre con la clave `error` y un texto claro para mostrar al usuario:

```json
{ "error": "Mensaje claro del problema" }
```

| Código | Cuándo |
|---|---|
| 400 | Datos inválidos o incompletos |
| 401 | Sin token, token inválido o token vencido |
| 403 | El rol o el usuario no tiene permiso |
| 404 | El recurso no existe |
| 409 | Conflicto: correo repetido, cupo agotado o ya inscrito |
| 500 | Error interno del servidor |

Mensajes fijos de autenticación y permisos (los devuelven los middlewares):

| Código | Mensaje |
|---|---|
| 401 | `Falta el token de autenticación` |
| 401 | `Token inválido` |
| 401 | `El token venció, inicia sesión de nuevo` |
| 403 | `No tienes permiso para realizar esta acción` |

Mensajes fijos de conflicto (409), para que el frontend pueda mostrarlos tal cual:

| Situación | Mensaje |
|---|---|
| Correo ya registrado | `Ya existe un usuario con ese correo` |
| Evento lleno | `El evento ya no tiene cupos disponibles` |
| Doble inscripción | `Ya estás inscrito en este evento` |

El frontend muestra el texto de `error` tal como llega. Las validaciones devuelven un solo mensaje (el primer problema encontrado).

Cuando una ruta tiene varios problemas posibles, el orden de revisión es: 401 (token) → 403 (rol) → 404 (no existe) → 403 (no es el dueño) → 400 (datos) → 409 (conflicto).

## Modelos de datos

**Usuario**

| Campo | Tipo | Notas |
|---|---|---|
| `id` | número | |
| `nombre` | texto | |
| `correo` | texto | Único |
| `rol` | texto | `estudiante` u `organizador` |
| `carrera` | texto | Obligatorio para nuevos estudiantes |

La contraseña nunca se devuelve.

**Evento**

| Campo | Tipo | Notas |
|---|---|---|
| `id` | número | |
| `titulo` | texto | |
| `descripcion` | texto | |
| `fecha` | texto | `YYYY-MM-DD` |
| `lugar` | texto | |
| `cupo` | número | Cupo total, entero mayor a 0 |
| `cupos_disponibles` | número | `cupo` menos los inscritos. Lo calcula el backend, nunca es negativo |
| `id_organizador` | número | Usuario que creó el evento |

## Resumen de endpoints

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| GET | `/health` | Público | Comprobar que el backend responde |
| POST | `/auth/register` | Público | Registrar usuario |
| POST | `/auth/login` | Público | Iniciar sesión, devuelve el token |
| GET | `/eventos` | Autenticado | Listar eventos con cupos disponibles |
| GET | `/eventos/:id` | Autenticado | Ver el detalle de un evento |
| POST | `/eventos` | Organizador | Crear evento |
| PUT | `/eventos/:id` | Organizador dueño | Editar evento |
| DELETE | `/eventos/:id` | Organizador dueño | Eliminar evento |
| POST | `/eventos/:id/inscribirse` | Estudiante | Inscribirse a un evento |
| DELETE | `/eventos/:id/inscripcion` | Estudiante | Cancelar inscripción |
| GET | `/mis-inscripciones` | Estudiante | Ver mis inscripciones |
| GET | `/eventos/:id/inscritos` | Organizador dueño | Ver lista de inscritos |
| PATCH | `/inscripciones/:id/asistencia` | Organizador dueño | Marcar asistencia |

"Organizador dueño" es el organizador que creó ese evento. Otro organizador recibe 403.

---

## Detalle de cada endpoint

### GET `/health`

Rol: público.

Respuesta 200:
```json
{ "ok": true }
```

### POST `/auth/register`

Rol: público.

Petición:
```json
{
  "nombre": "Ana Mamani",
  "correo": "ana@correo.com",
  "contrasena": "123456",
  "rol": "estudiante",
  "carrera": "Sistemas"
}
```

- `nombre`, `correo` y `contrasena` son obligatorios. `contrasena` mínimo 6 caracteres. `correo` con formato válido.
- `rol` es opcional: únicamente `estudiante` en el registro público. Las cuentas de organizador se habilitan administrativamente. Solicitar `organizador` devuelve 400.
- `carrera` es obligatoria al registrar estudiantes. Los usuarios anteriores pueden conservar NULL hasta editar su perfil.

Respuesta 201 (el usuario queda con la sesión iniciada):
```json
{
  "token": "eyJhbGciOi...",
  "usuario": { "id": 1, "nombre": "Ana Mamani", "correo": "ana@correo.com", "rol": "estudiante", "carrera": "Sistemas" }
}
```

Errores: 400 (campos faltantes, correo mal escrito, contraseña corta, rol inválido), 409 (correo repetido).

### POST `/auth/login`

Rol: público.

Petición:
```json
{ "correo": "ana@correo.com", "contrasena": "123456" }
```

Respuesta 200:
```json
{
  "token": "eyJhbGciOi...",
  "usuario": { "id": 1, "nombre": "Ana Mamani", "correo": "ana@correo.com", "rol": "estudiante", "carrera": "Sistemas" }
}
```

Errores: 400 (falta el correo o la contraseña), 401 con `Correo o contraseña incorrectos` (el mismo mensaje para correo inexistente y contraseña errónea, para no revelar qué correos existen).

### GET `/eventos`

Rol: cualquier usuario autenticado.

Respuesta 200:
```json
{
  "eventos": [
    {
      "id": 1,
      "titulo": "Feria de Ciencias",
      "descripcion": "Exposición de proyectos de todas las carreras.",
      "fecha": "2026-12-15",
      "lugar": "Auditorio Central",
      "cupo": 30,
      "cupos_disponibles": 12,
      "id_organizador": 2
    }
  ]
}
```

Sin eventos devuelve `{ "eventos": [] }`. Orden: por fecha, del más cercano al más lejano. Un evento lleno aparece con `cupos_disponibles: 0` (el frontend muestra "Cupo completo").

### GET `/eventos/:id`

Rol: cualquier usuario autenticado.

Respuesta 200:
```json
{
  "evento": {
    "id": 1,
    "titulo": "Feria de Ciencias",
    "descripcion": "Exposición de proyectos de todas las carreras.",
    "fecha": "2026-12-15",
    "lugar": "Auditorio Central",
    "cupo": 30,
    "cupos_disponibles": 12,
    "id_organizador": 2
  }
}
```

Errores: 404 (`Evento no encontrado`).

### POST `/eventos`

Rol: organizador. El dueño del evento es el usuario del token; no se manda en el cuerpo.

Petición:
```json
{
  "titulo": "Taller de Programación",
  "descripcion": "Introducción a React para principiantes.",
  "fecha": "2026-12-18",
  "lugar": "Laboratorio 3",
  "cupo": 25
}
```

Todos los campos son obligatorios. `cupo` debe ser un entero mayor a 0. `fecha` no puede estar en el pasado.

Respuesta 201:
```json
{
  "evento": {
    "id": 2,
    "titulo": "Taller de Programación",
    "descripcion": "Introducción a React para principiantes.",
    "fecha": "2026-12-18",
    "lugar": "Laboratorio 3",
    "cupo": 25,
    "cupos_disponibles": 25,
    "id_organizador": 2
  }
}
```

Errores: 400 (datos inválidos), 403 (el usuario es estudiante).

### PUT `/eventos/:id`

Rol: organizador dueño. Reemplaza los datos del evento: se envían los mismos cinco campos que al crear, todos obligatorios.

Petición:
```json
{
  "titulo": "Taller de Programación con React",
  "descripcion": "Introducción a React para principiantes.",
  "fecha": "2026-12-19",
  "lugar": "Laboratorio 3",
  "cupo": 30
}
```

Respuesta 200:
```json
{
  "evento": {
    "id": 2,
    "titulo": "Taller de Programación con React",
    "descripcion": "Introducción a React para principiantes.",
    "fecha": "2026-12-19",
    "lugar": "Laboratorio 3",
    "cupo": 30,
    "cupos_disponibles": 30,
    "id_organizador": 2
  }
}
```

Errores: 400 (datos inválidos, o `cupo` menor a la cantidad de inscritos), 403 (estudiante, o evento de otro organizador), 404.

### DELETE `/eventos/:id`

Rol: organizador dueño. Al eliminar el evento se eliminan también sus inscripciones.

Respuesta 200:
```json
{ "mensaje": "Evento eliminado" }
```

Errores: 403, 404.

### POST `/eventos/:id/inscribirse`

Rol: estudiante. Sin cuerpo: el estudiante es el usuario del token.

Respuesta 201:
```json
{
  "inscripcion": { "id": 5, "id_evento": 1, "asistio": false },
  "cupos_disponibles": 11
}
```

Errores: 403 (el usuario es organizador), 404 (el evento no existe), 409 (`El evento ya no tiene cupos disponibles` o `Ya estás inscrito en este evento`).

El backend hace la validación y el registro en una sola transacción, para que dos inscripciones simultáneas al último cupo no lo superen.

### DELETE `/eventos/:id/inscripcion`

Rol: estudiante. Cancela la inscripción del usuario del token y libera el cupo.

Respuesta 200:
```json
{ "mensaje": "Inscripción cancelada", "cupos_disponibles": 12 }
```

Errores: 403 (el usuario es organizador), 404 (el evento no existe, o `No estás inscrito en este evento`).

### GET `/mis-inscripciones`

Rol: estudiante. Solo devuelve las inscripciones del usuario del token.

Respuesta 200:
```json
{
  "inscripciones": [
    {
      "id": 5,
      "id_evento": 1,
      "asistio": false,
      "evento": {
        "id": 1,
        "titulo": "Feria de Ciencias",
        "fecha": "2026-12-15",
        "lugar": "Auditorio Central"
      }
    }
  ]
}
```

Sin inscripciones devuelve `{ "inscripciones": [] }`.

### GET `/eventos/:id/inscritos`

Rol: organizador dueño.

Respuesta 200:
```json
{
  "cupo": 30,
  "total_inscritos": 2,
  "inscritos": [
    { "id": 5, "nombre": "Ana Mamani", "correo": "ana@correo.com", "carrera": "Sistemas", "asistio": false },
    { "id": 6, "nombre": "Carlos Quispe", "correo": "carlos@correo.com", "carrera": "Derecho", "asistio": true }
  ]
}
```

Importante: el `id` de cada inscrito es el **id de la inscripción** (no el del usuario). Es el que se usa en `PATCH /inscripciones/:id/asistencia`.

Errores: 403 (estudiante, u organizador de otro evento), 404.

### PATCH `/inscripciones/:id/asistencia`

Rol: organizador dueño del evento al que pertenece la inscripción.

Petición:
```json
{ "asistio": true }
```

`asistio` debe ser `true` o `false`. Se puede marcar y desmarcar.

Respuesta 200:
```json
{ "inscripcion": { "id": 5, "id_evento": 1, "asistio": true } }
```

Errores: 400 (`asistio` no es booleano), 403, 404.

---

## Lo que la API necesita de la base de datos (para CL2)

Los nombres de columna pueden variar, pero estos datos tienen que existir:

| Tabla | Datos |
|---|---|
| `usuarios` | `id`, `nombre`, `correo` (único), contraseña con hash, `rol` (`estudiante` u `organizador`), `carrera` (puede ser vacía) |
| `eventos` | `id`, `titulo`, `descripcion`, `fecha`, `lugar`, `cupo`, `id_organizador` (referencia a `usuarios`) |
| `inscripciones` | `id`, `id_usuario`, `id_evento`, `asistio` (por defecto falso), con `UNIQUE (id_usuario, id_evento)` |

Las inscripciones se eliminan con `ON DELETE CASCADE` al borrar el evento o el usuario. Cancelar marca `cancelada=true`; una reinscripción reactiva la misma fila. Los cupos cuentan únicamente inscripciones activas.
## Actualización 002
- Eventos: `hora` opcional HH:MM, `categoria` (General, Académico, Tecnología, Deportivo, Cultural, Emprendimiento), `imagen_url` HTTPS opcional.
- GET /mis-inscripciones incluye `cancelada` (booleano); GET /eventos/:id/inscritos solo incluye activos.
- GET /auth/perfil devuelve {usuario}; PUT /auth/perfil acepta nombre y carrera; PATCH /auth/contrasena acepta actual y nueva. Todas requieren JWT propio. El JWT previo sigue vigente hasta su vencimiento.
- Ejecutar database/migrations/002_mejoras.sql antes de iniciar el código actualizado.
- Inscribirse a un evento de fecha anterior a hoy devuelve 409. El estado finalizado se calcula por fecha, no por hora.
- Cancelar eventos de fecha anterior a hoy devuelve 409. Una reinscripción reactiva la fila, no registra un historial de cada cambio.
