const { Router } = require('express');
const verificarToken = require('../middlewares/auth');
const permitirRoles = require('../middlewares/roles');
const permitirDueno = require('../middlewares/dueno');
const eventosController = require('../controllers/eventosController');

const router = Router();

// Todas las rutas de eventos exigen un token válido.


// Cualquier usuario autenticado (estudiante u organizador)
router.get('/', verificarToken, eventosController.listar);
router.get('/:id', verificarToken, eventosController.obtener);

// Solo organizadores. En editar y eliminar, además, el organizador debe ser el
// dueño del evento (permitirDueno). Cualquier otro caso responde 403.
router.post('/', verificarToken, permitirRoles('organizador'), eventosController.crear);
router.put('/:id', verificarToken, permitirRoles('organizador'), permitirDueno, eventosController.actualizar);
router.delete('/:id', verificarToken, permitirRoles('organizador'), permitirDueno, eventosController.eliminar);

module.exports = router;