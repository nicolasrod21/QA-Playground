'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/Alert';
import { useAddToCart } from '@/components/useAddToCart';
import { api, errorMessage, formatMoney } from '@/lib/client';

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [product, setProduct] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const { add, message, busyId } = useAddToCart();

  useEffect(() => {
    api(`/api/products/${id}`).then((r) => (r.ok ? setProduct(r.data) : setError(errorMessage(r.data, 'Producto no encontrado'))));
  }, [id]);

  if (error) return <Alert type="error" testId="product-error">{error}</Alert>;
  if (!product) return <p className="muted" data-testid="loading">Cargando…</p>;

  return (
    <div className="detail" data-testid="product-detail">
      <Link href="/" data-testid="back-to-catalog">← Volver al catálogo</Link>
      <h1 data-testid="product-name">{product.name}</h1>
      <p className="muted" data-testid="product-sku">SKU: {product.sku} · {product.category.name}</p>
      <p data-testid="product-description">{product.description}</p>
      <p className="price big" data-testid="product-price">{formatMoney(product.price)}</p>
      <p data-testid="product-stock">{product.inStock ? `Stock disponible: ${product.stock}` : 'Agotado'}</p>
      <div className="row">
        <label htmlFor="qty">Cantidad</label>
        <input id="qty" type="number" min={1} max={99} value={qty} data-testid="quantity-input"
          onChange={(e) => setQty(Number(e.target.value))} style={{ width: 80 }} />
        <button className="btn btn-primary" disabled={!product.inStock || busyId === product.id}
          onClick={() => add(product.id, qty)} data-testid="add-to-cart-button">
          Agregar al carrito
        </button>
      </div>
      {message && <Alert type={message.type} testId="cart-message">{message.text}</Alert>}
    </div>
  );
}
