import { currentUser, requireAdmin } from '@/lib/auth';
import { query, tx } from '@/lib/db';
import { ApiError, handler, json, parseId, readJson, validationError } from '@/lib/http';
import { validateProductInput } from '@/lib/product-input';
import { PRODUCT_SELECT, serializeProduct } from '@/lib/products';

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (req: Request, ctx: Ctx) => {
  const id = parseId((await ctx.params).id);
  const [row] = await query(`${PRODUCT_SELECT} WHERE p.id = $1`, [id]);
  const user = await currentUser(req);
  if (!row || (!row.is_active && user?.role !== 'admin'))
    throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Producto no encontrado');
  return json(serializeProduct(row));
});

export const PUT = handler(async (req: Request, ctx: Ctx) => {
  await requireAdmin(req);
  const id = parseId((await ctx.params).id);
  const input = validateProductInput(await readJson(req), true);
  const row = await tx(async (db) => {
    const cur = (await db.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!cur) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Producto no encontrado');
    let categoryId = cur.category_id;
    if (input.category) {
      const cat = (await db.query('SELECT id FROM categories WHERE slug = $1', [input.category])).rows[0];
      if (!cat) throw validationError({ category: 'La categoría no existe' });
      categoryId = cat.id;
    }
    if (input.sku && input.sku !== cur.sku) {
      const dup = await db.query('SELECT 1 FROM products WHERE sku = $1', [input.sku]);
      if (dup.rows[0]) throw new ApiError(409, 'SKU_TAKEN', 'Ya existe un producto con ese SKU');
    }
    await db.query(
      `UPDATE products SET sku = $2, name = $3, description = $4, category_id = $5, price = $6,
              stock = $7, is_active = $8, updated_at = now() WHERE id = $1`,
      [id, input.sku ?? cur.sku, input.name ?? cur.name, input.description ?? cur.description, categoryId,
       input.price ?? cur.price, input.stock ?? cur.stock, input.isActive ?? cur.is_active],
    );
    if (input.stock !== undefined && input.stock !== cur.stock)
      await db.query(`INSERT INTO inventory_movements (product_id, change, reason) VALUES ($1, $2, 'adjustment')`, [
        id, input.stock - cur.stock,
      ]);
    return (await db.query(`${PRODUCT_SELECT} WHERE p.id = $1`, [id])).rows[0];
  });
  return json(serializeProduct(row));
});

/** Baja lógica: marca el producto como inactivo (las órdenes lo siguen referenciando). */
export const DELETE = handler(async (req: Request, ctx: Ctx) => {
  await requireAdmin(req);
  const id = parseId((await ctx.params).id);
  const rows = await query('UPDATE products SET is_active = FALSE, updated_at = now() WHERE id = $1 RETURNING id', [id]);
  if (!rows.length) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Producto no encontrado');
  return new Response(null, { status: 204 });
});
