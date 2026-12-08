-- Ejecutar UNA VEZ en la base actual, sin ejecutar schema.sql ni seed.sql.
BEGIN;
ALTER TABLE eventos ADD COLUMN IF NOT EXISTS hora TIME;
ALTER TABLE eventos ADD COLUMN IF NOT EXISTS categoria VARCHAR(30) NOT NULL DEFAULT 'General';
ALTER TABLE eventos ADD COLUMN IF NOT EXISTS imagen_url VARCHAR(1000);
ALTER TABLE inscripciones ADD COLUMN IF NOT EXISTS cancelada BOOLEAN NOT NULL DEFAULT FALSE;
COMMIT;
