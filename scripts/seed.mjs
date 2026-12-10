// Carga db/seed.sql.  --if-empty: sólo si no hay usuarios.  --reset / sin flag: borra y recarga.
import fs from 'node:fs';
import path from 'node:path';
import { getClient } from './db.mjs';

const ifEmpty = process.argv.includes('--if-empty');
const client = getClient();
await client.connect();
try {
  if (ifEmpty) {
    const { rows } = await client.query('SELECT count(*)::int AS n FROM users');
    if (rows[0].n > 0) {
      console.log('✔ La base ya tiene datos; no se vuelve a sembrar.');
      process.exit(0);
    }
  }
  const sql = fs.readFileSync(path.join(process.cwd(), 'db', 'seed.sql'), 'utf8');
  await client.query('BEGIN');
  await client.query(sql);
  await client.query('COMMIT');
  console.log('✔ Datos semilla cargados.');
} catch (err) {
  await client.query('ROLLBACK').catch(() => {});
  throw err;
} finally {
  await client.end();
}
