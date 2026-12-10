import { requireUser } from '@/lib/auth';
import { ApiError, handler, json, parseId } from '@/lib/http';
import { getOrder } from '@/lib/orders';

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const id = parseId((await ctx.params).id);
  const order = await getOrder(id, user.role === 'admin' ? null : user.id);
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Orden no encontrada');
  return json(order);
});
