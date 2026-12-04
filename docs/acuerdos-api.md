# Acuerdos de la API

URL base: `http://localhost:3000/api`

Autenticación: header `Authorization: Bearer <token>` en todas las rutas, excepto registro y login.

## Formato de errores

Todas las respuestas de error usan este formato:

```json
{ "error": "Mensaje claro del problema" }
```

| Código | Cuándo |
|---|---|
| 400 | Datos inválidos o incompletos |
| 401 | Sin token, token inválido o vencido |
| 403 | El rol o el usuario no tiene permiso |
| 404 | El recurso no existe |
| 409 | Conflicto: cupo agotado o ya inscrito |

## Endpoints

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| POST | `/auth/register` | Público | Registrar usuario |
| POST | `/auth/login` | Público | Iniciar sesión, devuelve el token |
| GET | `/eventos` | Autenticado | Listar eventos con cupos disponibles |
| POST | `/eventos` | Organizador | Crear evento |
| PUT | `/eventos/:id` | Organizador dueño | Editar evento |
| DELETE | `/eventos/:id` | Organizador dueño | Eliminar evento |
| POST | `/eventos/:id/inscribirse` | Estudiante | Inscribirse a un evento |
| DELETE | `/eventos/:id/inscripcion` | Estudiante | Cancelar inscripción |
| GET | `/mis-inscripciones` | Estudiante | Ver mis inscripciones |
| GET | `/eventos/:id/inscritos` | Organizador dueño | Ver lista de inscritos |
| PATCH | `/inscripciones/:id/asistencia` | Organizador dueño | Marcar asistencia |

## Detalle de cada endpoint

(Completar con el cuerpo de la petición y la respuesta de cada uno. Ejemplo:)

### POST `/auth/login`

Petición:
```json
{ "email": "ana@correo.com", "password": "123456" }
```

Respuesta 200:
```json
{ "token": "...", "usuario": { "id": 1, "nombre": "Ana", "rol": "estudiante" } }
```