import { safeEqual } from './auth';
import { query } from './db';
import { ApiError } from './http';

/** IP del cliente. En Vercel x-real-ip / x-forwarded-for los pone la plataforma. */
export function clientIp(req: Request) {
  return (
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

/** Las suites de CI pueden saltarse el límite enviando X-Reset-Token = RESET_TOKEN. */
export function rateLimitBypassed(req: Request) {
  const envToken = process.env.RESET_TOKEN;
  const token = req.headers.get('x-reset-token');
  return !!envToken && token !== null && safeEqual(token, envToken);
}

const WINDOW_SQL = `to_timestamp(floor(extract(epoch FROM now()) / $2::int) * $2::int)`;

function tooMany(windowSeconds: number, secondsLeft: number) {
  return new ApiError(429, 'TOO_MANY_REQUESTS', 'Demasiados intentos. Espera un momento y vuelve a intentarlo.', {
    retryAfter: Math.max(1, Math.ceil(secondsLeft || windowSeconds)),
  });
}

/** Lanza 429 si la clave ya alcanzó el límite en la ventana actual (no suma un intento). */
export async function assertUnderLimit(key: string, limit: number, windowSeconds: number) {
  const [row] = await query<{ hits: number; left: number }>(
    `SELECT hits, extract(epoch FROM (${WINDOW_SQL} + make_interval(secs => $2::int)) - now())::float AS left
       FROM rate_limits WHERE key = $1 AND window_start = ${WINDOW_SQL}`,
    [key, windowSeconds],
  );
  if (row && row.hits >= limit) throw tooMany(windowSeconds, row.left);
}

/** Suma un intento a la clave. Con limit, lanza 429 si se supera. */
export async function hit(key: string, windowSeconds: number, limit?: number) {
  const [row] = await query<{ hits: number; left: number }>(
    `INSERT INTO rate_limits (key, window_start, hits) VALUES ($1, ${WINDOW_SQL}, 1)
     ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + 1
     RETURNING hits, extract(epoch FROM (window_start + make_interval(secs => $2::int)) - now())::float AS left`,
    [key, windowSeconds],
  );
  if (Math.random() < 0.05) await query(`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`);
  if (limit !== undefined && row.hits > limit) throw tooMany(windowSeconds, row.left);
}
