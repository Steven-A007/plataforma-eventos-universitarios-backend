const { pool } = require('../config/db');

// Código de error de PostgreSQL cuando se rompe una restricción UNIQUE.
const ERROR_UNICO_PG = '23505';

// Columnas que la API puede devolver. La contraseña (hash) nunca se incluye aquí.
const COLUMNAS_PUBLICAS = 'id, nombre, correo, rol, carrera';

// Crea un usuario. contrasenaHash ya viene hasheada con bcrypt.
// Devuelve:
//   { correoRepetido: true } -> ya existe un usuario con ese correo
//   { usuario }              -> usuario creado (sin contraseña)
// Se confía en la restricción UNIQUE de la base y no en "buscar y luego insertar":
// así dos registros simultáneos con el mismo correo no pueden colarse ambos.
async function crearUsuario({ nombre, correo, contrasenaHash, rol, carrera }) {
  try {
    const { rows } = await pool.query(
      `INSERT INTO usuarios (nombre, correo, contrasena, rol, carrera)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${COLUMNAS_PUBLICAS}`,
      [nombre, correo, contrasenaHash, rol, carrera]
    );
    return { usuario: rows[0] };
  } catch (err) {
    if (err.code === ERROR_UNICO_PG) {
      return { correoRepetido: true };
    }
    throw err;
  }
}

// Busca un usuario por correo (sin distinguir mayúsculas), o null si no existe.
// Incluye el hash de la contraseña: solo se usa para el login y no se devuelve al cliente.
async function buscarPorCorreo(correo) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS_PUBLICAS}, contrasena
     FROM usuarios
     WHERE LOWER(correo) = $1`,
    [correo]
  );
  return rows[0] || null;
}

async function buscarPorId(id) {
  const { rows } = await pool.query(`SELECT ${COLUMNAS_PUBLICAS}, contrasena FROM usuarios WHERE id=$1`, [id]);
  return rows[0] || null;
}
async function actualizarPerfil(id, nombre, carrera) {
  const { rows } = await pool.query(`UPDATE usuarios SET nombre=$2, carrera=$3 WHERE id=$1 RETURNING ${COLUMNAS_PUBLICAS}`, [id,nombre,carrera]);
  return rows[0] || null;
}
async function cambiarContrasena(id, anteriorHash, nuevoHash) {
  const r = await pool.query('UPDATE usuarios SET contrasena=$3 WHERE id=$1 AND contrasena=$2', [id,anteriorHash,nuevoHash]);
  return r.rowCount === 1;
}
module.exports = { crearUsuario, buscarPorCorreo, buscarPorId, actualizarPerfil, cambiarContrasena };
