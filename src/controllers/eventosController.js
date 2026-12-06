const eventoModel = require('../models/eventoModel');
const { validarEvento, parsearId } = require('../utils/validarEvento');

const ERROR_NO_ENCONTRADO = 'Evento no encontrado';
const ERROR_NO_DUENO = 'Solo el organizador que creó el evento puede modificarlo';
const ERROR_CUPO_MENOR = 'El cupo no puede ser menor a la cantidad de inscritos';
const ERROR_INTERNO = 'Error interno del servidor';

// GET /api/eventos
async function listar(req, res) {
  try {
    const eventos = await eventoModel.listarEventos();
    return res.json({ eventos });
  } catch (err) {
    console.error('Eventos: error al listar:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

// GET /api/eventos/:id
async function obtener(req, res) {
  try {
    const id = parsearId(req.params.id);
    if (id === null) {
      return res.status(404).json({ error: ERROR_NO_ENCONTRADO });
    }

    const evento = await eventoModel.obtenerEventoPorId(id);
    if (!evento) {
      return res.status(404).json({ error: ERROR_NO_ENCONTRADO });
    }

    return res.json({ evento });
  } catch (err) {
    console.error('Eventos: error al obtener:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

// POST /api/eventos  (organizador)
// El dueño es el usuario del token; si el cuerpo trae id_organizador se ignora.
async function crear(req, res) {
  try {
    const { error, datos } = validarEvento(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const evento = await eventoModel.crearEvento(datos, req.usuario.id);
    return res.status(201).json({ evento });
  } catch (err) {
    console.error('Eventos: error al crear:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

// PUT /api/eventos/:id  (organizador dueño)
// Orden de revisión: 404 (no existe) -> 403 (no es el dueño) -> 400 (datos) -> 400 (cupo).
async function actualizar(req, res) {
  try {
    const id = parsearId(req.params.id);
    if (id === null) {
      return res.status(404).json({ error: ERROR_NO_ENCONTRADO });
    }

    const existente = await eventoModel.obtenerEventoPorId(id);
    if (!existente) {
      return res.status(404).json({ error: ERROR_NO_ENCONTRADO });
    }

    if (existente.id_organizador !== req.usuario.id) {
      return res.status(403).json({ error: ERROR_NO_DUENO });
    }

    // Si la fecha no cambia, se permite editar un evento que ya pasó (ej. corregir el lugar).
    const mismaFecha = req.body && req.body.fecha === existente.fecha;
    const { error, datos } = validarEvento(req.body, { permitirFechaPasada: mismaFecha });
    if (error) {
      return res.status(400).json({ error });
    }

    const resultado = await eventoModel.actualizarEvento(id, datos);
    if (resultado === null) {
      return res.status(404).json({ error: ERROR_NO_ENCONTRADO });
    }
    if (resultado.cupoInsuficiente) {
      return res.status(400).json({ error: ERROR_CUPO_MENOR });
    }

    return res.json({ evento: resultado.evento });
  } catch (err) {
    console.error('Eventos: error al actualizar:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

// DELETE /api/eventos/:id  (organizador dueño)
async function eliminar(req, res) {
  try {
    const id = parsearId(req.params.id);
    if (id === null) {
      return res.status(404).json({ error: ERROR_NO_ENCONTRADO });
    }

    const existente = await eventoModel.obtenerEventoPorId(id);
    if (!existente) {
      return res.status(404).json({ error: ERROR_NO_ENCONTRADO });
    }

    if (existente.id_organizador !== req.usuario.id) {
      return res.status(403).json({ error: ERROR_NO_DUENO });
    }

    await eventoModel.eliminarEvento(id);
    return res.json({ mensaje: 'Evento eliminado' });
  } catch (err) {
    console.error('Eventos: error al eliminar:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

module.exports = { listar, obtener, crear, actualizar, eliminar };