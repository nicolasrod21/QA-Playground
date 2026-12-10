import { currentUser, requireAdmin } from '@/lib/auth';
import { activeBugs } from '@/lib/bugs';
import { query, tx } from '@/lib/db';
import { ApiError, handler, json, readJson, validationError } from '@/lib/http';
import { PRODUCT_SELECT, serializeProduct } from '@/lib/products';
import { validateProductInput } from '@/lib/product-input';

export const dynamic = 'force-dynamic';

const SORTS: Record<string, string> = {
  price_asc: 'p.price ASC, p.id ASC',
  price_desc: 'p.price DESC, p.id ASC',
  name_asc: 'p.name ASC, p.id ASC',
  name_desc: 'p.name DESC, p.id ASC',
  newest: 'p.created_at DESC, p.id DESC',
};

export const GET = handler(async (req: Request) => {
  const bugs = activeBugs(req);
  if (bugs.has('products-slow-response')) {
    await new Promise((r) => setTimeout(r, 2000 + Math.floor(Math.random() * 3000)));
  }
  const sp = new URL(req.url).searchParams;
  const errors: Record<string, string> = {};
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replace('?', `$${params.length}`));
  };

  const user = await currentUser(req);
  const includeInactive = sp.get('includeInactive') === 'true' && user?.role === 'admin';
  if (!includeInactive) where.push('p.is_active = TRUE');

  const q = sp.get('q')?.trim();
  if (q) add(bugs.has('search-case-sensitive') ? '(p.name LIKE ?)' : '(p.name ILIKE ?)', `%${q}%`);
  const category = sp.get('category')?.trim();
  if (category) add('c.slug = ?', category);

  const num = (name: string) => {
    const raw = sp.get(name);
    if (raw === null || raw === '') return undefined;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) errors[name] = 'Debe ser un número >= 0';
    return n;
  };
  const minPrice = num('minPrice');
  const maxPrice = num('maxPrice');
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice)
    errors.maxPrice = 'Debe ser mayor o igual que minPrice';
  if (sp.get('inStock') === 'true') where.push('p.stock > 0');

  const sort = sp.get('sort') ?? 'name_asc';
  if (!SORTS[sort]) errors.sort = `Valores permitidos: ${Object.keys(SORTS).join(', ')}`;
  const page = Number(sp.get('page') ?? '1');
  const limit = Number(sp.get('limit') ?? '12');
  if (!Number.isInteger(page) || page < 1) errors.page = 'Debe ser un entero >= 1';
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) errors.limit = 'Debe ser un entero entre 1 y 50';
  if (Object.keys(errors).length) throw validationError(errors);

  if (minPrice !== undefined) add('p.price >= ?', minPrice);
  if (maxPrice !== undefined) add(bugs.has('price-filter-exclusive') ? 'p.price < ?' : 'p.price <= ?', maxPrice);

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [{ total }] = await query<{ total: number }>(
    `SELECT count(*)::int AS total FROM products p JOIN categories c ON c.id = p.category_id ${whereSql}`,
    params,
  );
  let offset = (page - 1) * limit;
  if (bugs.has('pagination-off-by-one') && page > 1) offset -= 1;
  const rows = await query(
    `${PRODUCT_SELECT} ${whereSql} ORDER BY ${SORTS[sort]} LIMIT ${limit} OFFSET ${offset}`,
    params,
  );
  return json({
    data: rows.map(serializeProduct),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

export const POST = handler(async (req: Request) => {
  await requireAdmin(req);
  const input = validateProductInput(await readJson(req), false);
  const product = await tx(async (db) => {
    const cat = await db.query('SELECT id FROM categories WHERE slug = $1', [input.category]);
    if (!cat.rows[0]) throw validationError({ category: 'La categoría no existe' });
    const dup = await db.query('SELECT 1 FROM products WHERE sku = $1', [input.sku]);
    if (dup.rows[0]) throw new ApiError(409, 'SKU_TAKEN', 'Ya existe un producto con ese SKU');
    const ins = await db.query(
      `INSERT INTO products (sku, name, description, category_id, price, stock, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [input.sku, input.name, input.description ?? '', cat.rows[0].id, input.price, input.stock ?? 0, input.isActive ?? true],
    );
    const id = ins.rows[0].id;
    if ((input.stock ?? 0) > 0)
      await db.query(`INSERT INTO inventory_movements (product_id, change, reason) VALUES ($1, $2, 'adjustment')`, [id, input.stock]);
    return (await db.query(`${PRODUCT_SELECT} WHERE p.id = $1`, [id])).rows[0];
  });
  return json(serializeProduct(product), 201);
});
