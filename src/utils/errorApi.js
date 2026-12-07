// Error controlado de la API: lleva el código HTTP y el mensaje que verá el usuario.
// Se usa con throw (o next(err)) y el manejador central lo convierte en { error: "..." }.
// Ejemplo: throw new ErrorApi(404, 'Evento no encontrado');
class ErrorApi extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.status = status;
  }
}

module.exports = ErrorApi;