// Carga db/seed.sql.  --if-empty: sólo si no hay usuarios.  --reset / sin flag: borra y recarga.
// Siempre aplica ADMIN_PASSWORD a admin@qa.test, así cada deploy sincroniza la contraseña del admin.
import fs from 'node:fs';
import path from 'node:path';
import { getClient } from './db.mjs';

const ifEmpty = process.argv.includes('--if-empty');
const client = getClient();
await client.connect();

async function applyAdminPassword() {
  const pwd = process.env.ADMIN_PASSWORD;
  if (!pwd) {
    console.warn('⚠ ADMIN_PASSWORD no está configurada: la cuenta admin@qa.test queda sin contraseña utilizable.');
    return;
  }
  if (pwd.length < 12) console.warn('⚠ ADMIN_PASSWORD tiene menos de 12 caracteres; usa una más larga.');
  await client.query(`UPDATE users SET password_hash = crypt($1, gen_salt('bf', 10)) WHERE email = 'admin@qa.test'`, [pwd]);
  console.log('✔ Contraseña del admin aplicada desde ADMIN_PASSWORD.');
}

try {
  if (ifEmpty) {
    const { rows } = await client.query('SELECT count(*)::int AS n FROM users');
    if (rows[0].n > 0) {
      console.log('✔ La base ya tiene datos; no se vuelve a sembrar.');
      await applyAdminPassword();
      process.exit(0);
    }
  }
  const sql = fs.readFileSync(path.join(process.cwd(), 'db', 'seed.sql'), 'utf8');
  await client.query('BEGIN');
  await client.query(sql);
  await client.query('COMMIT');
  console.log('✔ Datos semilla cargados.');
  await applyAdminPassword();
} catch (err) {
  await client.query('ROLLBACK').catch(() => {});
  throw err;
} finally {
  await client.end();
}
