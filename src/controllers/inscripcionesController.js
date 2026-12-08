const inscripcionModel = require('../models/inscripcionModel');
const { parsearId } = require('../utils/validarEvento');

const ERROR_EVENTO_NO_ENCONTRADO = 'Evento no encontrado';
const ERROR_SIN_CUPOS = 'El evento ya no tiene cupos disponibles';
const ERROR_YA_INSCRITO = 'Ya estás inscrito en este evento';
const ERROR_NO_INSCRITO = 'No estás inscrito en este evento';
const ERROR_INTERNO = 'Error interno del servidor';

// En estas tres rutas el estudiante es SIEMPRE el usuario del token (req.usuario.id):
// nunca se acepta un id de usuario desde el cuerpo o la URL.
// El rol (solo estudiantes) ya lo comprobó permitirRoles('estudiante') en la ruta -> 403.

// POST /api/eventos/:id/inscribirse  (estudiante)
// Orden de revisión: 404 (no existe) -> 409 (ya inscrito) -> 409 (sin cupos).
async function inscribirse(req, res) {
  try {
    const idEvento = parsearId(req.params.id);
    if (idEvento === null) {
      return res.status(404).json({ error: ERROR_EVENTO_NO_ENCONTRADO });
    }

    const resultado = await inscripcionModel.inscribir(idEvento, req.usuario.id);

    if (resultado.eventoNoExiste) {
      return res.status(404).json({ error: ERROR_EVENTO_NO_ENCONTRADO });
    }
    if (resultado.eventoFinalizado) return res.status(409).json({ error: 'El evento ya finalizó' });
    if (resultado.yaInscrito) {
      return res.status(409).json({ error: ERROR_YA_INSCRITO });
    }
    if (resultado.cupoAgotado) {
      return res.status(409).json({ error: ERROR_SIN_CUPOS });
    }

    return res.status(201).json({
      inscripcion: resultado.inscripcion,
      cupos_disponibles: resultado.cuposDisponibles,
    });
  } catch (err) {
    console.error('Inscripciones: error al inscribirse:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

// DELETE /api/eventos/:id/inscripcion  (estudiante)
async function cancelar(req, res) {
  try {
    const idEvento = parsearId(req.params.id);
    if (idEvento === null) {
      return res.status(404).json({ error: ERROR_EVENTO_NO_ENCONTRADO });
    }

    const resultado = await inscripcionModel.cancelar(idEvento, req.usuario.id);

    if (resultado.eventoNoExiste) {
      return res.status(404).json({ error: ERROR_EVENTO_NO_ENCONTRADO });
    }
    if (resultado.eventoFinalizado) return res.status(409).json({ error: 'El evento ya finalizó' });
    if (resultado.noInscrito) {
      return res.status(404).json({ error: ERROR_NO_INSCRITO });
    }

    return res.json({
      mensaje: 'Inscripción cancelada',
      cupos_disponibles: resultado.cuposDisponibles,
    });
  } catch (err) {
    console.error('Inscripciones: error al cancelar:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

// GET /api/mis-inscripciones  (estudiante): solo las inscripciones del usuario del token.
async function misInscripciones(req, res) {
  try {
    const inscripciones = await inscripcionModel.listarPorUsuario(req.usuario.id);
    return res.json({ inscripciones });
  } catch (err) {
    console.error('Inscripciones: error al listar mis inscripciones:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

module.exports = { inscribirse, cancelar, misInscripciones };
