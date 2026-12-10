import type { PoolClient } from 'pg';
import { pool } from './db';
import { ApiError } from './http';
import { fromCents, toCents } from './money';

type Q = Pick<PoolClient, 'query'>;

export interface AppliedCoupon {
  id: number;
  code: string;
  description: string;
  discountCents: number;
}

export async function evaluateCoupon(
  rawCode: string,
  subtotalCents: number,
  bugs: Set<string>,
  db: Q = pool(),
  lock = false,
): Promise<AppliedCoupon> {
  const code = rawCode.trim().toUpperCase();
  const res = await db.query(
    `SELECT *, (expires_at IS NOT NULL AND expires_at < now()) AS expired
       FROM coupons WHERE code = $1 ${lock ? 'FOR UPDATE' : ''}`,
    [code],
  );
  const c = res.rows[0];
  if (!c) throw new ApiError(404, 'COUPON_NOT_FOUND', `El cupón ${code} no existe`);
  if (!c.is_active) throw new ApiError(422, 'COUPON_INACTIVE', 'El cupón no está activo');
  if (c.expired && !bugs.has('coupon-expired-accepted'))
    throw new ApiError(422, 'COUPON_EXPIRED', 'El cupón está vencido');
  if (c.usage_limit !== null && c.used_count >= c.usage_limit)
    throw new ApiError(422, 'COUPON_USAGE_LIMIT', 'El cupón alcanzó su límite de usos');
  const minCents = toCents(c.min_total);
  if (subtotalCents < minCents)
    throw new ApiError(422, 'COUPON_MIN_TOTAL', `El cupón requiere un subtotal mínimo de ${fromCents(minCents).toFixed(2)}`, {
      minTotal: fromCents(minCents),
    });

  let discountCents =
    c.discount_type === 'percent'
      ? Math.round((subtotalCents * Number(c.discount_value)) / 100)
      : toCents(c.discount_value);
  if (c.max_discount !== null) discountCents = Math.min(discountCents, toCents(c.max_discount));
  discountCents = Math.min(discountCents, subtotalCents);
  return { id: c.id, code: c.code, description: c.description, discountCents };
}
