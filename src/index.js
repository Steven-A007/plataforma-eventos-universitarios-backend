require('dotenv').config();
const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { probarConexion } = require('./config/db');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api', routes);

// Ruta que no existe
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejo de errores (mismo formato { error } que el resto de la API)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Error interno del servidor' });
});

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
