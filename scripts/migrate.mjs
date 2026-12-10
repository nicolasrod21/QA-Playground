// Aplica en orden los archivos db/migrations/*.sql que aún no se hayan aplicado.
import fs from 'node:fs';
import path from 'node:path';
import { getClient } from './db.mjs';

const dir = path.join(process.cwd(), 'db', 'migrations');
const client = getClient();
await client.connect();
try {
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const { rows } = await client.query('SELECT version FROM schema_migrations');
  const applied = new Set(rows.map((r) => r.version));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    console.log(`→ Aplicando ${file}`);
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
      await client.query('COMMIT');
      count++;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    }
  }
  console.log(count ? `✔ ${count} migración(es) aplicada(s).` : '✔ Base de datos al día.');
} finally {
  await client.end();
}
