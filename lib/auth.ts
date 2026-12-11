import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { query } from './db';
import { ApiError } from './http';

export const SESSION_COOKIE = 'qa_session';
export const SESSION_HOURS = 24;

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'customer' | 'admin';
}

/** En la base sólo se guarda el SHA-256 del token: si se filtra la tabla sessions, no sirve para entrar. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Comparación en tiempo constante (para tokens secretos). */
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function tokenFrom(req: Request): string | null {
  const auth = req.headers.get('authorization');
  if (auth?.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim() || null;
  const cookie = req.headers.get('cookie') ?? '';
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export async function currentUser(req: Request): Promise<User | null> {
  const token = tokenFrom(req);
  if (!token) return null;
  const rows = await query<User>(
    `SELECT u.id, u.email, u.full_name, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token = $1 AND s.expires_at > now() AND u.is_locked = FALSE`,
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

export async function requireUser(req: Request): Promise<User> {
  const user = await currentUser(req);
  if (!user) throw new ApiError(401, 'UNAUTHORIZED', 'Debes iniciar sesión');
  return user;
}

export async function requireAdmin(req: Request): Promise<User> {
  const user = await requireUser(req);
  if (user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'Se requiere rol admin');
  return user;
}

export async function createSession(userId: number) {
  const token = randomBytes(24).toString('hex');
  await query(
    `INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, now() + ($3 || ' hours')::interval)`,
    [hashToken(token), userId, String(SESSION_HOURS)],
  );
  return token;
}

export function sessionCookie(token: string, maxAgeSeconds = SESSION_HOURS * 3600) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}
