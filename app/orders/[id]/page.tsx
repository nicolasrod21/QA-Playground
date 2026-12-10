'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/Alert';
import { useRequireLogin } from '@/components/RequireLogin';
import { api, errorMessage, formatMoney } from '@/lib/client';

export default function OrderPage() {
  const ready = useRequireLogin();
  const { id } = useParams<{ id: string }>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [order, setOrder] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    setCreated(new URLSearchParams(window.location.search).get('created') === '1');
    if (ready) api(`/api/orders/${id}`).then((r) => (r.ok ? setOrder(r.data) : setError(errorMessage(r.data))));
  }, [ready, id]);

  async function cancel() {
    const r = await api(`/api/orders/${id}/cancel`, { method: 'POST' });
    setConfirming(false);
    if (r.ok) setOrder(r.data);
    else setError(errorMessage(r.data));
  }

  if (error) return <Alert type="error" testId="order-error">{error}</Alert>;
  if (!order) return <p className="muted" data-testid="loading">Cargando orden…</p>;

  return (
    <div data-testid="order-detail">
      <Link href="/orders" data-testid="back-to-orders">← Mis órdenes</Link>
      {created && <Alert type="ok" testId="order-success">¡Gracias por tu compra! Tu orden #{order.id} fue confirmada.</Alert>}
      <h1>Orden <span data-testid="order-id">#{order.id}</span></h1>
      <p>Estado: <span className={`status status-${order.status}`} data-testid="order-status">{order.status === 'paid' ? 'Pagada' : 'Cancelada'}</span></p>
      <table className="table" data-testid="order-items-table">
        <thead><tr><th>Producto</th><th>Precio</th><th>Cantidad</th><th>Total</th></tr></thead>
        <tbody>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {order.items.map((i: any) => (
            <tr key={i.productId} data-testid={`order-item-${i.productId}`}>
              <td>{i.name}</td><td>{formatMoney(i.unitPrice)}</td><td>{i.quantity}</td><td>{formatMoney(i.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="summary">
        <dt>Subtotal</dt><dd data-testid="order-subtotal">{formatMoney(order.subtotal)}</dd>
        <dt>Descuento{order.couponCode ? ` (${order.couponCode})` : ''}</dt><dd data-testid="order-discount">-{formatMoney(order.discount)}</dd>
        <dt className="total">Total</dt><dd className="total" data-testid="order-total">{formatMoney(order.total)}</dd>
      </dl>
      <p className="muted">Envío a {order.shipping.fullName}, {order.shipping.address}, {order.shipping.city} ({order.shipping.postalCode}) · Tarjeta •••• {order.cardLast4}</p>
      {order.status === 'paid' && (
        confirming ? (
          <div className="confirm" role="dialog" aria-label="Confirmar cancelación" data-testid="cancel-dialog">
            <p>¿Seguro que quieres cancelar la orden? El stock se devolverá al inventario.</p>
            <button className="btn btn-danger" onClick={cancel} data-testid="confirm-cancel">Sí, cancelar</button>
            <button className="btn" onClick={() => setConfirming(false)} data-testid="dismiss-cancel">No</button>
          </div>
        ) : (
          <button className="btn btn-danger" onClick={() => setConfirming(true)} data-testid="cancel-order">Cancelar orden</button>
        )
      )}
    </div>
  );
}
