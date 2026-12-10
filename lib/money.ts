/** Convierte un valor NUMERIC (string) o number a centavos enteros. */
export const toCents = (v: string | number) => Math.round(Number(v) * 100);
/** Convierte centavos a número con 2 decimales. */
export const fromCents = (c: number) => Math.round(c) / 100;
