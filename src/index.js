require('dotenv').config();
const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { probarConexion } = require('./config/db');
const { rutaNoEncontrada, manejarErrores } = require('./middlewares/errores');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api', routes);

// Siempre al final, después de las rutas: primero el 404 y luego el manejador central de errores.
app.use(rutaNoEncontrada);
app.use(manejarErrores);

const PORT = process.env.PORT || 3000;

app.listen(PORT, async () => {
  console.log(`API corriendo en el puerto ${PORT}`);
  try {
    await probarConexion();
    console.log('Conexión a la base de datos correcta');
  } catch (err) {
    console.error('No se pudo conectar a la base de datos:', err.message);
  }
});