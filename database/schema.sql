-- =====================================================================
-- schema.sql  |  Plataforma de eventos universitarios  |  PostgreSQL
-- CL2: tablas usuarios, eventos e inscripciones.
-- Se puede ejecutar sobre una base vacía y también volver a ejecutar
-- (borra y recrea las tablas; ¡elimina los datos existentes!).
-- =====================================================================

DROP TABLE IF EXISTS inscripciones CASCADE;
DROP TABLE IF EXISTS eventos       CASCADE;
DROP TABLE IF EXISTS usuarios      CASCADE;

-- ---------------------------------------------------------------------
-- usuarios
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
  id          SERIAL       PRIMARY KEY,
  nombre      VARCHAR(100) NOT NULL,
  correo      VARCHAR(150) NOT NULL UNIQUE,
  contrasena  VARCHAR(255) NOT NULL,              -- hash bcrypt, nunca texto plano
  rol         VARCHAR(20)  NOT NULL DEFAULT 'estudiante'
              CHECK (rol IN ('estudiante', 'organizador')),
  carrera     VARCHAR(100)                        -- opcional (puede ser NULL)
);

-- ---------------------------------------------------------------------
-- eventos
-- ---------------------------------------------------------------------
CREATE TABLE eventos (
  id              SERIAL       PRIMARY KEY,
  titulo          VARCHAR(150) NOT NULL,
  descripcion     TEXT         NOT NULL,
  fecha           DATE         NOT NULL,
  lugar           VARCHAR(150) NOT NULL,
  cupo            INTEGER      NOT NULL CHECK (cupo > 0),
  id_organizador  INTEGER      NOT NULL
                  REFERENCES usuarios (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- inscripciones
-- Cancelar una inscripción = borrar su fila.
-- cupos_disponibles = eventos.cupo - COUNT(inscripciones del evento)
-- ---------------------------------------------------------------------
CREATE TABLE inscripciones (
  id          SERIAL   PRIMARY KEY,
  id_usuario  INTEGER  NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  id_evento   INTEGER  NOT NULL REFERENCES eventos  (id) ON DELETE CASCADE,
  asistio     BOOLEAN  NOT NULL DEFAULT FALSE,
  CONSTRAINT uq_inscripcion_usuario_evento UNIQUE (id_usuario, id_evento)
);

-- Índices para las consultas más frecuentes
CREATE INDEX idx_eventos_fecha            ON eventos (fecha);
CREATE INDEX idx_eventos_organizador      ON eventos (id_organizador);
CREATE INDEX idx_inscripciones_evento     ON inscripciones (id_evento);
