import pg from 'pg';

export function getClient() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('Falta la variable de entorno DATABASE_URL. Revisa el README (sección "Base de datos").');
    process.exit(1);
  }
  const local = /localhost|127\.0\.0\.1/.test(url);
  return new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } });
}
