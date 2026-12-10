import { requireUser } from '@/lib/auth';
import { activeBugs } from '@/lib/bugs';
import { cartSummary, getOrCreateCartId, publicCart } from '@/lib/cart';
import { assertStock, parseQuantity } from '@/lib/cart-input';
import { tx } from '@/lib/db';
import { ApiError, handler, json, parseId, readJson } from '@/lib/http';

type Ctx = { params: Promise<{ productId: string }> };

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const bugs = activeBugs(req);
  const productId = parseId((await ctx.params).productId, 'productId');
  const quantity = parseQuantity((await readJson(req)).quantity);
  const cart = await tx(async (db) => {
    const cartId = await getOrCreateCartId(user.id, db);
    const row = (await db.query(
      `SELECT p.name, p.stock FROM cart_items ci JOIN products p ON p.id = ci.product_id
        WHERE ci.cart_id = $1 AND ci.product_id = $2`, [cartId, productId])).rows[0];
    if (!row) throw new ApiError(404, 'CART_ITEM_NOT_FOUND', 'El producto no está en el carrito');
    assertStock(row, quantity, bugs.has('cart-ignores-stock'));
    await db.query('UPDATE cart_items SET quantity = $3 WHERE cart_id = $1 AND product_id = $2', [cartId, productId, quantity]);
    return cartSummary(user.id, bugs, db);
  });
  return json(publicCart(cart));
});

export const DELETE = handler(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const bugs = activeBugs(req);
  const productId = parseId((await ctx.params).productId, 'productId');
  const cart = await tx(async (db) => {
    const cartId = await getOrCreateCartId(user.id, db);
    const del = await db.query('DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2', [cartId, productId]);
    if (!del.rowCount) throw new ApiError(404, 'CART_ITEM_NOT_FOUND', 'El producto no está en el carrito');
    return cartSummary(user.id, bugs, db);
  });
  return json(publicCart(cart));
});
