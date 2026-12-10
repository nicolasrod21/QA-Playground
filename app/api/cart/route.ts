import { requireUser } from '@/lib/auth';
import { activeBugs } from '@/lib/bugs';
import { cartSummary, getOrCreateCartId, publicCart } from '@/lib/cart';
import { query } from '@/lib/db';
import { handler, json } from '@/lib/http';

export const GET = handler(async (req: Request) => {
  const user = await requireUser(req);
  return json(publicCart(await cartSummary(user.id, activeBugs(req))));
});

export const DELETE = handler(async (req: Request) => {
  const user = await requireUser(req);
  const cartId = await getOrCreateCartId(user.id);
  await query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
  return new Response(null, { status: 204 });
});
