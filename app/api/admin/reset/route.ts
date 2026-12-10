import fs from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth';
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
    if (!envToken || token !== envToken) throw new ApiError(403, 'FORBIDDEN', 'Token de reset inválido');
  } else {
    await requireAdmin(req);
  }
  const sql = fs.readFileSync(path.join(process.cwd(), 'db', 'seed.sql'), 'utf8');
  const client = await pool().connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  return json({ status: 'ok', message: 'Base de datos restaurada a los datos semilla. Todas las sesiones fueron cerradas.' });
});
