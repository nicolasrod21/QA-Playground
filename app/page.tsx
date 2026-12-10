'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/Alert';
import { useAddToCart } from '@/components/useAddToCart';
import { api, errorMessage, formatMoney } from '@/lib/client';

interface Product {
  id: number;
  sku: string;
  name: string;
  price: number;
  stock: number;
  inStock: boolean;
  category: { slug: string; name: string };
}

const EMOJI: Record<string, string> = { electronica: '🎧', hogar: '🏠', deportes: '⚽', libros: '📚', ropa: '👕' };

const initialFilters = { q: '', category: '', minPrice: '', maxPrice: '', inStock: false, sort: 'name_asc' };

export default function CatalogPage() {
  const [filters, setFilters] = useState(initialFilters);
  const [applied, setApplied] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [categories, setCategories] = useState<{ slug: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { add, message, busyId } = useAddToCart();

  useEffect(() => {
    api('/api/categories').then((r) => r.ok && setCategories(r.data.data));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const sp = new URLSearchParams({ page: String(page), limit: '8', sort: applied.sort });
    if (applied.q) sp.set('q', applied.q);
    if (applied.category) sp.set('category', applied.category);
    if (applied.minPrice) sp.set('minPrice', applied.minPrice);
    if (applied.maxPrice) sp.set('maxPrice', applied.maxPrice);
    if (applied.inStock) sp.set('inStock', 'true');
    const r = await api(`/api/products?${sp}`);
    setLoading(false);
    if (!r.ok) {
      const details = r.data?.error?.details ? ' ' + Object.values(r.data.error.details).join('. ') : '';
      setError(errorMessage(r.data) + details);
      setProducts([]);
      return;
    }
    setProducts(r.data.data);
    setPagination(r.data.pagination);
  }, [page, applied]);

  useEffect(() => {
    load();
  }, [load]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setApplied(filters);
  }

  function reset() {
    setFilters(initialFilters);
    setApplied(initialFilters);
    setPage(1);
  }

  return (
    <div>
      <h1>Catálogo</h1>
      <form className="filters" onSubmit={submit} data-testid="filters-form">
        <input
          type="search" placeholder="Buscar productos…" aria-label="Buscar" data-testid="search-input"
          value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })}
        />
        <select aria-label="Categoría" data-testid="category-select" value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
          <option value="">Todas las categorías</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <input type="number" min="0" step="0.01" placeholder="Precio mín." aria-label="Precio mínimo" data-testid="min-price-input"
          value={filters.minPrice} onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })} />
        <input type="number" min="0" step="0.01" placeholder="Precio máx." aria-label="Precio máximo" data-testid="max-price-input"
          value={filters.maxPrice} onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })} />
        <select aria-label="Ordenar" data-testid="sort-select" value={filters.sort}
          onChange={(e) => setFilters({ ...filters, sort: e.target.value })}>
          <option value="name_asc">Nombre A–Z</option>
          <option value="name_desc">Nombre Z–A</option>
          <option value="price_asc">Precio menor a mayor</option>
          <option value="price_desc">Precio mayor a menor</option>
          <option value="newest">Más nuevos</option>
        </select>
        <label className="checkbox">
          <input type="checkbox" data-testid="in-stock-checkbox" checked={filters.inStock}
            onChange={(e) => setFilters({ ...filters, inStock: e.target.checked })} />
          Sólo con stock
        </label>
        <button type="submit" className="btn btn-primary" data-testid="search-button">Buscar</button>
        <button type="button" className="btn" onClick={reset} data-testid="clear-filters-button">Limpiar</button>
      </form>

      {message && <Alert type={message.type} testId="cart-message">{message.text}</Alert>}
      {error && <Alert type="error" testId="catalog-error">{error}</Alert>}

      {loading ? (
        <p className="muted" data-testid="loading">Cargando productos…</p>
      ) : products.length === 0 && !error ? (
        <p className="muted" data-testid="empty-results">No se encontraron productos.</p>
      ) : (
        <>
          <p className="muted" data-testid="results-count">{pagination.total} producto(s)</p>
          <ul className="grid" data-testid="product-list">
            {products.map((p) => (
              <li key={p.id} className="card" data-testid={`product-card-${p.id}`} data-sku={p.sku}>
                <div className="card-img" aria-hidden>{EMOJI[p.category.slug] ?? '📦'}</div>
                <Link href={`/products/${p.id}`} className="card-title" data-testid="product-name">{p.name}</Link>
                <span className="muted small" data-testid="product-category">{p.category.name}</span>
                <strong className="price" data-testid="product-price">{formatMoney(p.price)}</strong>
                {p.inStock ? (
                  <span className={`stock ${p.stock <= 3 ? 'stock-low' : ''}`} data-testid="product-stock">
                    {p.stock <= 3 ? `¡Últimas ${p.stock} unidades!` : `Stock: ${p.stock}`}
                  </span>
                ) : (
                  <span className="stock stock-out" data-testid="product-out-of-stock">Agotado</span>
                )}
                <button
                  className="btn btn-primary" disabled={!p.inStock || busyId === p.id}
                  onClick={() => add(p.id)} data-testid={`add-to-cart-${p.id}`}>
                  {busyId === p.id ? 'Agregando…' : 'Agregar al carrito'}
                </button>
              </li>
            ))}
          </ul>
          <div className="pagination" data-testid="pagination">
            <button className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)} data-testid="prev-page">← Anterior</button>
            <span data-testid="page-indicator">Página {pagination.page} de {pagination.totalPages}</span>
            <button className="btn" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)} data-testid="next-page">Siguiente →</button>
          </div>
        </>
      )}
    </div>
  );
}
