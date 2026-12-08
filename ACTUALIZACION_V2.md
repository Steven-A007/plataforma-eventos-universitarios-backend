# Actualización 2 — Plataforma de eventos universitarios

## Antes de copiar
- Base: ZIP corregidos anteriores, no una copia de la última rama main de GitHub. Si hay cambios posteriores de tu equipo, compara y fusiona cada archivo; no sobrescribas su trabajo.
- Crea una rama desde main actualizado y limpio en cada repositorio. Conserva `.git`, `.env`, `node_modules` y tus datos. No se incluye ningún secreto.
- Copia únicamente los archivos indicados en la lista al final de esta guía. Los ZIP también contienen el resto del proyecto para uso independiente. No hay archivos adicionales que eliminar con respecto a la primera versión corregida. Si aún tienes Demo.jsx, mocks o eventService.js antiguos, revisa las eliminaciones del PR anterior antes de borrarlos.

## Base de datos existente (obligatorio)
1. Detén el backend. Abre pgAdmin, selecciona la base que figura en DATABASE_URL (por ejemplo eventos_prueba) y realiza una copia de seguridad.
2. Abre Query Tool en esa base y ejecuta el contenido de `database/migrations/002_mejoras.sql` del backend. El script usa ALTER TABLE y no borra registros. No ejecutes schema.sql o seed.sql sobre una base con datos.
3. Comprueba: `SELECT hora,categoria,imagen_url FROM eventos LIMIT 5;` y `SELECT cancelada FROM inscripciones LIMIT 5;`.
4. Los estudiantes antiguos sin carrera pueden corregirla en Mi perfil; no se inventan datos. La columna sigue admitiendo NULL para esos registros y para organizadores. Los nuevos registros públicos exigen carrera.
5. En una base NUEVA, ejecuta schema.sql y seed.sql en ese orden; el schema ya incluye las nuevas columnas.

## Ejecutar
- Backend: `npm ci`, `npm test`, `npm run dev`. En otra terminal, con una base de prueba y usuarios seed, `npm run test:integracion`.
- Frontend: `npm ci`, `npm test`, `npm run build`, `npm run lint`, `npm run dev`.
- Usa Node 24 como en tu computadora. No hay nuevas dependencias.

## Cambios y decisiones
- El catálogo sigue requiriendo autenticación; sin sesión redirige a login con un mensaje amigable. No se abren rutas de API públicas.
- Registro solicita carrera (texto libre, sin inventar la lista oficial) y confirmación de contraseña. Validación en servidor, no solo formulario.
- Perfil permite nombre/carrera y cambio de contraseña con contraseña actual. No permite cambiar rol ni correo. El JWT anterior expira normalmente (2 h); no hay revocación inmediata.
- Eventos tienen hora opcional, categoría, imagen por URL HTTPS opcional, filtros y buscador. Las imágenes externas se cargan en el navegador, no se suben a servidor. Estado finalizado por fecha, no por hora.
- Organizador: estadísticas y gráfico calculados con datos reales de sus eventos; exportación CSV de inscritos; botón eliminar rojo.
- Mis inscripciones: estado de cancelación, asistencia o pendiente; cancelar libera cupo y conserva la fila. Reinscribirse reactiva la fila anterior. No se conservan todas las transiciones ni las cancelaciones anteriores a esta migración. Al borrar un evento sus inscripciones se borran por cascada. No se permite inscribir/cancelar eventos anteriores a hoy.
- No se implementan funciones opcionales grandes (recuperación de contraseña por correo, notificaciones, certificados, QR, nuevo rol administrador, verificación de correo ni modo oscuro).

## Pruebas manuales indispensables
- Cerrar sesión: entrar a /eventos debe redirigir a login. Iniciar sesión con ambos roles.
- Registrar con carrera y verificar en PostgreSQL; probar sin carrera (400) y confirmación distinta (formulario bloqueado).
- Editar perfil y cambiar contraseña (probar contraseña incorrecta y después login con nueva clave). Utiliza un usuario temporal, no las cuentas seed si vas a ejecutar integración.
- Crear y editar evento con hora/categoría/imagen, recargar y buscar por título/categoría/fecha.
- Inscribirse, comprobar cupo, cancelar, comprobar que queda estado cancelada y recupera cupo, reinscribirse sin duplicar.
- Organizador: lista de inscritos, asistencia, exportación CSV, estadísticas, eliminación. Comprueba permisos con token estudiante y de otro organizador.
- Comprueba en celular y escritorio.

## Limitaciones de verificación
Se ejecutaron pruebas aisladas de servicios/validaciones y análisis sintáctico. No se pudo instalar el árbol npm completo (caché incompleta) ni ejecutar PostgreSQL o el navegador en este entorno. La compilación, pruebas HTTP completas y migración real quedan pendientes en tu PC. No hacer merge sin probar.

## Archivos de ESTE repositorio

### Reemplazar
- `README.md`
- `database/schema.sql`
- `docs/acuerdos-api.md`
- `scripts/prueba-integracion.js`
- `src/controllers/authController.js`
- `src/controllers/inscripcionesController.js`
- `src/models/eventoModel.js`
- `src/models/inscripcionModel.js`
- `src/models/inscritoModel.js`
- `src/models/usuarioModel.js`
- `src/routes/auth.js`
- `src/utils/validarAuth.js`
- `src/utils/validarEvento.js`
- `tests/inscripciones.test.js`
- `tests/seguridad.test.js`
- `tests/validaciones-entrega.test.js`

### Incorporar
- `database/migrations/002_mejoras.sql`
- `ACTUALIZACION_V2.md`

### Eliminar
Ninguno.
