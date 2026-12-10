import { requireUser } from '@/lib/auth';
import { activeBugs } from '@/lib/bugs';
import { cartSummary, getOrCreateCartId, publicCart } from '@/lib/cart';
import { assertStock, parseQuantity } from '@/lib/cart-input';
import { tx } from '@/lib/db';
import { ApiError, handler, json, readJson, validationError } from '@/lib/http';

export const POST = handler(async (req: Request) => {
  const user = await requireUser(req);
  const bugs = activeBugs(req);
  const body = await readJson(req);
  const productId = body.productId;
  if (typeof productId !== 'number' || !Number.isInteger(productId) || productId < 1)
    throw validationError({ productId: 'Debe ser un entero positivo' });
  const quantity = body.quantity === undefined ? 1 : parseQuantity(body.quantity);

  const cart = await tx(async (db) => {
    const product = (await db.query('SELECT id, name, stock, is_active FROM products WHERE id = $1 FOR UPDATE', [productId])).rows[0];
    if (!product || !product.is_active) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Producto no encontrado');
    const cartId = await getOrCreateCartId(user.id, db);
    const existing = (await db.query('SELECT quantity FROM cart_items WHERE cart_id = $1 AND product_id = $2', [cartId, productId])).rows[0];
    const newQty = (existing?.quantity ?? 0) + quantity;
    if (newQty > 99) throw validationError({ quantity: 'No puedes tener más de 99 unidades de un producto' });
    assertStock(product, newQty, bugs.has('cart-ignores-stock'));
    await db.query(
      `INSERT INTO cart_items (cart_id, product_id, quantity) VALUES ($1, $2, $3)
       ON CONFLICT (cart_id, product_id) DO UPDATE SET quantity = $3`,
      [cartId, productId, newQty],
    );
    return cartSummary(user.id, bugs, db);
  });
  return json(publicCart(cart), bugs.has('cart-wrong-status-code') ? 200 : 201);
});
