import { NextResponse } from 'next/server';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export const json = (data: unknown, status = 200, headers?: HeadersInit) =>
  NextResponse.json(data, { status, headers });

export function errorResponse(err: unknown) {
  if (err instanceof ApiError) {
    const headers = err.status === 429 && err.details?.retryAfter ? { 'Retry-After': String(err.details.retryAfter) } : undefined;
    return json({ error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) } }, err.status, headers);
  }
  console.error(err);
  return json({ error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' } }, 500);
}

/** Envuelve un handler para que cualquier ApiError se convierta en respuesta JSON. */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    const body = await req.json();
    if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body as T;
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'El cuerpo debe ser un objeto JSON válido');
  }
}

export function validationError(details: Record<string, string>) {
  return new ApiError(400, 'VALIDATION_ERROR', 'Hay campos con errores', details);
}

export function parseId(raw: string, name = 'id') {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw validationError({ [name]: 'Debe ser un entero positivo' });
  return n;
}
