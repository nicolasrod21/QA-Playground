'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/client';
import { useApp } from './AppProvider';

export function useAddToCart() {
  const { user, bugs, refreshCart } = useApp();
  const router = useRouter();
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function add(productId: number, quantity = 1) {
    if (!user) {
      router.push('/login?next=' + encodeURIComponent(window.location.pathname));
      return;
    }
    setBusyId(productId);
    setMessage(null);
    let r = await api('/api/cart/items', { method: 'POST', body: { productId, quantity } });
    if (r.ok && bugs.has('ui-add-to-cart-double')) r = await api('/api/cart/items', { method: 'POST', body: { productId, quantity } });
    setBusyId(null);
    if (r.ok) {
      setMessage({ type: 'ok', text: 'Producto agregado al carrito' });
      if (!bugs.has('ui-cart-badge-stale')) await refreshCart();
    } else {
      setMessage({ type: 'error', text: errorMessage(r.data, 'No se pudo agregar el producto') });
    }
  }

  return { add, message, busyId, clearMessage: () => setMessage(null) };
}
