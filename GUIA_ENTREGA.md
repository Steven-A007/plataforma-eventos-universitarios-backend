# Plataforma de Eventos Universitarios — entrega corregida

## 1. Antes de ejecutar

Conserva los proyectos originales y cualquier `.env` que uses localmente. Los ZIP corregidos no incluyen `.git`, `node_modules` ni credenciales. Descomprime cada ZIP en una carpeta nueva. Si ya tienes dependencias instaladas, puedes copiar los archivos corregidos sobre una copia de trabajo del proyecto original, pero **no conserves** `src/services/eventService.js`, `src/pages/Demo.jsx`, `src/pages/EventoInscritos.jsx` ni `src/mocks/` (se eliminaron por estar obsoletos). No borres tu `.git` ni el `.env` local. Si vas a entregar vía Git, revisa `git status` antes de confirmar los cambios.

Recomendado: Node.js 24 LTS, PostgreSQL, pgAdmin y VS Code. React Router del lockfile requiere Node 22.22.0 o superior. Mantuvimos las versiones originales de las dependencias y sus lockfiles; usa `npm ci`. No se pudo comprobar la instalación en el entorno de revisión por un fallo DNS de acceso a registry.npmjs.org.

## 2. Base de datos

Si ya existe una base de datos funcional, **no ejecutes schema.sql**, porque borra las tablas existentes. Puedes utilizar la misma base de datos: no cambiamos su esquema. Para una demostración limpia, crea otra base, por ejemplo `eventos_prueba`, en pgAdmin. Abre Query Tool de esa nueva base y ejecuta en orden los archivos `database/schema.sql` y `database/seed.sql` del Backend. El seed usa pgcrypto; el usuario de PostgreSQL debe tener permiso para crear la extensión. Las cuentas de prueba tienen contraseñas débiles: no las uses en producción.

## 3. Backend (terminal PowerShell de VS Code)

Abre la carpeta `plataforma-eventos-universitarios-backend` corregida.

```powershell
node -v
npm ci
Copy-Item .env.example .env
```

Si conservas tu `.env` local, no ejecutes el último comando. Edita `.env`, por ejemplo:

```env
PORT=3000
DATABASE_URL=postgresql://postgres:TU_CONTRASENA@localhost:5432/eventos_prueba
JWT_SECRET=REEMPLAZAR_POR_UN_SECRETO_ALEATORIO
```

Para generar el secreto en la terminal, ejecuta `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` y pega el resultado. Si la contraseña contiene caracteres especiales en la URL, codifícalos como porcentaje. Si tu base está en la nube, utiliza tu cadena de conexión original y su configuración SSL. La nueva configuración verifica los certificados de nube por defecto; una CA privada puede requerir NODE_EXTRA_CA_CERTS. No uses `DB_SSL=insecure` salvo en una prueba controlada. Si expones el frontend en otro dominio, configura `CORS_ORIGINS` con el origen exacto, sin barra final.

```powershell
npm run dev
```

Abre http://localhost:3000/api/health en el navegador. Debe responder `{"ok":true}`. Si no arranca, revisa el error mostrado en la terminal (contraseña, nombre de BD, PostgreSQL detenido, secreto o puerto ocupado).

## 4. Frontend (segunda terminal)

Abre la carpeta `plataforma-eventos-universitarios-frontend` corregida.

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

La variable `VITE_API_URL` debe ser `http://localhost:3000/api` para el backend local. Abre http://localhost:5173. Se exige iniciar sesión antes de consultar eventos, tal como requiere el contrato original de la API. Para despliegue, recuerda configurar el fallback de rutas SPA del hosting.

## 5. Usuarios de prueba del seed original

- Organizador: `organizador@correo.com` / `123456`
- Estudiante: `ana@correo.com` / `123456`

El registro público ahora solo permite estudiantes. Para autorizar otro organizador, registra su cuenta y, con acceso administrativo a la base, ejecuta:

```sql
UPDATE usuarios SET rol = 'organizador'
WHERE correo = 'correo-autorizado@ejemplo.com';
```

Cierra sesión e inicia nuevamente para obtener el nuevo rol en el JWT. El contrato API se actualizó para reflejar esta decisión de seguridad. No hay un panel de administrador nuevo: se conservan los dos roles del proyecto. Los JWT emitidos antes de un cambio de rol pueden permanecer válidos hasta su expiración (dos horas); rota JWT_SECRET si es necesaria revocación inmediata.

