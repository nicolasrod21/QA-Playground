import { hashToken, sessionCookie, tokenFrom } from '@/lib/auth';
import { query } from '@/lib/db';
import { handler } from '@/lib/http';

export const POST = handler(async (req: Request) => {
  const token = tokenFrom(req);
  if (token) await query('DELETE FROM sessions WHERE token = $1', [hashToken(token)]);
  return new Response(null, { status: 204, headers: { 'Set-Cookie': sessionCookie('', 0) } });
});
