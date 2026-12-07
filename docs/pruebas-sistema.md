# Pruebas del sistema completo con los dos roles

- **Fecha:** 2026-12-07
- **Responsable:** Product Owner
- **Entorno:** backend local en `http://localhost:3000`, PostgreSQL 16 en Docker, base `eventos` cargada con `database/schema.sql` y `database/seed.sql`.
- **Alcance:** flujo completo de estudiante y organizador contra la API, regla de negocio de cupos y permisos por rol y por dueño.
- **Método:** peticiones HTTP reales con los usuarios del seed y usuarios/eventos temporales, eliminados al terminar. La base quedó nuevamente con los 2 usuarios y los 4 eventos del seed.

## Resultado general

**37 de 37 comprobaciones correctas**, más una prueba adicional de dos inscripciones simultáneas al último cupo. No se encontraron errores bloqueantes.

| Área | Resultado |
|---|---|
| Autenticación y exploración | Correcto |
| Gestión de eventos (crear, editar, eliminar) | Correcto |
| Inscripción, cancelación y cupos | Correcto |
| Lista de inscritos y asistencia | Correcto |
| Permisos por rol y por dueño | Correcto |
| Concurrencia en el último cupo | Correcto: solo una inscripción entró |

## Flujo del estudiante

| # | Acción | Resultado esperado | Resultado obtenido | Estado |
|---|---|---|---|---|
| 1 | Login con `ana@correo.com` | 200 + token | 200, rol `estudiante` | OK |
| 2 | Ver la cartelera | 200 con eventos y cupos | 200, eventos con `cupos_disponibles` | OK |
| 3 | Abrir el detalle de "Feria de Ciencias" | 200 | 200, 29 cupos disponibles | OK |
| 4 | Inscribirse a un evento con cupo 1 | 201 y cupo 0 | 201, `cupos_disponibles: 0` | OK |
| 5 | Inscribirse otra vez al mismo evento | 409 | 409, `Ya estás inscrito en este evento` | OK |
| 6 | Consultar "mis inscripciones" | 200 con el evento | 200, la lista incluye el evento | OK |
| 7 | Cancelar la inscripción | 200 y cupo liberado | 200, `cupos_disponibles: 1` | OK |
| 8 | Cancelar una inscripción ya cancelada | 404 | 404, `No estás inscrito en este evento` | OK |

También se verificó que otro estudiante puede ocupar el cupo liberado después de la cancelación (201).

## Flujo del organizador

| # | Acción | Resultado esperado | Resultado obtenido | Estado |
|---|---|---|---|---|
| 1 | Login con `organizador@correo.com` | 200 + token | 200, rol `organizador` | OK |
| 2 | Crear evento con cupo 0 | 400 | 400, `El cupo debe ser un número entero mayor a 0` | OK |
| 3 | Crear evento con cupo 1 | 201 | 201, cupo y cupos disponibles en 1 | OK |
| 4 | Editar su propio evento | 200 | 200, título y lugar actualizados | OK |
| 5 | Ver los inscritos de su evento | 200 | 200, `total_inscritos: 1`, cupo 1 | OK |
| 6 | Marcar asistencia | 200 | 200, `asistio: true` | OK |
| 7 | Desmarcar asistencia | 200 | 200, `asistio: false` | OK |
| 8 | Marcar asistencia con un valor no booleano | 400 | 400, `El campo asistio debe ser true o false` | OK |
| 9 | Reducir el cupo por debajo de los inscritos | 400 | 400, `El cupo no puede ser menor a la cantidad de inscritos` | OK |
| 10 | Eliminar su evento | 200 | 200, `Evento eliminado` | OK |
| 11 | Consultar el evento eliminado | 404 | 404, `Evento no encontrado` | OK |

## Regla de negocio

| Caso | Comprobación | Resultado |
|---|---|---|
| **Cupo lleno** | Con el evento en cupo 1 y un inscripto, otro estudiante intenta inscribirse | 409, `El evento ya no tiene cupos disponibles` |
| **Doble inscripción** | El mismo estudiante intenta inscribirse dos veces | 409, `Ya estás inscrito en este evento` |
| **Cancelación libera cupo** | El estudiante cancela y otro estudiante se inscribe | 200 con cupo 1, luego 201 con cupo 0 |
| **Cupo mínimo al editar** | Organizador intenta bajar el cupo de 2 a 1 con 2 inscriptos | 400, `El cupo no puede ser menor a la cantidad de inscritos` |
| **Sin sobreventa** | Dos estudiantes piden el último cupo con `Promise.all` (solicitudes simultáneas) | Una respuesta 201 y otra 409; al final 0 cupos y 1 inscripto |

En la prueba de concurrencia, la transacción con `SELECT ... FOR UPDATE` serializó las dos solicitudes y solo una obtuvo el lugar.

## Permisos por rol y por dueño

| Caso | Resultado |
|---|---|
| Estudiante intenta crear un evento | 403, `No tienes permiso para realizar esta acción` |
| Organizador intenta inscribirse | 403, `No tienes permiso para realizar esta acción` |
| Estudiante intenta ver los inscritos | 403, `No tienes permiso para realizar esta acción` |
| Estudiante intenta marcar asistencia | 403, `No tienes permiso para realizar esta acción` |
| Otro organizador intenta editar el evento | 403, `Solo el organizador que creó el evento puede modificarlo` |
| Otro organizador intenta ver los inscritos | 403, mismo mensaje |
| Otro organizador intenta eliminar el evento | 403, mismo mensaje |

## Observaciones

1. **Cancelación: estado vs. borrado.** La especificación indica que al cancelar la inscripción el registro cambia a estado "cancelado". La implementación actual **borra la fila** de `inscripciones`. El cupo se libera correctamente y la regla de negocio se cumple, pero no queda historial de inscripciones canceladas. Si se necesita auditoría o reportes de cancelaciones, habría que agregar un estado y ajustar las consultas de cupos e inscritos.
2. **Mensaje de 403 poco preciso.** El middleware de dueño devuelve `Solo el organizador que creó el evento puede modificarlo` también al intentar **ver los inscritos** o **eliminar** el evento. Funciona, pero el texto no describe esas acciones. Convendría un mensaje genérico como `Solo el organizador que creó el evento puede realizar esta acción` o mensajes por operación.
3. **Orden de validación de inscripción.** Si un estudiante ya inscrito intenta inscribirse a un evento que además está lleno, la API responde primero `Ya estás inscrito en este evento`. Es el orden documentado en `docs/acuerdos-api.md` y resulta útil para el usuario.
4. **Limpieza.** Los usuarios y eventos temporales usados en las pruebas fueron eliminados. La base quedó con los datos del seed.

## Conclusión

El flujo completo de ambos roles y las tres reglas obligatorias (cupo lleno, inscripción única y liberación de cupo) funcionan correctamente. Las observaciones son mejoras de diseño/mensajes, no bloqueos para la entrega.
