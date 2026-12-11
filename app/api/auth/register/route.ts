import { createSession, sessionCookie } from '@/lib/auth';
import { bugOn } from '@/lib/bugs';
import { query } from '@/lib/db';
import { ApiError, handler, json, readJson, validationError } from '@/lib/http';
import { clientIp, hit, rateLimitBypassed } from '@/lib/rate-limit';
import { EMAIL_RE, isNonEmptyString } from '@/lib/validation';

export const POST = handler(async (req: Request) => {
  // Máx. 10 registros por IP cada 10 minutos.
  if (!rateLimitBypassed(req)) await hit(`register:${clientIp(req)}`, 600, 10);
  const body = await readJson(req);
  const { email, password, fullName } = body as Record<string, unknown>;
  const errors: Record<string, string> = {};
  if (typeof email !== 'string' || !email.trim()) errors.email = 'El email es obligatorio';
  else if (!bugOn(req, 'register-accepts-invalid-email') && !EMAIL_RE.test(email.trim()))
    errors.email = 'El email no es válido';
  if (typeof password !== 'string' || password.length < 8) errors.password = 'La contraseña debe tener al menos 8 caracteres';
  else if (!/[A-Z]/.test(password) || !/[0-9]/.test(password))
    errors.password = 'La contraseña debe incluir al menos una mayúscula y un número';
  if (!isNonEmptyString(fullName, 100)) errors.fullName = 'El nombre es obligatorio (máx. 100 caracteres)';
  if (Object.keys(errors).length) throw validationError(errors);

  const normalized = (email as string).trim().toLowerCase();
  const exists = await query('SELECT 1 FROM users WHERE email = $1', [normalized]);
  if (exists.length) throw new ApiError(409, 'EMAIL_TAKEN', 'Ya existe una cuenta con ese email');

  const [user] = await query<{ id: number; email: string; full_name: string; role: string }>(
    `INSERT INTO users (email, password_hash, full_name)
     VALUES ($1, crypt($2, gen_salt('bf', 10)), $3)
     RETURNING id, email, full_name, role`,
    [normalized, password, (fullName as string).trim()],
  );
  const token = await createSession(user.id);
  return json(
    { token, user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role } },
    201,
    { 'Set-Cookie': sessionCookie(token) },
  );
});
