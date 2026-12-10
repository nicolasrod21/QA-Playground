import { createSession, sessionCookie } from '@/lib/auth';
import { bugOn } from '@/lib/bugs';
import { query } from '@/lib/db';
import { ApiError, handler, json, readJson, validationError } from '@/lib/http';

export const POST = handler(async (req: Request) => {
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
