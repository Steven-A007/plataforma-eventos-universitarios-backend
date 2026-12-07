const { Router } = require('express');
const verificarToken = require('../middlewares/auth');
const permitirRoles = require('../middlewares/roles');
const inscripcionesController = require('../controllers/inscripcionesController');

const router = Router();

// Este router se monta en la raíz de /api porque sus rutas cuelgan de varios prefijos
// (/eventos/... y /mis-inscripciones). Por eso verificarToken va en cada ruta y no con
// router.use: así una ruta que no existe sigue dando 404 y no un 401.
// Orden de revisión: 401 (token) -> 403 (rol) -> 404 -> 409.

// Solo estudiantes: un organizador recibe 403.
router.post(
  '/eventos/:id/inscribirse',
  verificarToken,
  permitirRoles('estudiante'),
  inscripcionesController.inscribirse
);
router.delete(
  '/eventos/:id/inscripcion',
  verificarToken,
  permitirRoles('estudiante'),
  inscripcionesController.cancelar
);
router.get(
  '/mis-inscripciones',
  verificarToken,
  permitirRoles('estudiante'),
  inscripcionesController.misInscripciones
);

module.exports = router;
