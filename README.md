# Plataforma de Eventos Universitarios — Backend

API REST para publicar eventos universitarios, inscribir estudiantes con cupos limitados y controlar la asistencia. Proyecto final de **Tecnologías Emergentes**.

- **Stack:** Node.js + Express 5 + PostgreSQL
- **Autenticación:** JWT con dos roles
- **Regla principal:** aforo estricto, sin sobreventa ni inscripciones duplicadas

## Integrantes

1. Luis Gustavo Tonconi
2. Alan Steven Mamani Tarquino
3. Noemi Wendy Avalos Chura
4. Wilfredo Huallpa Rodriguez
5. Diego Gabriel Mamani Flores

## Roles del sistema

| Rol | Permisos |
|---|---|
| **Estudiante** | Ver eventos, inscribirse si hay cupo, consultar sus inscripciones y cancelar. |
| **Organizador** | Crear, editar y eliminar sus propios eventos, ver inscritos y marcar asistencia. |

Los dos roles pueden ver la lista y el detalle de los eventos. El backend comprueba el rol y la propiedad del evento; un organizador solo gestiona los eventos que creó.

## Tecnologías

Node.js 24 LTS recomendado, Express 5, PostgreSQL, `pg`, `jsonwebtoken`, `bcryptjs`, `dotenv`, `cors`, `nodemon` y `node:test`.

## Instalación y ejecución

### 1. Instalar dependencias

```bash
git clone https://github.com/Steven-A007/plataforma-eventos-universitarios-backend.git
cd plataforma-eventos-universitarios-backend
npm install
cp .env.example .env
# Editar .env y completar DATABASE_URL y JWT_SECRET
```

En Windows con PowerShell, usar `copy .env.example .env`.

### 2. Crear la base de datos

**Linux/macOS:**

```bash
createdb eventos
psql eventos -f database/schema.sql
psql eventos -f database/seed.sql
```

**Windows:**

1. Instalar PostgreSQL desde <https://www.postgresql.org/download/windows/> y anotar la contraseña de `postgres`.
2. Abrir **SQL Shell (psql)** o agregar `C:\Program Files\PostgreSQL\<versión>\bin` al `PATH`.
3. Desde la raíz del proyecto, ejecutar:

```powershell
createdb -U postgres eventos
psql -U postgres -d eventos -f database/schema.sql
psql -U postgres -d eventos -f database/seed.sql
```

También se pueden ejecutar `schema.sql` y `seed.sql` desde pgAdmin con el Query Tool.

**Docker (Linux/macOS):**

```bash
docker run -d --name eventos-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=eventos -p 5432:5432 postgres:16
docker exec -i eventos-db psql -U postgres -d eventos < database/schema.sql
docker exec -i eventos-db psql -U postgres -d eventos < database/seed.sql
```

En PowerShell, usar `Get-Content database/schema.sql | docker exec -i eventos-db psql -U postgres -d eventos` (lo mismo para `seed.sql`).

> `schema.sql` borra y recrea las tablas. `seed.sql` se ejecuta después del esquema.

### 3. Arrancar y verificar

```bash
npm run dev
curl http://localhost:3000/api/health
# {"ok":true}
```

El servidor queda en `http://localhost:3000`.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Arranca con nodemon (recarga al guardar) |
| `npm start` | Arranca sin recarga |
| `npm test` | Ejecuta las pruebas con `node:test` |

## Variables de entorno

| Variable | Descripción |
|---|---|
| `PORT` | Puerto del servidor (por defecto `3000`) |
| `DATABASE_URL` | Conexión de PostgreSQL |
| `JWT_SECRET` | Clave para firmar y verificar los tokens |

El `.env` es local y nunca se sube al repositorio. Ejemplos:

```env
# Linux/macOS
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/eventos

# Windows
DATABASE_URL=postgresql://postgres:TU_CONTRASENA@localhost:5432/eventos
```

La conexión usa SSL solo cuando la base no está en `localhost` o `127.0.0.1`.

## Usuarios de prueba

El seed crea un usuario por rol. La contraseña de ambos es `123456`.

| Rol | Nombre | Correo |
|---|---|---|
| Estudiante | Ana Mamani | `ana@correo.com` |
| Organizador | Organizador Demo | `organizador@correo.com` |

También carga 4 eventos. Ana ya está inscrita en "Feria de Ciencias" y "Charla de Emprendimiento" tiene cupo 1 para probar el evento lleno.

## Arquitectura

```
src/
  index.js        Configura Express y arranca el servidor
  config/db.js    Pool de PostgreSQL
  routes/         Definición de rutas
  controllers/    Validación y respuestas
  models/         Consultas SQL
  middlewares/    Token, roles, dueño y errores
  utils/          Validaciones y ErrorApi
database/         schema.sql y seed.sql
tests/            Pruebas automatizadas
docs/             Documentación
```

Cada petición pasa por ruta → middlewares → controlador → modelo → PostgreSQL. Los errores se responden siempre como `{ "error": "..." }` desde el manejador central.

## Autenticación y permisos

