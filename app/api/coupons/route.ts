import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { handler, json } from '@/lib/http';

/** Lista de cupones (sólo admin). */
export const GET = handler(async (req: Request) => {
  await requireAdmin(req);
  const rows = await query(
    `SELECT id, code, description, discount_type AS "discountType", discount_value::float AS "discountValue",
            min_total::float AS "minTotal", max_discount::float AS "maxDiscount", usage_limit AS "usageLimit",
            used_count AS "usedCount", expires_at AS "expiresAt", is_active AS "isActive"
       FROM coupons ORDER BY id`,
  );
  return json({ data: rows });
});
