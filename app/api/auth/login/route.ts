import { createSession, sessionCookie } from '@/lib/auth';
import { bugOn } from '@/lib/bugs';
import { query } from '@/lib/db';
import { clientIp, assertUnderLimit, hit, rateLimitBypassed } from '@/lib/rate-limit';
import { ApiError, handler, json, readJson, validationError } from '@/lib/http';

// Hash bcrypt de relleno: si el email no existe igual se calcula un bcrypt, para que el tiempo
// de respuesta no revele qué emails están registrados.
const DUMMY_HASH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8DPLKXt1FYlwYpQW2G3cAwjKoh2WZu';

// Máx. 20 logins fallidos por IP cada 5 minutos.
const FAIL_LIMIT = 20;
const FAIL_WINDOW = 300;

export const POST = handler(async (req: Request) => {
  const limitKey = rateLimitBypassed(req) ? null : `login-fail:${clientIp(req)}`;
  if (limitKey) await assertUnderLimit(limitKey, FAIL_LIMIT, FAIL_WINDOW);
  const { email, password } = (await readJson(req)) as Record<string, unknown>;
  const errors: Record<string, string> = {};
  if (typeof email !== 'string' || !email.trim()) errors.email = 'El email es obligatorio';
  if (typeof password !== 'string' || !password) errors.password = 'La contraseña es obligatoria';
  if (Object.keys(errors).length) throw validationError(errors);

  const rows = await query<{ id: number; email: string; full_name: string; role: string; is_locked: boolean; ok: boolean }>(
    `SELECT id, email, full_name, role, is_locked, (password_hash = crypt($2, password_hash)) AS ok
       FROM users WHERE email = $1`,
    [(email as string).trim().toLowerCase(), password],
  );
  const user = rows[0];
  const leak = bugOn(req, 'login-user-enumeration');
  if (!user || !user.ok) {
    if (!user) await query('SELECT crypt($1, $2)', [password, DUMMY_HASH]);
    if (limitKey) await hit(limitKey, FAIL_WINDOW);
  }
  if (!user) throw new ApiError(401, 'INVALID_CREDENTIALS', leak ? 'El usuario no existe' : 'Email o contraseña incorrectos');
  if (!user.ok) throw new ApiError(401, 'INVALID_CREDENTIALS', leak ? 'Contraseña incorrecta' : 'Email o contraseña incorrectos');
  if (user.is_locked) throw new ApiError(423, 'ACCOUNT_LOCKED', 'La cuenta está bloqueada');

  const token = await createSession(user.id);
  return json(
    { token, user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role } },
    200,
    { 'Set-Cookie': sessionCookie(token) },
  );
});
