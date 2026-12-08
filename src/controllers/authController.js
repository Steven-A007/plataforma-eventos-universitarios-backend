const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const usuarioModel = require('../models/usuarioModel');
const { validarRegistro, validarLogin } = require('../utils/validarAuth');

const RONDAS_BCRYPT = 10;
const DURACION_TOKEN = '2h';

const ERROR_CORREO_REPETIDO = 'Ya existe un usuario con ese correo';
const ERROR_CREDENCIALES = 'Correo o contraseña incorrectos';
const ERROR_CONFIG = 'Error de configuración del servidor';
const ERROR_INTERNO = 'Error interno del servidor';

// Hash de relleno: si el correo no existe, igual se compara contra este hash para que
// la respuesta tarde lo mismo y no se pueda adivinar qué correos están registrados.
const HASH_RELLENO = bcrypt.hashSync('relleno-para-igualar-tiempos', RONDAS_BCRYPT);

// El token lleva solo { id, rol } (ver docs/acuerdos-api.md) y vence a las 2 horas.
function firmarToken(usuario) {
  return jwt.sign({ id: usuario.id, rol: usuario.rol }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: DURACION_TOKEN,
  });
}

function aUsuarioPublico({ id, nombre, correo, rol, carrera }) {
  return { id, nombre, correo, rol, carrera };
}

// POST /api/auth/register  (público)
// Orden de revisión: 400 (datos) -> 409 (correo repetido).
async function registrar(req, res) {
  try {
    // Se revisa antes de crear nada: si no hay secreto, el usuario quedaría creado sin poder recibir token.
    if (!process.env.JWT_SECRET) {
      console.error('Falta JWT_SECRET en el archivo .env');
      return res.status(500).json({ error: ERROR_CONFIG });
    }

    const { error, datos } = validarRegistro(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const contrasenaHash = await bcrypt.hash(datos.contrasena, RONDAS_BCRYPT);

    const resultado = await usuarioModel.crearUsuario({
      nombre: datos.nombre,
      correo: datos.correo,
      contrasenaHash,
      rol: datos.rol,
      carrera: datos.carrera,
    });

    if (resultado.correoRepetido) {
      return res.status(409).json({ error: ERROR_CORREO_REPETIDO });
    }

    const { usuario } = resultado;
    return res.status(201).json({ token: firmarToken(usuario), usuario: aUsuarioPublico(usuario) });
  } catch (err) {
    console.error('Auth: error al registrar:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

// POST /api/auth/login  (público)
// Correo inexistente y contraseña incorrecta dan el mismo 401 con el mismo mensaje.
async function iniciarSesion(req, res) {
  try {
    if (!process.env.JWT_SECRET) {
      console.error('Falta JWT_SECRET en el archivo .env');
      return res.status(500).json({ error: ERROR_CONFIG });
    }

    const { error, datos } = validarLogin(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const usuario = await usuarioModel.buscarPorCorreo(datos.correo);
    const contrasenaCorrecta = await bcrypt.compare(
      datos.contrasena,
      usuario ? usuario.contrasena : HASH_RELLENO
    );

    if (!usuario || !contrasenaCorrecta) {
      return res.status(401).json({ error: ERROR_CREDENCIALES });
    }

    return res.json({ token: firmarToken(usuario), usuario: aUsuarioPublico(usuario) });
  } catch (err) {
    console.error('Auth: error al iniciar sesión:', err.message);
    return res.status(500).json({ error: ERROR_INTERNO });
  }
}

async function perfil(req,res) {
  try {
    const usuario = await usuarioModel.buscarPorId(req.usuario.id);
    if (!usuario) return res.status(404).json({error:'Usuario no encontrado'});
    return res.json({usuario:aUsuarioPublico(usuario)});
  } catch (err) { console.error(err.message); return res.status(500).json({error:ERROR_INTERNO}); }
}
async function editarPerfil(req,res) {
  try {
    const { nombre, carrera } = req.body || {};
    if (typeof nombre !== 'string' || !nombre.trim() || nombre.trim().length > 100 || typeof carrera !== 'string' || carrera.trim().length > 100 || (req.usuario.rol === 'estudiante' && !carrera.trim())) return res.status(400).json({error:'Nombre y carrera inválidos'});
    const usuario = await usuarioModel.actualizarPerfil(req.usuario.id,nombre.trim(),carrera.trim() || null);
    if (!usuario) return res.status(404).json({error:'Usuario no encontrado'});
    return res.json({usuario:aUsuarioPublico(usuario)});
  } catch (err) { console.error(err.message); return res.status(500).json({error:ERROR_INTERNO}); }
}
async function cambiarClave(req,res) {
  try {
    const { actual, nueva } = req.body || {};
    if (typeof actual !== 'string' || !actual || Buffer.byteLength(actual)>72 || typeof nueva !== 'string' || nueva.length < 6 || Buffer.byteLength(nueva)>72) return res.status(400).json({error:'Contraseña inválida (6 a 72 bytes para la nueva)'});
    const usuario = await usuarioModel.buscarPorId(req.usuario.id);
    if (!usuario || !await bcrypt.compare(actual,usuario.contrasena)) return res.status(403).json({error:'Contraseña actual incorrecta'});
    const ok = await usuarioModel.cambiarContrasena(usuario.id,usuario.contrasena,await bcrypt.hash(nueva,RONDAS_BCRYPT));
    if (!ok) return res.status(409).json({error:'La contraseña cambió; vuelve a intentarlo'});
    return res.json({mensaje:'Contraseña actualizada'});
  } catch (err) { console.error(err.message); return res.status(500).json({error:ERROR_INTERNO}); }
}
module.exports = { registrar, iniciarSesion, perfil, editarPerfil, cambiarClave };
