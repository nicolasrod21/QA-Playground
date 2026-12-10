import { requireUser } from '@/lib/auth';
import { handler, json } from '@/lib/http';
import { listOrders } from '@/lib/orders';

export const GET = handler(async (req: Request) => {
  const user = await requireUser(req);
  return json({ data: await listOrders(user.id) });
});