## 6. Demostración rápida

1. Ingresa como organizador. Crea un evento con fecha futura, descripción, lugar y cupo 2. Recarga la página: debe mantenerse. Edita el lugar y vuelve a recargar.
2. Abre una ventana privada y entra como estudiante. Busca el mismo evento y entra al detalle. Inscríbete: el cupo debe bajar de 2 a 1. Al recargar, debe indicar que ya estás inscrito.
3. En el panel del organizador, abre Inscritos y marca asistencia. Recarga y comprueba que se mantiene.
4. Como estudiante, abre Mis inscripciones, verifica la asistencia y cancela con confirmación. El cupo debe recuperarse. (La regla original permite cancelar una inscripción con asistencia registrada.)
5. Como organizador, elimina el evento temporal con confirmación. Comprueba que ya no se lista. La base elimina también las inscripciones asociadas.
6. Prueba el último cupo con dos estudiantes distintos y dos ventanas privadas separadas (o perfiles distintos de navegador). Solo uno debe conseguirlo. Comprueba que un estudiante no puede crear eventos, y que un organizador no puede gestionar eventos de otro.

## 7. Pruebas

En frontend: `npm test`, `npm run build`, `npm run lint`.
En backend: `npm test` (pruebas unitarias y de seguridad originales más pruebas añadidas).
Con el backend iniciado y una BD exclusiva de pruebas que tenga los usuarios del seed, ejecuta desde una segunda terminal del backend:

```powershell
npm run test:integracion
```

Este script verifica endpoints reales y crea/elimina su propio evento temporal. No lo ejecutes contra una BD productiva. Puede configurarse con las variables `API_URL`, `TEST_ORG_EMAIL`, `TEST_ORG_PASSWORD`, `TEST_EST_EMAIL` y `TEST_EST_PASSWORD`. La prueba de concurrencia de dos estudiantes y la interfaz visual se deben comprobar aparte.

## 8. Estado de las historias del backlog

| Historia | Estado de esta revisión |
|---|---|
| HU1 Registro/login | Conservado, registro público limitado a estudiante; requiere prueba real |
| HU2 Acceso por rol | Rutas de catálogo protegidas; autorización del backend conservada |
| HU3 Catálogo | API real, requiere sesión |
| HU4 Inscribirse | Servicio real y transacciones originales conservadas |
| HU5 Cancelar | Servicio real original conservado; bloqueo de acciones simultáneas en UI |
| HU6 CRUD | Creación/edición/listado/eliminación conectados a la API; botón de eliminar añadido |
| HU7 Inscritos | Una sola página activa, API real |
| HU8 Asistencia | Servicio real original; bloqueo de acciones simultáneas en UI |
| HU9 Mis inscripciones | Servicio real original conservado |
| HU10 Validaciones | Fechas, límites y mensajes revisados; requiere prueba completa |

## 9. Verificación realizada durante la corrección

- 7/7 pruebas nuevas de frontend: contrato HTTP con fetch simulado, filtrado por propietario, CRUD, error 403 y validaciones. No prueban la UI ni PostgreSQL.
- 14/14 pruebas de backend sin dependencias: 8 originales de errores y 6 nuevas de validación. No prueban Express, JWT ni PostgreSQL.
- Análisis sintáctico de archivos JavaScript y JSX; comprobación de rutas de imports locales del frontend.
- No se pudieron instalar dependencias (EAI_AGAIN), compilar el frontend ni ejecutar las pruebas completas del backend o el script de integración. No se dispone de un PostgreSQL de prueba aquí. Estas verificaciones siguen pendientes en tu equipo.

## 10. Explicación para defender el proyecto

El frontend React representa la interfaz. `api.js` centraliza fetch y adjunta el JWT; `eventosService.js` conecta CRUD y catálogo a la misma API. El backend Express recibe peticiones en las rutas, ejecuta middlewares para verificar el token, el rol y el dueño, y los controladores delegan las consultas SQL al modelo. PostgreSQL es la fuente de verdad. El modelo original utiliza una transacción y `SELECT ... FOR UPDATE` para bloquear el evento cuando se modifica su cupo o se registra/cancela una inscripción. Así las operaciones concurrentes no exceden la capacidad. La contraseña se guarda con un hash bcrypt, no con cifrado reversible. JWT identifica al usuario y caduca después de dos horas. CORS limita el acceso desde navegadores a los orígenes configurados; no sustituye la autenticación.
