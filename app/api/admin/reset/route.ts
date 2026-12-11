import fs from 'node:fs';
import path from 'node:path';
import { requireAdmin, safeEqual } from '@/lib/auth';
import { pool } from '@/lib/db';
import { ApiError, handler, json } from '@/lib/http';

/**
 * Restaura la base de datos a los datos semilla.
 * Autorización: usuario admin, o header X-Reset-Token igual a la variable RESET_TOKEN.
 */
export const POST = handler(async (req: Request) => {
  const token = req.headers.get('x-reset-token');
  const envToken = process.env.RESET_TOKEN;
  if (token !== null) {
    if (!envToken || !safeEqual(token, envToken)) throw new ApiError(403, 'FORBIDDEN', 'Token de reset inválido');
  } else {
    await requireAdmin(req);
  }
  const sql = fs.readFileSync(path.join(process.cwd(), 'db', 'seed.sql'), 'utf8');
  const client = await pool().connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    // El seed deja al admin con una contraseña aleatoria; la real viene de ADMIN_PASSWORD.
    if (process.env.ADMIN_PASSWORD)
      await client.query(`UPDATE users SET password_hash = crypt($1, gen_salt('bf', 10)) WHERE email = 'admin@qa.test'`, [
        process.env.ADMIN_PASSWORD,
      ]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  return json({ status: 'ok', message: 'Base de datos restaurada a los datos semilla. Todas las sesiones fueron cerradas.' });
});
