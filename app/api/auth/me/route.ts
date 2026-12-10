import { requireUser } from '@/lib/auth';
import { handler, json } from '@/lib/http';

export const GET = handler(async (req: Request) => {
  const u = await requireUser(req);
  return json({ id: u.id, email: u.email, fullName: u.full_name, role: u.role });
});
