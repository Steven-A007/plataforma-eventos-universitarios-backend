const { Router } = require('express');
const authController = require('../controllers/authController');

const router = Router();

// Rutas públicas: no llevan verificarToken porque aquí es donde se obtiene el token.
router.post('/register', authController.registrar);
router.post('/login', authController.iniciarSesion);

const verificarToken = require('../middlewares/auth');
router.get('/perfil', verificarToken, authController.perfil);
router.put('/perfil', verificarToken, authController.editarPerfil);
router.patch('/contrasena', verificarToken, authController.cambiarClave);
module.exports = router;
