import { requireUser } from '@/lib/auth';
import { activeBugs } from '@/lib/bugs';
import { cartSummary } from '@/lib/cart';
import { evaluateCoupon } from '@/lib/coupons';
import { ApiError, handler, json, readJson, validationError } from '@/lib/http';
import { fromCents } from '@/lib/money';

/** Valida un cupón contra el carrito actual del usuario y devuelve el descuento que aplicaría. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser(req);
  const bugs = activeBugs(req);
  const { code } = await readJson(req);
  if (typeof code !== 'string' || !code.trim()) throw validationError({ code: 'El código es obligatorio' });
  const cart = await cartSummary(user.id, bugs);
  if (!cart.items.length) throw new ApiError(422, 'CART_EMPTY', 'El carrito está vacío');
  const c = await evaluateCoupon(code, cart.subtotalCents, bugs);
  return json({
    code: c.code,
    description: c.description,
    subtotal: cart.subtotal,
    discount: fromCents(c.discountCents),
    total: fromCents(cart.subtotalCents - c.discountCents),
  });
});
