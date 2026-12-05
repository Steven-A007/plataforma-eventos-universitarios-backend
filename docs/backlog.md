# Backlog - Plataforma de eventos universitarios

## Visión
Las carreras y centros de estudiantes publican charlas, talleres y torneos, y los estudiantes se inscriben en línea hasta completar los cupos, en lugar de usar formularios sueltos.

## Roles
- **Estudiante:** ve eventos, se inscribe y cancela su inscripción.
- **Organizador:** crea y gestiona eventos, ve inscritos y marca asistencia.

## Criterio de priorización
- **Alta:** necesaria para el alcance obligatorio (login JWT, 2 roles, CRUD de eventos y regla de negocio de cupos).
- **Media:** historias mínimas del enunciado que completan el flujo del usuario.
- **Baja:** mejoras que se hacen si hay tiempo.

## Regla de negocio
Cupos limitados: no se puede inscribir a nadie cuando el evento se llena, y un usuario no puede inscribirse dos veces al mismo evento. Si alguien cancela, el cupo se libera.

## Resumen

| ID | Historia | Rol | Prioridad |
|----|----------|-----|-----------|
| HU1 | Registro e inicio de sesión | Ambos | Alta |
| HU2 | Acceso según rol | Ambos | Alta |
| HU3 | Ver eventos disponibles | Estudiante | Alta |
| HU4 | Inscribirme a un evento | Estudiante | Alta |
| HU5 | Cancelar mi inscripción | Estudiante | Alta |
| HU6 | Gestionar eventos (CRUD) | Organizador | Alta |
| HU7 | Ver lista de inscritos | Organizador | Media |
| HU8 | Marcar asistencia | Organizador | Media |
| HU9 | Ver mis inscripciones | Estudiante | Media |
| HU10 | Validaciones y mensajes de error | Ambos | Media |

---

## HU1: Registro e inicio de sesión
**Como** usuario, **quiero** registrarme e iniciar sesión, **para** acceder a la plataforma de forma segura.
**Prioridad:** Alta
**Criterios de aceptación:**
- El registro pide nombre, correo y contraseña.
- No permite correos repetidos.
- La contraseña se guarda cifrada.
- Al iniciar sesión con datos correctos, el sistema entrega un token JWT.
- Con datos incorrectos, muestra un mensaje de error claro.

## HU2: Acceso según rol
**Como** sistema, **quiero** distinguir entre Estudiante y Organizador, **para** que cada uno acceda solo a lo que le corresponde.
**Prioridad:** Alta
**Criterios de aceptación:**
- Las rutas protegidas exigen un token válido.
- Un estudiante no puede crear, editar ni eliminar eventos (el backend responde 403).
- Un token alterado o vencido es rechazado (401).
- El frontend muestra opciones distintas según el rol.

## HU3: Ver eventos disponibles
**Como** estudiante, **quiero** ver los eventos publicados, **para** elegir a cuáles inscribirme.
**Prioridad:** Alta
**Criterios de aceptación:**
- La lista muestra título, fecha, lugar y cupos disponibles.
- Se puede abrir el detalle de un evento con su descripción.
- Los eventos llenos se muestran como "Cupo completo".

## HU4: Inscribirme a un evento
**Como** estudiante, **quiero** inscribirme a un evento, **para** asegurar mi lugar.
**Prioridad:** Alta
**Criterios de aceptación:**
- Si hay cupo, la inscripción se registra y el cupo disponible baja en 1.
- Si el evento está lleno, el sistema rechaza la inscripción con un mensaje claro.
- No se puede inscribir dos veces al mismo evento.
- Si dos estudiantes se inscriben al mismo tiempo en el último cupo, solo uno lo consigue.

## HU5: Cancelar mi inscripción
**Como** estudiante, **quiero** cancelar mi inscripción, **para** liberar mi lugar si no puedo asistir.
**Prioridad:** Alta
**Criterios de aceptación:**
- Solo puedo cancelar mis propias inscripciones.
- Al cancelar, el cupo se libera y otro estudiante puede inscribirse.
- El sistema pide confirmación antes de cancelar.

## HU6: Gestionar eventos (CRUD)
**Como** organizador, **quiero** crear, editar y eliminar eventos, **para** mantener actualizada la oferta.
**Prioridad:** Alta
**Criterios de aceptación:**
- Un evento tiene título, descripción, fecha, lugar y cupo.
- El cupo debe ser un número mayor a 0 y la fecha no puede estar en el pasado.
- Solo puedo editar y eliminar los eventos que yo creé.
- No se puede reducir el cupo por debajo de la cantidad de inscritos.

## HU7: Ver lista de inscritos
**Como** organizador, **quiero** ver quiénes se inscribieron a mi evento, **para** controlar la participación.
**Prioridad:** Media
**Criterios de aceptación:**
- La lista muestra nombre y correo de cada inscrito.
- Solo el organizador del evento puede verla.
- Muestra el total de inscritos frente al cupo.

## HU8: Marcar asistencia
**Como** organizador, **quiero** marcar quién asistió, **para** registrar la asistencia real.
**Prioridad:** Media
**Criterios de aceptación:**
- Puedo marcar o desmarcar la asistencia de cada inscrito.
- El estado de asistencia se guarda y se ve al volver a abrir la lista.
- Solo el organizador del evento puede hacerlo.

## HU9: Ver mis inscripciones
**Como** estudiante, **quiero** ver los eventos a los que me inscribí, **para** recordar a cuáles asistiré.
**Prioridad:** Media
**Criterios de aceptación:**
- Muestra solo mis inscripciones, con título, fecha y lugar.
- Desde esa vista puedo cancelar una inscripción.

## HU10: Validaciones y mensajes de error
**Como** usuario, **quiero** recibir mensajes claros cuando algo falla, **para** saber cómo corregirlo.
**Prioridad:** Media
**Criterios de aceptación:**
- El backend valida todos los datos de entrada, no solo el frontend.
- Los errores devuelven el código HTTP correcto (400, 401, 403, 404, 409).
- La interfaz muestra los errores del backend de forma entendible.