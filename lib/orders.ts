import type { PoolClient } from 'pg';
import { pool } from './db';
import { fromCents, toCents } from './money';

type Q = Pick<PoolClient, 'query'>;
const money = (v: string) => fromCents(toCents(v));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function serialize(o: any, items: any[]) {
  return {
    id: o.id,
    status: o.status,
    subtotal: money(o.subtotal),
    discount: money(o.discount),
    total: money(o.total),
    couponCode: o.coupon_code,
    shipping: {
      fullName: o.shipping_name,
      address: o.shipping_address,
      city: o.shipping_city,
      postalCode: o.shipping_postal_code,
      phone: o.shipping_phone,
    },
    cardLast4: o.card_last4,
    createdAt: o.created_at,
    cancelledAt: o.cancelled_at,
    items: items.map((i) => ({
      productId: i.product_id,
      name: i.product_name,
      unitPrice: money(i.unit_price),
      quantity: i.quantity,
      lineTotal: money(i.line_total),
    })),
  };
}

export type Order = ReturnType<typeof serialize>;

/** Devuelve la orden si pertenece al usuario (o si userId es null = admin). */
export async function getOrder(id: number, userId: number | null, db: Q = pool()): Promise<Order | null> {
  const o = (await db.query(
    `SELECT * FROM orders WHERE id = $1 ${userId !== null ? 'AND user_id = $2' : ''}`,
    userId !== null ? [id, userId] : [id],
  )).rows[0];
  if (!o) return null;
  const items = (await db.query('SELECT * FROM order_items WHERE order_id = $1 ORDER BY id', [id])).rows;
  return serialize(o, items);
}

export async function listOrders(userId: number, db: Q = pool()) {
  const rows = (await db.query(
    `SELECT o.id, o.status, o.total, o.created_at, coalesce(sum(i.quantity), 0)::int AS item_count
       FROM orders o LEFT JOIN order_items i ON i.order_id = o.id
      WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.created_at DESC, o.id DESC`,
    [userId],
  )).rows;
  return rows.map((r) => ({ id: r.id, status: r.status, total: money(r.total), itemCount: r.item_count, createdAt: r.created_at }));
}
