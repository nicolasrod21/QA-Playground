'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/Alert';
import { useApp } from '@/components/AppProvider';
import { FieldError } from '@/components/FieldError';
import { useRequireLogin } from '@/components/RequireLogin';
import { api, COUPON_KEY, errorMessage, formatMoney } from '@/lib/client';

const empty = { fullName: '', address: '', city: '', postalCode: '', phone: '', cardNumber: '', expiry: '', cvv: '' };

export default function CheckoutPage() {
  const ready = useRequireLogin();
  const { user, bugs, refreshCart } = useApp();
  const router = useRouter();
  const [form, setForm] = useState(empty);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [cart, setCart] = useState<any>(null);
  const [coupon, setCoupon] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready) return;
    api('/api/cart').then((r) => r.ok && setCart(r.data));
    setCoupon(sessionStorage.getItem(COUPON_KEY));
    if (user) setForm((f) => ({ ...f, fullName: f.fullName || user.fullName }));
  }, [ready, user]);

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    const r = await api('/api/checkout', {
      method: 'POST',
      body: {
        shipping: { fullName: form.fullName, address: form.address, city: form.city, postalCode: form.postalCode, phone: form.phone },
        payment: { cardNumber: form.cardNumber, expiry: form.expiry, cvv: form.cvv },
        ...(coupon ? { couponCode: coupon } : {}),
      },
    });
    setBusy(false);
    if (!r.ok) {
      setError(errorMessage(r.data));
      if (!bugs.has('ui-checkout-validation-missing')) setFieldErrors(r.data?.error?.details ?? {});
      return;
    }
    sessionStorage.removeItem(COUPON_KEY);
    refreshCart();
    router.push(`/orders/${r.data.id}?created=1`);
  }

  if (!ready || !cart) return <p className="muted" data-testid="loading">Cargando…</p>;
  if (!cart.items.length) return <Alert type="info" testId="checkout-empty">Tu carrito está vacío.</Alert>;

  const field = (k: keyof typeof empty, label: string, name: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <>
      <label htmlFor={k}>{label}</label>
      <input id={k} value={form[k]} onChange={set(k)} data-testid={`${k}-input`} {...props} />
      <FieldError name={name} errors={fieldErrors} />
    </>
  );

  return (
    <div className="checkout">
      <form className="form" onSubmit={submit} noValidate data-testid="checkout-form">
        <h1>Checkout</h1>
        <fieldset>
          <legend>Envío</legend>
          {field('fullName', 'Nombre completo', 'shipping.fullName')}
          {field('address', 'Dirección', 'shipping.address')}
          {field('city', 'Ciudad', 'shipping.city')}
          {field('postalCode', 'Código postal', 'shipping.postalCode', { inputMode: 'numeric', maxLength: 5 })}
          {field('phone', 'Teléfono', 'shipping.phone', { type: 'tel' })}
        </fieldset>
        <fieldset>
          <legend>Pago (simulado)</legend>
          {field('cardNumber', 'Número de tarjeta', 'payment.cardNumber', { inputMode: 'numeric', autoComplete: 'off' })}
          {field('expiry', 'Vencimiento (MM/AA)', 'payment.expiry', { placeholder: '12/30' })}
          {field('cvv', 'CVV', 'payment.cvv', { inputMode: 'numeric', maxLength: 4 })}
          <small className="muted">Tarjeta aprobada: 4111 1111 1111 1111 · rechazada: 4000 0000 0000 0002</small>
        </fieldset>
        {error && <Alert type="error" testId="checkout-error">{error}</Alert>}
        <button type="submit" className="btn btn-primary" disabled={busy} data-testid="place-order-button">
          {busy ? 'Procesando…' : 'Confirmar compra'}
        </button>
      </form>
      <aside className="summary-box" data-testid="checkout-summary">
        <h2>Resumen</h2>
        <ul>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {cart.items.map((i: any) => (
            <li key={i.productId} data-testid={`summary-item-${i.productId}`}>{i.quantity} × {i.name} — {formatMoney(i.lineTotal)}</li>
          ))}
        </ul>
        <p>Subtotal: <strong data-testid="checkout-subtotal">{formatMoney(cart.subtotal)}</strong></p>
        {coupon && <p data-testid="checkout-coupon">Cupón: {coupon}</p>}
      </aside>
    </div>
  );
}
