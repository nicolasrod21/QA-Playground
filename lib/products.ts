import { fromCents, toCents } from './money';

export const PRODUCT_SELECT = `
  SELECT p.id, p.sku, p.name, p.description, p.price, p.stock, p.is_active,
         p.created_at, p.updated_at, c.slug AS category_slug, c.name AS category_name
    FROM products p JOIN categories c ON c.id = p.category_id`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeProduct(r: any) {
  return {
    id: r.id,
    sku: r.sku,
    name: r.name,
    description: r.description,
    price: fromCents(toCents(r.price)),
    stock: r.stock,
    inStock: r.stock > 0,
    isActive: r.is_active,
    category: { slug: r.category_slug, name: r.category_name },
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}
