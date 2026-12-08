const { pool } = require('../config/db');

// Código de error de PostgreSQL cuando se rompe una restricción UNIQUE.
const ERROR_UNICO_PG = '23505';

// Todas las operaciones que cambian el cupo (inscribir y cancelar) bloquean primero la fila del
// evento con SELECT ... FOR UPDATE dentro de una transacción. Así, si dos estudiantes piden el
// último cupo a la vez, el segundo espera a que el primero termine, recién ahí cuenta los inscritos
// y ve que ya no hay lugar. Sin ese bloqueo, ambos contarían "queda 1" y los dos entrarían.
// actualizarEvento (eventoModel) usa el mismo bloqueo, así que editar el cupo también queda serializado.

// Inscribe al usuario en el evento. Devuelve:
//   { eventoNoExiste: true } -> el evento no existe
//   { yaInscrito: true }     -> el usuario ya estaba inscrito
//   { cupoAgotado: true }    -> no quedan cupos
//   { inscripcion, cuposDisponibles } -> inscripción creada y cupos que quedan
// Si el usuario ya está inscrito se avisa eso primero, aunque además el evento esté lleno.
async function inscribir(idEvento, idUsuario) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');

    const evento = await cliente.query('SELECT cupo, fecha < CURRENT_DATE AS finalizado FROM eventos WHERE id = $1 FOR UPDATE', [idEvento]);
    if (evento.rowCount === 0) {
      await cliente.query('ROLLBACK');
      return { eventoNoExiste: true };
    }
    const { cupo, finalizado } = evento.rows[0];
    if (finalizado) { await cliente.query('ROLLBACK'); return { eventoFinalizado: true }; }

    const existente = await cliente.query(
      'SELECT 1 FROM inscripciones WHERE id_usuario = $1 AND id_evento = $2 AND NOT cancelada',
      [idUsuario, idEvento]
    );
    if (existente.rowCount > 0) {
      await cliente.query('ROLLBACK');
      return { yaInscrito: true };
    }

    const conteo = await cliente.query(
      'SELECT COUNT(*)::int AS total FROM inscripciones WHERE id_evento = $1 AND NOT cancelada',
      [idEvento]
    );
    const inscritos = conteo.rows[0].total;
    if (inscritos >= cupo) {
      await cliente.query('ROLLBACK');
      return { cupoAgotado: true };
    }

    const { rows } = await cliente.query(
      'INSERT INTO inscripciones (id_usuario, id_evento) VALUES ($1, $2) ON CONFLICT (id_usuario, id_evento) DO UPDATE SET cancelada = FALSE, asistio = FALSE RETURNING id, id_evento, asistio',
      [idUsuario, idEvento]
    );

    await cliente.query('COMMIT');
    return { inscripcion: rows[0], cuposDisponibles: cupo - inscritos - 1 };
  } catch (err) {
    await cliente.query('ROLLBACK').catch(() => {});
    // Red de seguridad: la restricción UNIQUE (id_usuario, id_evento) también impide la doble inscripción.
    if (err.code === ERROR_UNICO_PG) {
      return { yaInscrito: true };
    }
    throw err;
  } finally {
    cliente.release();
  }
}

// Cancela la inscripción del usuario en el evento (marca cancelada y libera el cupo). Devuelve:
//   { eventoNoExiste: true } -> el evento no existe
//   { noInscrito: true }     -> el usuario no estaba inscrito
//   { cuposDisponibles }     -> cupos que quedan después de cancelar
// Solo borra filas del propio usuario (id_usuario sale del token): nadie cancela inscripciones ajenas.
async function cancelar(idEvento, idUsuario) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');

    const evento = await cliente.query('SELECT cupo, fecha < CURRENT_DATE AS finalizado FROM eventos WHERE id = $1 FOR UPDATE', [idEvento]);
    if (evento.rowCount === 0) {
      await cliente.query('ROLLBACK');
      return { eventoNoExiste: true };
    }
    const { cupo, finalizado } = evento.rows[0];
    if (finalizado) { await cliente.query('ROLLBACK'); return { eventoFinalizado: true }; }

    const borrada = await cliente.query(
      'UPDATE inscripciones SET cancelada = TRUE, asistio = FALSE WHERE id_usuario = $1 AND id_evento = $2 AND NOT cancelada',
      [idUsuario, idEvento]
    );
    if (borrada.rowCount === 0) {
      await cliente.query('ROLLBACK');
      return { noInscrito: true };
    }

    const conteo = await cliente.query(
      'SELECT COUNT(*)::int AS total FROM inscripciones WHERE id_evento = $1 AND NOT cancelada',
      [idEvento]
    );

    await cliente.query('COMMIT');
    return { cuposDisponibles: Math.max(cupo - conteo.rows[0].total, 0) };
  } catch (err) {
    await cliente.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    cliente.release();
  }
}

// Inscripciones de un usuario con los datos básicos de cada evento, de la fecha más cercana a la más lejana.
async function listarPorUsuario(idUsuario) {
  const { rows } = await pool.query(
    `SELECT i.id,
            i.id_evento,
            i.asistio,
            i.cancelada,
            e.titulo AS evento_titulo,
            to_char(e.fecha, 'YYYY-MM-DD') AS evento_fecha,
            e.lugar AS evento_lugar
     FROM inscripciones i
     JOIN eventos e ON e.id = i.id_evento
     WHERE i.id_usuario = $1
     ORDER BY e.fecha ASC, i.id ASC`,
    [idUsuario]
  );

  return rows.map((fila) => ({
    id: fila.id,
    id_evento: fila.id_evento,
    asistio: fila.asistio,
    cancelada: fila.cancelada,
    evento: {
      id: fila.id_evento,
      titulo: fila.evento_titulo,
      fecha: fila.evento_fecha,
      lugar: fila.evento_lugar,
    },
  }));
}

module.exports = { inscribir, cancelar, listarPorUsuario };