- Contraseñas con **bcrypt** (10 rondas); nunca se devuelven.
- Login devuelve un **JWT HS256** con `{ id, rol }`, válido por **2 horas**.
- Las rutas protegidas usan `Authorization: Bearer <token>`.
- El usuario y el dueño del evento salen del token, no del cuerpo ni de la URL.
- Orden de revisión: **401** token → **403** rol → **404** no existe → **403** dueño → **400** datos → **409** conflicto.
- Mensajes fijos: `Falta el token de autenticación`, `Token inválido`, `El token venció, inicia sesión de nuevo`, `No tienes permiso para realizar esta acción`.

## API

**Base:** `http://localhost:3000/api`  
**Formato:** JSON. **Fechas:** `YYYY-MM-DD`.

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/health` | Público |
| POST | `/auth/register` | Público |
| POST | `/auth/login` | Público |
| GET | `/eventos` | Autenticado |
| GET | `/eventos/:id` | Autenticado |
| POST | `/eventos` | Organizador |
| PUT | `/eventos/:id` | Organizador dueño |
| DELETE | `/eventos/:id` | Organizador dueño |
| POST | `/eventos/:id/inscribirse` | Estudiante |
| DELETE | `/eventos/:id/inscripcion` | Estudiante |
| GET | `/mis-inscripciones` | Estudiante |
| GET | `/eventos/:id/inscritos` | Organizador dueño |
| PATCH | `/inscripciones/:id/asistencia` | Organizador dueño |

Cuerpos, respuestas y ejemplos completos: [`docs/acuerdos-api.md`](docs/acuerdos-api.md).

```bash
# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"correo":"ana@correo.com","contrasena":"123456"}'
```

## Errores

Todas las respuestas usan `{ "error": "Mensaje" }`.

| Código | Cuándo |
|---|---|
| 400 | Datos inválidos, incompletos o JSON mal formado |
| 401 | Sin token, token inválido o vencido |
| 403 | Rol incorrecto o usuario que no es dueño |
| 404 | Recurso o ruta inexistente |
| 409 | Correo repetido, cupo lleno o inscripción duplicada |
| 500 | Error interno o de configuración |

## Modelo de datos

- **usuarios:** `id`, `nombre`, `correo` único, `contrasena` (hash), `rol` (`estudiante` u `organizador`), `carrera` obligatoria al registrar estudiantes; los antiguos pueden editar su perfil.
- **eventos:** `id`, `titulo`, `descripcion`, `fecha`, `lugar`, `cupo` (> 0), `id_organizador`.
- **inscripciones:** `id`, `id_usuario`, `id_evento`, `asistio`; `UNIQUE (id_usuario, id_evento)` y borrado en cascada.

`cupos_disponibles` se calcula como `cupo - inscripciones` y nunca es negativo.

## Regla de negocio

1. **Aforo estricto:** si no quedan cupos, la inscripción devuelve `409`.
2. **Sin sobreventa:** inscribir y cancelar usan una transacción con `SELECT ... FOR UPDATE`; dos solicitudes simultáneas al último cupo no lo superan.
3. **Inscripción única:** un estudiante no puede inscribirse dos veces al mismo evento (`409`).
4. **Cancelación:** elimina la inscripción y libera el cupo de inmediato.
5. **Cupo mínimo al editar:** no se puede reducir por debajo de los inscritos (`400`).
6. **Permisos:** solo estudiantes se inscriben o cancelan; solo el organizador dueño gestiona su evento.

## Pruebas

```bash
npm test
```

Las pruebas usan `node:test` y simulan la base. Cubren permisos, inscripciones, cupos, asistencia, errores y seguridad. Resultado actual: **122 pruebas, 0 fallos**.

- [`docs/pruebas-seguridad.md`](docs/pruebas-seguridad.md)
- [`docs/pruebas-sistema.md`](docs/pruebas-sistema.md) — flujo completo con los dos roles, 37/37 comprobaciones y prueba de concurrencia.

## Documentación

[Acuerdos de la API](docs/acuerdos-api.md) · [Backlog](docs/backlog.md) · [Guía de Git](docs/guia-git.md) · [Pruebas de seguridad](docs/pruebas-seguridad.md) · [Pruebas del sistema](docs/pruebas-sistema.md)

## Frontend

[plataforma-eventos-universitarios-frontend](https://github.com/Steven-A007/plataforma-eventos-universitarios-frontend) — se conecta con `VITE_API_URL=http://localhost:3000/api`.

## Limitaciones conocidas

- La fecha no incluye hora.
- Cancelar conserva la fila con cancelada=true; reinscribirse reactiva la misma fila. Eliminar el evento sí elimina las inscripciones por cascada.
- El registro permite elegir rol de organizador sin aprobación.
- El token vence a las 2 horas y no hay refresh token.
- CORS está abierto para desarrollo y no hay límite de intentos de login.

## Política de registro corregida
El registro público solo crea estudiantes. Para habilitar un organizador real, un administrador de la base de datos puede ejecutar `UPDATE usuarios SET rol = 'organizador' WHERE correo = 'correo-autorizado@ejemplo.com';` después de registrar la cuenta. El usuario debe cerrar sesión e ingresar nuevamente; si se revocan roles existentes, los tokens previos pueden seguir siendo válidos hasta 2 horas, por lo que se debe rotar el secreto JWT si se necesita revocación inmediata.

Configura `CORS_ORIGINS` con los orígenes reales del frontend si se publica. El backend comprueba la conexión antes de escuchar. Consulta `GUIA_ENTREGA.md` para una prueba completa.
