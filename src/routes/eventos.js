const { Router } = require('express');
const verificarToken = require('../middlewares/auth');
const permitirRoles = require('../middlewares/roles');
const permitirDueno = require('../middlewares/dueno');
const eventosController = require('../controllers/eventosController');

const router = Router();

// Todas las rutas de eventos exigen un token válido.
router.use(verificarToken);

// Cualquier usuario autenticado (estudiante u organizador)
router.get('/', eventosController.listar);
router.get('/:id', eventosController.obtener);

// Solo organizadores. En editar y eliminar, además, el organizador debe ser el
// dueño del evento (permitirDueno). Cualquier otro caso responde 403.
router.post('/', permitirRoles('organizador'), eventosController.crear);
router.put('/:id', permitirRoles('organizador'), permitirDueno, eventosController.actualizar);
router.delete('/:id', permitirRoles('organizador'), permitirDueno, eventosController.eliminar);

module.exports = router;