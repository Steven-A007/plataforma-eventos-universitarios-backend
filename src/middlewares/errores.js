const ErrorApi = require('../utils/errorApi');

// Códigos de error de PostgreSQL que son culpa de los datos enviados, no del servidor.
// Mapa: código de pg -> [código HTTP, mensaje]. Ver https://www.postgresql.org/docs/current/errcodes-appendix.html
const ERRORES_PG = {
  '23505': [409, 'Ya existe un registro con esos datos'], // unique_violation
  '23503': [400, 'Los datos hacen referencia a un registro que no existe'], // foreign_key_violation
  '23502': [400, 'Falta un dato obligatorio'], // not_null_violation
  '23514': [400, 'Algún dato no cumple las reglas permitidas'], // check_violation
  '22001': [400, 'Algún texto es demasiado largo'], // string_data_right_truncation
  '22003': [400, 'Algún número está fuera del rango permitido'], // numeric_value_out_of_range
  '22007': [400, 'Alguna fecha no tiene un formato válido'], // invalid_datetime_format
  '22008': [400, 'Alguna fecha no tiene un formato válido'], // datetime_field_overflow
  '22P02': [400, 'Algún dato tiene un formato inválido'], // invalid_text_representation
};

// Ruta que no existe: se registra después de todas las rutas.
function rutaNoEncontrada(req, res) {
  return res.status(404).json({ error: 'Ruta no encontrada' });
}

// Manejador central de errores (Express lo reconoce por tener 4 parámetros).
// TODA respuesta de error sale con el formato { error: "mensaje" } y el código correcto.
function manejarErrores(err, req, res, next) {
  // Si ya se empezó a responder, no se puede cambiar la respuesta: Express cierra la conexión.
  if (res.headersSent) {
    return next(err);
  }

  // Error lanzado a propósito desde un controlador o middleware.
  if (err instanceof ErrorApi) {
    return res.status(err.status).json({ error: err.message });
  }

  // Errores de express.json() cuando el cuerpo viene mal.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(400).json({ error: 'El cuerpo de la petición es demasiado grande' });
  }

  // Errores de la base de datos causados por datos inválidos.
  if (err.code && ERRORES_PG[err.code]) {
    const [status, mensaje] = ERRORES_PG[err.code];
    return res.status(status).json({ error: mensaje });
  }

  // Cualquier otro error es un fallo nuestro: se registra y se responde sin detalles internos.
  console.error(err);
  return res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = { rutaNoEncontrada, manejarErrores };