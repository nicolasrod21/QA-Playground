import { activeBugs } from '@/lib/bugs';
import { BUGS } from '@/lib/bugs-catalog';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';

/** Catálogo de bugs intencionales y cuáles están activos para esta petición. */
export async function GET(req: Request) {
  const active = activeBugs(req);
  return json({ data: BUGS.map((b) => ({ ...b, active: active.has(b.id) })) });
}
