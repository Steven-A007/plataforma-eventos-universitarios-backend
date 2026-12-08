const { pool } = require('../config/db');

// Lista los inscritos de un evento con los datos del estudiante.
// OJO: el "id" de cada inscrito es el id de la INSCRIPCIÓN (no el del usuario),
// porque es el que se usa en PATCH /api/inscripciones/:id/asistencia.
async function listarInscritosPorEvento(idEvento) {
  const { rows } = await pool.query(
    `SELECT i.id,
            u.nombre,
            u.correo,
            u.carrera,
            i.asistio
     FROM inscripciones i
     JOIN usuarios u ON u.id = i.id_usuario
     WHERE i.id_evento = $1 AND NOT i.cancelada
     ORDER BY i.id ASC`,
    [idEvento]
  );
  return rows;
}

// Devuelve una inscripción junto con el organizador del evento al que pertenece
// (sirve para comprobar quién es el dueño). null si la inscripción no existe.
async function obtenerInscripcionConDueno(idInscripcion) {
  const { rows } = await pool.query(
    `SELECT i.id,
            i.id_evento,
            i.asistio,
            e.id_organizador
     FROM inscripciones i
     JOIN eventos e ON e.id = i.id_evento
     WHERE i.id = $1 AND NOT i.cancelada`,
    [idInscripcion]
  );
  return rows[0] || null;
}

// Marca (true) o desmarca (false) la asistencia de una inscripción.
// Devuelve la inscripción actualizada, o null si ya no existe (por ejemplo, el
// estudiante canceló justo en ese momento).
async function actualizarAsistencia(idInscripcion, asistio) {
  const { rows } = await pool.query(
    `UPDATE inscripciones
     SET asistio = $1
     WHERE id = $2 AND NOT cancelada
     RETURNING id, id_evento, asistio`,
    [asistio, idInscripcion]
  );
  return rows[0] || null;
}

module.exports = {
  listarInscritosPorEvento,
  obtenerInscripcionConDueno,
  actualizarAsistencia,
};