import type { PoolClient } from 'pg';
import { pool } from './db';
import { fromCents, toCents } from './money';

type Q = Pick<PoolClient, 'query'>;

export interface CartLine {
  productId: number;
  sku: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  stock: number;
  isActive: boolean;
}

export interface CartSummary {
  cartId: number;
  items: CartLine[];
  itemCount: number;
  subtotal: number;
  subtotalCents: number;
}

export async function getOrCreateCartId(userId: number, db: Q = pool()) {
  const res = await db.query<{ id: number }>(
    `INSERT INTO carts (user_id) VALUES ($1)
     ON CONFLICT (user_id) DO UPDATE SET updated_at = now()
     RETURNING id`,
    [userId],
  );
  return res.rows[0].id;
}

export async function cartSummary(userId: number, bugs: Set<string>, db: Q = pool(), lock = false): Promise<CartSummary> {
  const cartId = await getOrCreateCartId(userId, db);
  const res = await db.query(
    `SELECT p.id, p.sku, p.name, p.price, p.stock, p.is_active, ci.quantity
       FROM cart_items ci JOIN products p ON p.id = ci.product_id
      WHERE ci.cart_id = $1
      ORDER BY ci.added_at, p.id
      ${lock ? 'FOR UPDATE OF p' : ''}`,
    [cartId],
  );
  let subtotalCents = 0;
  let itemCount = 0;
  const items: CartLine[] = res.rows.map((r) => {
    const lineCents = toCents(r.price) * r.quantity;
    subtotalCents += lineCents;
    itemCount += r.quantity;
    return {
      productId: r.id,
      sku: r.sku,
      name: r.name,
      unitPrice: fromCents(toCents(r.price)),
      quantity: r.quantity,
      lineTotal: fromCents(lineCents),
      stock: r.stock,
      isActive: r.is_active,
    };
  });
  if (bugs.has('cart-total-rounding')) subtotalCents = Math.floor(subtotalCents / 100) * 100;
  return { cartId, items, itemCount, subtotal: fromCents(subtotalCents), subtotalCents };
}

export function publicCart(c: CartSummary) {
  const { cartId: _cartId, subtotalCents: _s, ...rest } = c;
  return rest;
}
