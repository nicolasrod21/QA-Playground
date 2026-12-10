import { requireUser } from '@/lib/auth';
import { activeBugs } from '@/lib/bugs';
import { cartSummary } from '@/lib/cart';
import { evaluateCoupon } from '@/lib/coupons';
import { tx } from '@/lib/db';
import { ApiError, handler, json, readJson, validationError } from '@/lib/http';
import { fromCents } from '@/lib/money';
import { getOrder } from '@/lib/orders';
import { isNonEmptyString, luhnValid } from '@/lib/validation';

const DECLINED_CARD = '4000000000000002';

export const POST = handler(async (req: Request) => {
  const user = await requireUser(req);
  const bugs = activeBugs(req);
  const body = await readJson(req);
  const shipping = (body.shipping ?? {}) as Record<string, unknown>;
  const payment = (body.payment ?? {}) as Record<string, unknown>;

  const errors: Record<string, string> = {};
  if (!isNonEmptyString(shipping.fullName, 100)) errors['shipping.fullName'] = 'El nombre es obligatorio';
  if (!isNonEmptyString(shipping.address, 200)) errors['shipping.address'] = 'La dirección es obligatoria';
  if (!isNonEmptyString(shipping.city, 100)) errors['shipping.city'] = 'La ciudad es obligatoria';
  if (typeof shipping.postalCode !== 'string' || !/^\d{5}$/.test(shipping.postalCode))
    errors['shipping.postalCode'] = 'El código postal debe tener 5 dígitos';
  if (typeof shipping.phone !== 'string' || !/^\+?\d{7,15}$/.test(shipping.phone.replace(/[\s-]/g, '')))
    errors['shipping.phone'] = 'El teléfono debe tener entre 7 y 15 dígitos';
  const card = typeof payment.cardNumber === 'string' ? payment.cardNumber.replace(/[\s-]/g, '') : '';
  if (!/^\d{13,19}$/.test(card) || !luhnValid(card)) errors['payment.cardNumber'] = 'Número de tarjeta inválido';
  if (typeof payment.expiry !== 'string' || !/^(0[1-9]|1[0-2])\/\d{2}$/.test(payment.expiry)) {
    errors['payment.expiry'] = 'Formato MM/AA';
  } else {
    const [mm, yy] = payment.expiry.split('/').map(Number);
    const now = new Date();
    const endOfMonth = new Date(Date.UTC(2000 + yy, mm, 1));
    if (endOfMonth <= now) errors['payment.expiry'] = 'La tarjeta está vencida';
  }
  if (typeof payment.cvv !== 'string' || !/^\d{3,4}$/.test(payment.cvv)) errors['payment.cvv'] = 'El CVV debe tener 3 o 4 dígitos';
  const couponCode = body.couponCode;
  if (couponCode !== undefined && couponCode !== null && typeof couponCode !== 'string')
    errors.couponCode = 'Debe ser texto';
  if (Object.keys(errors).length) throw validationError(errors);

  const orderId = await tx(async (db) => {
    const cart = await cartSummary(user.id, bugs, db, true);
    if (!cart.items.length) throw new ApiError(422, 'CART_EMPTY', 'El carrito está vacío');
    const problems = cart.items
      .filter((i) => !i.isActive || i.quantity > i.stock)
      .map((i) => ({ productId: i.productId, name: i.name, requested: i.quantity, available: i.isActive ? i.stock : 0 }));
    if (problems.length)
      throw new ApiError(409, 'INSUFFICIENT_STOCK', 'Algunos productos no tienen stock suficiente', { items: problems });

    const coupon =
      typeof couponCode === 'string' && couponCode.trim()
        ? await evaluateCoupon(couponCode, cart.subtotalCents, bugs, db, true)
        : null;

    if (card === DECLINED_CARD) throw new ApiError(402, 'PAYMENT_DECLINED', 'El pago fue rechazado por el banco');

    const discountCents = coupon?.discountCents ?? 0;
    const totalCents = cart.subtotalCents - discountCents;
    const storedTotal = bugs.has('order-total-mismatch') ? cart.subtotalCents : totalCents;
    const order = await db.query(
      `INSERT INTO orders (user_id, subtotal, discount, total, coupon_code, shipping_name, shipping_address,
                           shipping_city, shipping_postal_code, shipping_phone, card_last4)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [user.id, fromCents(cart.subtotalCents), fromCents(discountCents), fromCents(storedTotal), coupon?.code ?? null,
       (shipping.fullName as string).trim(), (shipping.address as string).trim(), (shipping.city as string).trim(),
       shipping.postalCode, shipping.phone, card.slice(-4)],
    );
    const id: number = order.rows[0].id;
    for (const item of cart.items) {
      await db.query(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [id, item.productId, item.name, item.unitPrice, item.quantity, item.lineTotal],
      );
      if (!bugs.has('checkout-stock-not-decremented')) {
        await db.query('UPDATE products SET stock = stock - $2, updated_at = now() WHERE id = $1', [item.productId, item.quantity]);
        await db.query(`INSERT INTO inventory_movements (product_id, change, reason, order_id) VALUES ($1, $2, 'sale', $3)`, [
          item.productId, -item.quantity, id,
        ]);
      }
    }
    if (coupon) await db.query('UPDATE coupons SET used_count = used_count + 1 WHERE id = $1', [coupon.id]);
    await db.query('DELETE FROM cart_items WHERE cart_id = $1', [cart.cartId]);
    return { id, totalCents };
  });

  const created = await getOrder(orderId.id, user.id);
  // Con el bug order-total-mismatch la API responde el total correcto aunque en BD se guardó otro.
  return json({ ...created, total: fromCents(orderId.totalCents) }, 201, { Location: `/api/orders/${orderId.id}` });
});
