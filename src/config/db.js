require('dotenv').config();
const { Pool } = require('pg');

const cadenaConexion = process.env.DATABASE_URL;

// En local (localhost) no se usa SSL; en servicios en la nube (Supabase, Neon, Render...) sí.
const esLocal = /@(localhost|127\.0\.0\.1)(:|\/|$)/.test(cadenaConexion || '');

const pool = new Pool({
  connectionString: cadenaConexion,
  ssl: esLocal ? false : { rejectUnauthorized: false },
});

// Evita que el servidor se caiga si una conexión inactiva falla.
pool.on('error', (err) => {
  console.error('Error inesperado en la conexión a la base de datos:', err.message);
});

// Hace una consulta mínima para confirmar que la base responde.
async function probarConexion() {
  if (!cadenaConexion) {
    throw new Error('Falta DATABASE_URL en el archivo .env');
  }
  await pool.query('SELECT 1');
}

module.exports = { pool, probarConexion };
