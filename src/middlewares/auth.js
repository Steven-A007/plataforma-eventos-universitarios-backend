const jwt = require('jsonwebtoken');

function verificarToken(req, res, next) {
  const secreto = process.env.JWT_SECRET;
  if (!secreto) {
    console.error('Falta JWT_SECRET en el archivo .env');
    return res.status(500).json({ error: 'Error de configuración del servidor' });
  }

  const encabezado = req.headers.authorization || '';
  const coincide = encabezado.match(/^Bearer\s+(\S+)$/i);
  if (!coincide) {
    return res.status(401).json({ error: 'Falta el token de autenticación' });
  }

  try {
    const payload = jwt.verify(coincide[1], secreto, { algorithms: ['HS256'] });

    if (!payload.id || !payload.rol) {
      return res.status(401).json({ error: 'Token inválido' });
    }

    req.usuario = { id: payload.id, rol: payload.rol };
    return next();
  } catch (err) {
    const mensaje =
      err.name === 'TokenExpiredError'
        ? 'El token venció, inicia sesión de nuevo'
        : 'Token inválido';
    return res.status(401).json({ error: mensaje });
  }
}

module.exports = verificarToken;