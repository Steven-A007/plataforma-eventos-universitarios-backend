const { Router } = require('express');
const verificarToken = require('../middlewares/auth');
const permitirRoles = require('../middlewares/roles');
const eventosController = require('../controllers/eventosController');

const router = Router();

// Todas las rutas de eventos exigen un token válido.
router.use(verificarToken);

// Cualquier usuario autenticado (estudiante u organizador)
router.get('/', eventosController.listar);
router.get('/:id', eventosController.obtener);

// Solo organizadores. En editar y eliminar, el controlador además comprueba
// que el organizador sea el dueño del evento (los permisos por dueño se
// refuerzan y prueban en CL13).
router.post('/', permitirRoles('organizador'), eventosController.crear);
router.put('/:id', permitirRoles('organizador'), eventosController.actualizar);
router.delete('/:id', permitirRoles('organizador'), eventosController.eliminar);

module.exports = router;