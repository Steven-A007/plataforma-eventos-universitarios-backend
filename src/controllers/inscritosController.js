const inscritoModel = require('../models/inscritoModel');

const ERROR_INSCRIPCION_NO_ENCONTRADA = 'Inscripción no encontrada';
const ERROR_ASISTIO_INVALIDO = 'El campo asistio debe ser true o false';
const ERROR_INTERNO = 'Error interno del servidor';

// GET /api/eventos/:id/inscritos  (organizador dueño)
// Antes de llegar aquí, permitirRoles y permitirDueno ya comprobaron el rol (403),
// que el evento existe (404) y que el usuario es su dueño (403). El evento queda en req.evento.
async function listarInscritos(req, res) {
  try {
    const inscritos = await inscritoModel.listarInscritosPorEvento(req.evento.id);

    return res.json({
      cupo: req.evento.cupo,
      total_inscritos: inscritos.length,
      inscritos,
    });
  } catch (err) {
    console.error('Inscritos: error al listar:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

// PATCH /api/inscripciones/:id/asistencia  (organizador dueño del evento de la inscripción)
// Antes de llegar aquí, permitirRoles y permitirDuenoDeInscripcion ya comprobaron
// el rol (403), que la inscripción existe (404) y que el usuario es el dueño (403).
// Aquí solo queda: 400 (asistio no es booleano).
async function marcarAsistencia(req, res) {
  try {
    const asistio = req.body ? req.body.asistio : undefined;
    if (typeof asistio !== 'boolean') {
      return res.status(400).json({ error: ERROR_ASISTIO_INVALIDO });
    }

    const inscripcion = await inscritoModel.actualizarAsistencia(req.inscripcion.id, asistio);
    if (!inscripcion) {
      return res.status(404).json({ error: ERROR_INSCRIPCION_NO_ENCONTRADA });
    }

    return res.json({ inscripcion });
  } catch (err) {
    console.error('Inscritos: error al marcar asistencia:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

module.exports = { listarInscritos, marcarAsistencia };