import { ApiError, validationError } from './http';

export const MAX_QTY = 99;

export function parseQuantity(v: unknown, field = 'quantity') {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > MAX_QTY)
    throw validationError({ [field]: `Debe ser un entero entre 1 y ${MAX_QTY}` });
  return v;
}

export function assertStock(product: { name: string; stock: number }, wanted: number, ignore: boolean) {
  if (ignore) return;
  if (wanted > product.stock)
    throw new ApiError(409, 'INSUFFICIENT_STOCK', `Sólo hay ${product.stock} unidad(es) de ${product.name}`, {
      available: product.stock,
      requested: wanted,
    });
}
