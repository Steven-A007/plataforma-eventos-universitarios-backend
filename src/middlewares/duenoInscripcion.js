const inscritoModel = require('../models/inscritoModel');
const { parsearId } = require('../utils/validarEvento');

const ERROR_NO_ENCONTRADA = 'Inscripción no encontrada';
const ERROR_NO_DUENO = 'Solo el organizador que creó el evento puede modificarlo';
const ERROR_INTERNO = 'Error interno del servidor';

// Exige que el usuario del token sea el organizador DUEÑO del evento al que pertenece
// la inscripción de la URL (:id es el id de la inscripción, no el del evento).
// Se usa DESPUÉS de verificarToken y permitirRoles('organizador'), así el orden coincide
// con docs/acuerdos-api.md: 401 -> 403 (rol) -> 404 -> 403 (dueño).
// El dueño se compara con el id del TOKEN (req.usuario), nunca con algo que mande el cliente.
// Si todo está bien, deja la inscripción en req.inscripcion.
async function permitirDuenoDeInscripcion(req, res, next) {
  try {
    if (!req.usuario) {
      return res.status(401).json({ error: 'Debes iniciar sesión' });
    }

    const idInscripcion = parsearId(req.params.id);
    if (idInscripcion === null) {
      return res.status(404).json({ error: ERROR_NO_ENCONTRADA });
    }

    const inscripcion = await inscritoModel.obtenerInscripcionConDueno(idInscripcion);
    if (!inscripcion) {
      return res.status(404).json({ error: ERROR_NO_ENCONTRADA });
    }

    if (inscripcion.id_organizador !== req.usuario.id) {
      return res.status(403).json({ error: ERROR_NO_DUENO });
    }

    req.inscripcion = inscripcion;
    return next();
  } catch (err) {
    console.error('Permisos: error al comprobar el dueño de la inscripción:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

module.exports = permitirDuenoDeInscripcion;