const eventoModel = require('../models/eventoModel');
const { parsearId } = require('../utils/validarEvento');

const ERROR_NO_ENCONTRADO = 'Evento no encontrado';
const ERROR_NO_DUENO = 'Solo el organizador que creó el evento puede modificarlo';
const ERROR_INTERNO = 'Error interno del servidor';

// Exige que el usuario del token sea el organizador que creó el evento de la URL (:id).
// Se usa DESPUÉS de verificarToken y permitirRoles('organizador'), así el orden de
// revisión coincide con docs/acuerdos-api.md: 401 -> 403 (rol) -> 404 -> 403 (dueño).
// El dueño se compara con el id que viene del TOKEN (req.usuario), nunca con algo que mande el cliente.
// Si todo está bien, deja el evento en req.evento para que el controlador no lo vuelva a consultar.
async function permitirDueno(req, res, next) {
  try {
    if (!req.usuario) {
      return res.status(401).json({ error: 'Debes iniciar sesión' });
    }

    const id = parsearId(req.params.id);
    if (id === null) {
      return res.status(404).json({ error: ERROR_NO_ENCONTRADO });
    }

    const evento = await eventoModel.obtenerEventoPorId(id);
    if (!evento) {
      return res.status(404).json({ error: ERROR_NO_ENCONTRADO });
    }

    if (evento.id_organizador !== req.usuario.id) {
      return res.status(403).json({ error: ERROR_NO_DUENO });
    }

    req.evento = evento;
    return next();
  } catch (err) {
    console.error('Permisos: error al comprobar el dueño del evento:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

module.exports = permitirDueno;
