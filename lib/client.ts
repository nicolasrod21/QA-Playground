'use client';

export interface ApiResult<T = any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  ok: boolean;
  status: number;
  data: T;
}

export async function api<T = any>(path: string, init: Omit<RequestInit, 'body'> & { body?: any } = {}): Promise<ApiResult<T>> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const opts: RequestInit = { ...(init as RequestInit), credentials: 'same-origin', headers: { ...(init.headers ?? {}) } };
  if (init.body !== undefined && typeof init.body !== 'string') {
    opts.body = JSON.stringify(init.body);
    (opts.headers as Record<string, string>)['Content-Type'] = 'application/json';
  }
  const res = await fetch(path, opts);
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: res.ok, status: res.status, data: data as T };
}

/** Formato fijo y predecible para facilitar las aserciones: $1234.50 */
export const formatMoney = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(n).toFixed(2)}`;

export const errorMessage = (data: any, fallback = 'Ocurrió un error') => // eslint-disable-line @typescript-eslint/no-explicit-any
  data?.error?.message ?? fallback;

export const COUPON_KEY = 'qa_coupon';
