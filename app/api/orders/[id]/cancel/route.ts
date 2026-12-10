import { requireUser } from '@/lib/auth';
import { tx } from '@/lib/db';
import { ApiError, handler, json, parseId } from '@/lib/http';
import { getOrder } from '@/lib/orders';

type Ctx = { params: Promise<{ id: string }> };

/** Cancela una orden pagada y devuelve el stock al inventario. */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const id = parseId((await ctx.params).id);
  const order = await tx(async (db) => {
    const o = (await db.query(
      `SELECT * FROM orders WHERE id = $1 ${user.role === 'admin' ? '' : 'AND user_id = $2'} FOR UPDATE`,
      user.role === 'admin' ? [id] : [id, user.id],
    )).rows[0];
    if (!o) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Orden no encontrada');
    if (o.status !== 'paid') throw new ApiError(409, 'ORDER_NOT_CANCELLABLE', 'La orden ya está cancelada');
    await db.query(`UPDATE orders SET status = 'cancelled', cancelled_at = now() WHERE id = $1`, [id]);
    const items = (await db.query('SELECT product_id, quantity FROM order_items WHERE order_id = $1', [id])).rows;
    for (const i of items) {
      await db.query('UPDATE products SET stock = stock + $2, updated_at = now() WHERE id = $1', [i.product_id, i.quantity]);
      await db.query(`INSERT INTO inventory_movements (product_id, change, reason, order_id) VALUES ($1, $2, 'cancel', $3)`, [
        i.product_id, i.quantity, id,
      ]);
    }
    return getOrder(id, null, db);
  });
  return json(order);
});
