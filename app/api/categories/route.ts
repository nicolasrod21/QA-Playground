import { query } from '@/lib/db';
import { handler, json } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const rows = await query(
    `SELECT c.slug, c.name, count(p.id) FILTER (WHERE p.is_active)::int AS "productCount"
       FROM categories c LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id ORDER BY c.name`,
  );
  return json({ data: rows });
});
