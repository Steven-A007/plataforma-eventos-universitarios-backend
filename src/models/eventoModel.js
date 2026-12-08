const { pool } = require('../config/db');

// Columnas de un evento tal como las devuelve la API (ver docs/acuerdos-api.md).
// - fecha sale como texto YYYY-MM-DD (evita que pg la convierta a Date con zona horaria).
// - cupos_disponibles = cupo - inscritos, nunca negativo.
const COLUMNAS_EVENTO = `
  e.id,
  e.titulo,
  e.descripcion,
  to_char(e.fecha, 'YYYY-MM-DD') AS fecha,
  e.lugar,
  substring(e.hora::text, 1, 5) AS hora,
  e.categoria, e.imagen_url,
  e.cupo,
  GREATEST(e.cupo - COUNT(i.id), 0)::int AS cupos_disponibles,
  e.id_organizador
`;

const CONSULTA_EVENTOS = `
  SELECT ${COLUMNAS_EVENTO}
  FROM eventos e
  LEFT JOIN inscripciones i ON i.id_evento = e.id AND NOT i.cancelada
`;

// Lista todos los eventos, del más cercano al más lejano.
async function listarEventos() {
  const { rows } = await pool.query(
    `${CONSULTA_EVENTOS}
     GROUP BY e.id
     ORDER BY e.fecha ASC, e.id ASC`
  );
  return rows;
}

// Devuelve un evento por id, o null si no existe.
async function obtenerEventoPorId(id) {
  const { rows } = await pool.query(
    `${CONSULTA_EVENTOS}
     WHERE e.id = $1
     GROUP BY e.id`,
    [id]
  );
  return rows[0] || null;
}

// Crea un evento. El dueño (idOrganizador) sale del token, no del cuerpo.
// Un evento nuevo no tiene inscritos: cupos_disponibles = cupo.
async function crearEvento({ titulo, descripcion, fecha, lugar, cupo, hora = null, categoria = "General", imagen_url = null }, idOrganizador) {
  const { rows } = await pool.query(
    `INSERT INTO eventos (titulo, descripcion, fecha, lugar, cupo, id_organizador, hora, categoria, imagen_url)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id,
               titulo,
               descripcion,
               to_char(fecha, 'YYYY-MM-DD') AS fecha,
               lugar,
               substring(hora::text, 1, 5) AS hora, categoria, imagen_url,
               cupo,
               cupo AS cupos_disponibles,
               id_organizador`,
    [titulo, descripcion, fecha, lugar, cupo, idOrganizador, hora, categoria, imagen_url]
  );
  return rows[0];
}

// Reemplaza los datos de un evento.
// Usa una transacción con el evento bloqueado (FOR UPDATE) para que nadie se
// inscriba entre la revisión del cupo y el UPDATE.
// Devuelve:
//   null                       -> el evento ya no existe
//   { cupoInsuficiente: true } -> el nuevo cupo es menor a los inscritos
//   { evento }                 -> evento actualizado
async function actualizarEvento(id, { titulo, descripcion, fecha, lugar, cupo, hora, categoria, imagen_url }) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');

    const bloqueo = await cliente.query(
      'SELECT id FROM eventos WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (bloqueo.rowCount === 0) {
      await cliente.query('ROLLBACK');
      return null;
    }

    const conteo = await cliente.query(
      'SELECT COUNT(*)::int AS total FROM inscripciones WHERE id_evento = $1 AND NOT cancelada',
      [id]
    );
    const inscritos = conteo.rows[0].total;

    if (cupo < inscritos) {
      await cliente.query('ROLLBACK');
      return { cupoInsuficiente: true };
    }

    const { rows } = await cliente.query(
      `UPDATE eventos
       SET titulo = $1, descripcion = $2, fecha = $3, lugar = $4, cupo = $5,
           hora = CASE WHEN $7 THEN $8::time ELSE hora END,
           categoria = COALESCE($9, categoria),
           imagen_url = CASE WHEN $10 THEN $11::varchar ELSE imagen_url END
       WHERE id = $6
       RETURNING id,
                 titulo,
                 descripcion,
                 to_char(fecha, 'YYYY-MM-DD') AS fecha,
                 lugar,
               substring(hora::text, 1, 5) AS hora, categoria, imagen_url,
                 cupo,
                 id_organizador`,
      [titulo, descripcion, fecha, lugar, cupo, id, hora !== undefined, hora ?? null, categoria ?? null, imagen_url !== undefined, imagen_url ?? null]
    );

    await cliente.query('COMMIT');

    const evento = rows[0];
    evento.cupos_disponibles = evento.cupo - inscritos;
    return { evento };
  } catch (err) {
    await cliente.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    cliente.release();
  }
}

// Elimina un evento. Sus inscripciones se borran solas (ON DELETE CASCADE).
// Devuelve true si se borró, false si ya no existía.
async function eliminarEvento(id) {
  const resultado = await pool.query('DELETE FROM eventos WHERE id = $1', [id]);
  return resultado.rowCount > 0;
}

module.exports = {
  listarEventos,
  obtenerEventoPorId,
  crearEvento,
  actualizarEvento,
  eliminarEvento,
};