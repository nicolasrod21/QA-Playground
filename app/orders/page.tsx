'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRequireLogin } from '@/components/RequireLogin';
import { api, formatMoney } from '@/lib/client';

interface OrderRow { id: number; status: string; total: number; itemCount: number; createdAt: string }

export default function OrdersPage() {
  const ready = useRequireLogin();
  const [orders, setOrders] = useState<OrderRow[] | null>(null);

  useEffect(() => {
    if (ready) api('/api/orders').then((r) => r.ok && setOrders(r.data.data));
  }, [ready]);

  if (!orders) return <p className="muted" data-testid="loading">Cargando órdenes…</p>;
  return (
    <div>
      <h1>Mis órdenes</h1>
      {orders.length === 0 ? (
        <p data-testid="orders-empty">Todavía no tienes órdenes.</p>
      ) : (
        <table className="table" data-testid="orders-table">
          <thead><tr><th>#</th><th>Fecha</th><th>Artículos</th><th>Total</th><th>Estado</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} data-testid={`order-row-${o.id}`}>
                <td><Link href={`/orders/${o.id}`} data-testid="order-link">#{o.id}</Link></td>
                <td>{new Date(o.createdAt).toLocaleString('es')}</td>
                <td data-testid="order-items">{o.itemCount}</td>
                <td data-testid="order-total">{formatMoney(o.total)}</td>
                <td><span className={`status status-${o.status}`} data-testid="order-status">{o.status === 'paid' ? 'Pagada' : 'Cancelada'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
