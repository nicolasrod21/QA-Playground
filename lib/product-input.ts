import { validationError } from './http';

export interface ProductInput {
  sku?: string;
  name?: string;
  description?: string;
  category?: string;
  price?: number;
  stock?: number;
  isActive?: boolean;
}

/** Valida el cuerpo de creación (partial=false) o actualización parcial (partial=true). */
export function validateProductInput(body: Record<string, unknown>, partial: boolean): ProductInput {
  const errors: Record<string, string> = {};
  const out: ProductInput = {};
  const has = (k: string) => body[k] !== undefined;
  const str = (k: keyof ProductInput, max: number, required: boolean) => {
    if (!has(k)) {
      if (required && !partial) errors[k] = 'Es obligatorio';
      return;
    }
    const v = body[k];
    if (typeof v !== 'string' || (required && !v.trim()) || v.length > max) errors[k] = `Debe ser texto (máx. ${max})`;
    else (out[k] as string) = v.trim();
  };
  str('sku', 40, true);
  str('name', 120, true);
  str('description', 1000, false);
  str('category', 40, true);
  if (has('price')) {
    const p = body.price;
    if (typeof p !== 'number' || !Number.isFinite(p) || p < 0 || Math.round(p * 100) !== p * 100)
      errors.price = 'Debe ser un número >= 0 con máximo 2 decimales';
    else out.price = p;
  } else if (!partial) errors.price = 'Es obligatorio';
  if (has('stock')) {
    const s = body.stock;
    if (typeof s !== 'number' || !Number.isInteger(s) || s < 0) errors.stock = 'Debe ser un entero >= 0';
    else out.stock = s;
  }
  if (has('isActive')) {
    if (typeof body.isActive !== 'boolean') errors.isActive = 'Debe ser booleano';
    else out.isActive = body.isActive;
  }
  if (Object.keys(errors).length) throw validationError(errors);
  return out;
}
