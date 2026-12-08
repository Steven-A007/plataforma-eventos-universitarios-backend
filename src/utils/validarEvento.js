const MAX_TITULO = 150;
const MAX_LUGAR = 150;
const MAX_ENTERO_PG = 2147483647; // límite de INTEGER en PostgreSQL

// Devuelve la fecha de hoy como texto YYYY-MM-DD (hora local del servidor).
function hoyComoTexto() {
  const ahora = new Date();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

// Comprueba que el texto sea YYYY-MM-DD y una fecha real (rechaza 2026-02-30).
function esFechaValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    return false;
  }
  const [anio, mes, dia] = texto.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

function esTextoNoVacio(valor) {
  return typeof valor === 'string' && valor.trim().length > 0;
}

// Valida los cinco campos del evento (crear y editar usan las mismas reglas).
// Devuelve { error } con el PRIMER problema encontrado, o { datos } ya limpios.
// Con { permitirFechaPasada: true } no se rechaza la fecha en el pasado
// (se usa al editar un evento cuando la fecha no cambió).
function validarEvento(cuerpo, { permitirFechaPasada = false } = {}) {
  const { titulo, descripcion, fecha, lugar, cupo, hora, categoria, imagen_url } = cuerpo || {};

  if (
    !esTextoNoVacio(titulo) ||
    !esTextoNoVacio(descripcion) ||
    !esTextoNoVacio(lugar) ||
    fecha === undefined ||
    fecha === null ||
    fecha === '' ||
    cupo === undefined ||
    cupo === null ||
    cupo === ''
  ) {
    return {
      error: 'Todos los campos son obligatorios: titulo, descripcion, fecha, lugar y cupo',
    };
  }

  if (titulo.trim().length > MAX_TITULO) {
    return { error: `El título no puede superar los ${MAX_TITULO} caracteres` };
  }

  if (lugar.trim().length > MAX_LUGAR) {
    return { error: `El lugar no puede superar los ${MAX_LUGAR} caracteres` };
  }

  if (!esFechaValida(fecha)) {
    return { error: 'La fecha debe tener el formato YYYY-MM-DD y ser una fecha real' };
  }

  if (!permitirFechaPasada && fecha < hoyComoTexto()) {
    return { error: 'La fecha del evento no puede estar en el pasado' };
  }

  if (!Number.isInteger(cupo) || cupo <= 0 || cupo > MAX_ENTERO_PG) {
    return { error: 'El cupo debe ser un número entero mayor a 0' };
  }

  const categorias = ['General', 'Académico', 'Tecnología', 'Deportivo', 'Cultural', 'Emprendimiento'];
  if (categoria !== undefined && !categorias.includes(categoria)) return { error: 'Categoría no válida' };
  if (hora != null && hora !== '' && (typeof hora !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora))) return { error: 'Hora inválida (HH:MM)' };
  if (imagen_url != null && imagen_url !== '') {
    try { if (typeof imagen_url !== 'string' || imagen_url.length > 1000 || new URL(imagen_url).protocol !== 'https:') throw Error(); }
    catch { return { error: 'La imagen debe ser una URL HTTPS válida (máximo 1000 caracteres)' }; }
  }
  return {
    datos: {
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      fecha,
      lugar: lugar.trim(),
      cupo,
      ...(hora !== undefined ? { hora: hora || null } : {}),
      ...(categoria !== undefined ? { categoria } : {}),
      ...(imagen_url !== undefined ? { imagen_url: imagen_url || null } : {}),
    },
  };
}

// Valida el :id de la URL. Devuelve el número o null si no es un id posible.
function parsearId(texto) {
  if (!/^\d+$/.test(String(texto))) {
    return null;
  }
  const id = Number(texto);
  return id > 0 && id <= MAX_ENTERO_PG ? id : null;
}

module.exports = { validarEvento, parsearId, esFechaValida, hoyComoTexto };