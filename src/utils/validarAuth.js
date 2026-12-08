const MAX_NOMBRE = 100;
const MAX_CORREO = 150;
const MAX_CARRERA = 100;
const MIN_CONTRASENA = 6;
const MAX_BYTES_CONTRASENA = 72; // bcrypt solo usa los primeros 72 bytes
const ROLES_VALIDOS = ['estudiante', 'organizador'];
const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function esTextoNoVacio(valor) {
  return typeof valor === 'string' && valor.trim().length > 0;
}

// Valida el cuerpo de POST /auth/register.
// Devuelve { error } con el PRIMER problema encontrado, o { datos } ya limpios.
// El correo se guarda en minúsculas para que "Ana@x.com" y "ana@x.com" sean el mismo usuario.
function validarRegistro(cuerpo) {
  const { nombre, correo, contrasena, rol, carrera } = cuerpo || {};

  if (!esTextoNoVacio(nombre) || !esTextoNoVacio(correo) || typeof contrasena !== 'string' || contrasena === '') {
    return { error: 'Los campos nombre, correo y contrasena son obligatorios' };
  }

  if (nombre.trim().length > MAX_NOMBRE) {
    return { error: `El nombre no puede superar los ${MAX_NOMBRE} caracteres` };
  }

  const correoLimpio = correo.trim().toLowerCase();
  if (correoLimpio.length > MAX_CORREO || !FORMATO_CORREO.test(correoLimpio)) {
    return { error: 'El correo no tiene un formato válido' };
  }

  if (contrasena.length < MIN_CONTRASENA) {
    return { error: `La contraseña debe tener al menos ${MIN_CONTRASENA} caracteres` };
  }

  if (Buffer.byteLength(contrasena, 'utf8') > MAX_BYTES_CONTRASENA) {
    return { error: `La contraseña no puede superar los ${MAX_BYTES_CONTRASENA} caracteres` };
  }

  // El rol es opcional: si no viene, es estudiante.
  const rolFinal = rol === undefined || rol === null ? 'estudiante' : rol;
  if (!ROLES_VALIDOS.includes(rolFinal)) {
    return { error: 'El rol debe ser estudiante u organizador' };
  }

  if (rolFinal === 'organizador') {
    return { error: 'Las cuentas de organizador requieren autorización administrativa' };
  }

  // La carrera es opcional: vacía o ausente se guarda como NULL.
  let carreraFinal = null;
  if (carrera !== undefined && carrera !== null && carrera !== '') {
    if (typeof carrera !== 'string') {
      return { error: 'La carrera debe ser un texto' };
    }
    carreraFinal = carrera.trim() || null;
    if (carreraFinal && carreraFinal.length > MAX_CARRERA) {
      return { error: `La carrera no puede superar los ${MAX_CARRERA} caracteres` };
    }
  }

  return {
    datos: {
      nombre: nombre.trim(),
      correo: correoLimpio,
      contrasena,
      rol: rolFinal,
      carrera: carreraFinal,
    },
  };
}

// Valida el cuerpo de POST /auth/login.
function validarLogin(cuerpo) {
  const { correo, contrasena } = cuerpo || {};

  if (!esTextoNoVacio(correo) || typeof contrasena !== 'string' || contrasena === '') {
    return { error: 'El correo y la contraseña son obligatorios' };
  }

  return { datos: { correo: correo.trim().toLowerCase(), contrasena } };
}

module.exports = { validarRegistro, validarLogin };
