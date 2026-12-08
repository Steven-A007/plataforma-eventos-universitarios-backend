require('dotenv').config();
const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { probarConexion } = require('./config/db');
const { rutaNoEncontrada, manejarErrores } = require('./middlewares/errores');

const app = express();
const origenes = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173').split(',').map((v) => v.trim());
app.disable('x-powered-by');
app.use(cors({ origin: origenes }));
app.use(express.json());

app.use('/api', routes);

// Siempre al final, después de las rutas: primero el 404 y luego el manejador central de errores.
app.use(rutaNoEncontrada);
app.use(manejarErrores);

const PORT = process.env.PORT || 3000;

async function iniciar() {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'cambia_esto') {
      throw new Error('Configura JWT_SECRET en .env');
    }
    await probarConexion();
    console.log('Conexión a la base de datos correcta');
    const servidor = app.listen(PORT, () => console.log(`API corriendo en el puerto ${PORT}`));
    servidor.on('error', (err) => {
      console.error('No se pudo iniciar la API:', err.message);
      process.exit(1);
    });
  } catch (err) {
    console.error('No se pudo iniciar la API:', err.message);
    process.exit(1);
  }
}

iniciar();