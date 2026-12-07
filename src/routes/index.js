const { Router } = require('express');
const { pool } = require('../config/db');

const router = Router();

// GET /api/health  (público): confirma que el backend responde y que la base está conectada.
router.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.json({ ok: true });
  } catch (err) {
    console.error('Health: fallo la conexión a la base de datos:', err.message);
    return res.status(500).json({ error: 'No se pudo conectar con la base de datos' });
  }
});

// Aquí se registran las rutas de cada módulo. Cada tarea agrega su línea:
router.use('/auth', require('./auth'));
router.use('/eventos', require('./eventos'));
// Inscripciones del estudiante: /eventos/:id/inscribirse, /eventos/:id/inscripcion y /mis-inscripciones.
router.use(require('./inscripciones'));
// Inscritos de un evento y asistencia: /eventos/:id/inscritos y /inscripciones/:id/asistencia.
router.use(require('./inscritos'));

module.exports = router;
