const { Router } = require('express');
const verificarToken = require('../middlewares/auth');
const permitirRoles = require('../middlewares/roles');
const permitirDueno = require('../middlewares/dueno');
const permitirDuenoDeInscripcion = require('../middlewares/duenoInscripcion');
const inscritosController = require('../controllers/inscritosController');

const router = Router();

// Este router se monta en la raíz de /api porque sus rutas cuelgan de dos prefijos
// (/eventos/... y /inscripciones/...). Por eso verificarToken va en cada ruta y no con
// router.use: así una ruta que no existe sigue dando 404 y no un 401.
// Orden de revisión: 401 (token) -> 403 (rol) -> 404 -> 403 (dueño) -> 400 (datos).

// Lista de inscritos de un evento: solo el organizador dueño del evento.
router.get(
  '/eventos/:id/inscritos',
  verificarToken,
  permitirRoles('organizador'),
  permitirDueno,
  inscritosController.listarInscritos
);

// Marcar o desmarcar asistencia: solo el organizador dueño del evento de esa inscripción.
router.patch(
  '/inscripciones/:id/asistencia',
  verificarToken,
  permitirRoles('organizador'),
  permitirDuenoDeInscripcion,
  inscritosController.marcarAsistencia
);

module.exports = router;