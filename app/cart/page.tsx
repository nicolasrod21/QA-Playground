'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/Alert';
import { useApp } from '@/components/AppProvider';
import { useRequireLogin } from '@/components/RequireLogin';
import { api, COUPON_KEY, errorMessage, formatMoney } from '@/lib/client';

interface CartItem { productId: number; sku: string; name: string; unitPrice: number; quantity: number; lineTotal: number; stock: number }
interface Cart { items: CartItem[]; itemCount: number; subtotal: number }
interface CouponPreview { code: string; description: string; discount: number; total: number }



export default function CartPage() {
  const ready = useRequireLogin();
  const { refreshCart } = useApp();
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const validateCoupon = useCallback(async (code: string) => {
    setCouponError(null);
    const r = await api('/api/coupons/validate', { method: 'POST', body: { code } });
    if (r.ok) {
      setCoupon(r.data);
      sessionStorage.setItem(COUPON_KEY, r.data.code);
    } else {
      setCoupon(null);
      sessionStorage.removeItem(COUPON_KEY);
      setCouponError(errorMessage(r.data));
    }
  }, []);

  const load = useCallback(async () => {
    const r = await api('/api/cart');
    if (!r.ok) return setError(errorMessage(r.data));
    setCart(r.data);
    const saved = sessionStorage.getItem(COUPON_KEY);
    if (saved && r.data.items.length) validateCoupon(saved);
  }, [validateCoupon]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  async function update(productId: number, quantity: number) {
    setError(null);
    const r = await api(`/api/cart/items/${productId}`, { method: 'PATCH', body: { quantity } });
    if (!r.ok) {
      setError(errorMessage(r.data));
      return load();
    }
    setCart(r.data);
    refreshCart();
    if (coupon) validateCoupon(coupon.code);
  }

  async function remove(productId: number) {
    const r = await api(`/api/cart/items/${productId}`, { method: 'DELETE' });
    if (r.ok) {
      setCart(r.data);
      refreshCart();
      if (coupon && r.data.items.length) validateCoupon(coupon.code);
      if (!r.data.items.length) setCoupon(null);
    }
  }

  async function empty() {
    await api('/api/cart', { method: 'DELETE' });
    sessionStorage.removeItem(COUPON_KEY);
    setCoupon(null);
    refreshCart();
    load();
  }

  function removeCoupon() {
    sessionStorage.removeItem(COUPON_KEY);
    setCoupon(null);
    setCouponInput('');
  }

  if (!ready || !cart) return <p className="muted" data-testid="loading">Cargando carrito…</p>;

  if (!cart.items.length)
    return (
      <div data-testid="cart-empty">
        <h1>Tu carrito</h1>
        <p>Tu carrito está vacío.</p>
        <Link href="/" className="btn btn-primary" data-testid="continue-shopping">Ver productos</Link>
      </div>
    );

  return (
    <div>
      <h1>Tu carrito</h1>
      {error && <Alert type="error" testId="cart-error">{error}</Alert>}
      <table className="table" data-testid="cart-table">
        <thead>
          <tr><th>Producto</th><th>Precio</th><th>Cantidad</th><th>Total</th><th></th></tr>
        </thead>
        <tbody>
          {cart.items.map((i) => (
            <tr key={i.productId} data-testid={`cart-item-${i.productId}`}>
              <td data-testid="item-name">{i.name}</td>
              <td data-testid="item-price">{formatMoney(i.unitPrice)}</td>
              <td>
                <input type="number" min={1} max={99} defaultValue={i.quantity} key={`${i.productId}-${i.quantity}`}
                  aria-label={`Cantidad de ${i.name}`} data-testid="item-quantity" style={{ width: 70 }}
                  onBlur={(e) => Number(e.target.value) !== i.quantity && update(i.productId, Number(e.target.value))}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
              </td>
              <td data-testid="item-total">{formatMoney(i.lineTotal)}</td>
              <td><button className="btn btn-link danger" onClick={() => remove(i.productId)} data-testid="remove-item">Quitar</button></td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="cart-bottom">
        <div className="coupon-box">
          {coupon ? (
            <p data-testid="coupon-applied">
              Cupón <strong>{coupon.code}</strong> aplicado: {coupon.description}{' '}
              <button className="btn btn-link" onClick={removeCoupon} data-testid="remove-coupon">Quitar</button>
            </p>
          ) : (
            <form className="row" onSubmit={(e) => { e.preventDefault(); validateCoupon(couponInput); }}>
              <input placeholder="Código de cupón" aria-label="Código de cupón" value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)} data-testid="coupon-input" />
              <button type="submit" className="btn" data-testid="apply-coupon">Aplicar</button>
            </form>
          )}
          {couponError && <Alert type="error" testId="coupon-error">{couponError}</Alert>}
        </div>
        <dl className="summary" data-testid="cart-summary">
          <dt>Artículos</dt><dd data-testid="summary-items">{cart.itemCount}</dd>
          <dt>Subtotal</dt><dd data-testid="summary-subtotal">{formatMoney(cart.subtotal)}</dd>
          <dt>Descuento</dt><dd data-testid="summary-discount">-{formatMoney(coupon?.discount ?? 0)}</dd>
          <dt className="total">Total</dt><dd className="total" data-testid="summary-total">{formatMoney(coupon?.total ?? cart.subtotal)}</dd>
        </dl>
      </div>
      <div className="row end">
        <button className="btn" onClick={empty} data-testid="empty-cart">Vaciar carrito</button>
        <button className="btn btn-primary" onClick={() => router.push('/checkout')} data-testid="go-to-checkout">Ir a pagar</button>
      </div>
    </div>
  );
}
