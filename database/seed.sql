-- =====================================================================
-- seed.sql  |  Datos de prueba  |  PostgreSQL
-- Ejecutar DESPUÉS de schema.sql.
--
-- Usuarios de prueba (contraseña de todos: 123456)
--   estudiante  : ana@correo.com
--   organizador : organizador@correo.com
--
-- La contraseña se guarda como hash bcrypt (10 rondas) generado con
-- pgcrypto, compatible con bcryptjs.compare() del backend.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO usuarios (nombre, correo, contrasena, rol, carrera) VALUES
  ('Ana Mamani',        'ana@correo.com',         crypt('123456', gen_salt('bf', 10)), 'estudiante',  'Sistemas'),
  ('Organizador Demo',  'organizador@correo.com', crypt('123456', gen_salt('bf', 10)), 'organizador', 'Administración');

INSERT INTO eventos (titulo, descripcion, fecha, lugar, cupo, id_organizador) VALUES
  ('Feria de Ciencias',
   'Exposición de proyectos de todas las carreras.',
   '2026-12-15', 'Auditorio Central', 30,
   (SELECT id FROM usuarios WHERE correo = 'organizador@correo.com')),

  ('Taller de Programación',
   'Introducción a React para principiantes.',
   '2026-12-18', 'Laboratorio 3', 25,
   (SELECT id FROM usuarios WHERE correo = 'organizador@correo.com')),

  ('Torneo Deportivo',
   'Campeonato interfacultades de fútbol y básquet.',
   '2026-12-20', 'Coliseo Universitario', 40,
   (SELECT id FROM usuarios WHERE correo = 'organizador@correo.com')),

  -- Cupo de 1 para probar fácilmente el caso "evento lleno" (409)
  ('Charla de Emprendimiento',
   'Experiencias de egresados que fundaron su propia empresa.',
   '2026-12-22', 'Aula Magna', 1,
   (SELECT id FROM usuarios WHERE correo = 'organizador@correo.com'));

-- Una inscripción de ejemplo: Ana ya está inscrita en la Feria de Ciencias
INSERT INTO inscripciones (id_usuario, id_evento)
VALUES (
  (SELECT id FROM usuarios WHERE correo = 'ana@correo.com'),
  (SELECT id FROM eventos  WHERE titulo = 'Feria de Ciencias')
);
