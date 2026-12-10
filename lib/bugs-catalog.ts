// Catálogo de bugs intencionales. Se activan por cliente (cookie qa_bugs o header X-QA-Bugs),
// o para todos con la variable de entorno QA_BUGS_DEFAULT.
export type BugArea = 'API' | 'UI' | 'SQL' | 'Seguridad' | 'Rendimiento';

export interface BugDef {
  id: string;
  area: BugArea;
  title: string;
  hint: string;
}

export const BUGS: BugDef[] = [
  { id: 'login-user-enumeration', area: 'Seguridad', title: 'El login revela si el email existe',
    hint: 'Compara los mensajes de error de POST /api/auth/login con un email inexistente y con una contraseña incorrecta.' },
  { id: 'register-accepts-invalid-email', area: 'API', title: 'El registro acepta emails inválidos',
    hint: 'Intenta registrar "no-es-un-email".' },
  { id: 'search-case-sensitive', area: 'API', title: 'La búsqueda distingue mayúsculas',
    hint: 'Busca "teclado" y "Teclado".' },
  { id: 'pagination-off-by-one', area: 'API', title: 'La paginación repite un producto',
    hint: 'Compara el último producto de la página 1 con el primero de la página 2.' },
  { id: 'price-filter-exclusive', area: 'API', title: 'El filtro maxPrice excluye el valor límite',
    hint: 'Filtra con maxPrice=19.99 y busca el Mouse Inalámbrico (19.99).' },
  { id: 'cart-wrong-status-code', area: 'API', title: 'Agregar al carrito responde 200 en vez de 201',
    hint: 'Revisa el status code de POST /api/cart/items.' },
  { id: 'cart-ignores-stock', area: 'API', title: 'El carrito permite más unidades que el stock',
    hint: 'Agrega 5 unidades de la Lámpara de Escritorio (stock 1).' },
  { id: 'cart-total-rounding', area: 'API', title: 'El total del carrito pierde los centavos',
    hint: 'Agrega productos con centavos y compara la suma de líneas con el subtotal.' },
  { id: 'coupon-expired-accepted', area: 'API', title: 'Se aceptan cupones vencidos',
    hint: 'Aplica el cupón VENCIDO20.' },
  { id: 'checkout-stock-not-decremented', area: 'SQL', title: 'El checkout no descuenta stock',
    hint: 'Tras comprar, consulta products.stock e inventory_movements en la base de datos.' },
  { id: 'order-total-mismatch', area: 'SQL', title: 'El total guardado no coincide con el de la API',
    hint: 'Compra con cupón y compara la respuesta del checkout con orders.total en la base.' },
  { id: 'products-slow-response', area: 'Rendimiento', title: 'GET /api/products tarda 2–5 s aleatoriamente',
    hint: 'Practica esperas explícitas y timeouts en UI y API.' },
  { id: 'ui-add-to-cart-double', area: 'UI', title: 'El botón "Agregar" suma 2 unidades',
    hint: 'Agrega un producto desde el catálogo y revisa la cantidad en el carrito.' },
  { id: 'ui-cart-badge-stale', area: 'UI', title: 'El contador del carrito no se actualiza',
    hint: 'Agrega un producto y observa el contador del header sin recargar.' },
  { id: 'ui-checkout-validation-missing', area: 'UI', title: 'El formulario de checkout no muestra errores',
    hint: 'Envía el checkout con campos vacíos y revisa los mensajes por campo.' },
];

export const BUG_IDS = new Set(BUGS.map((b) => b.id));

export function parseBugList(raw: string | null | undefined): Set<string> {
  const out = new Set<string>();
  if (!raw) return out;
  const items = decodeURIComponent(raw).split(',').map((s) => s.trim()).filter(Boolean);
  if (items.includes('all')) return new Set(BUG_IDS);
  for (const id of items) if (BUG_IDS.has(id)) out.add(id);
  return out;
}
