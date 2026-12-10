'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { useApp } from './AppProvider';

export function Header() {
  const { user, cartCount, bugs, setUser } = useApp();
  const router = useRouter();

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' });
    setUser(null);
    router.push('/login');
  }

  return (
    <header className="header" data-testid="header">
      <Link href="/" className="logo" data-testid="nav-home">🐞 QA Shop</Link>
      <nav className="nav">
        <Link href="/" data-testid="nav-catalog">Catálogo</Link>
        {user && <Link href="/orders" data-testid="nav-orders">Mis órdenes</Link>}
        <Link href="/bugs" data-testid="nav-bugs">
          Bugs{bugs.size > 0 && <span className="pill pill-warn" data-testid="active-bugs-count">{bugs.size}</span>}
        </Link>
        <Link href="/docs" data-testid="nav-docs">API</Link>
      </nav>
      <div className="nav-right">
        {user ? (
          <>
            <span data-testid="user-greeting">Hola, {user.fullName}</span>
            <button className="btn btn-link" onClick={logout} data-testid="logout-button">Salir</button>
          </>
        ) : (
          <>
            <Link href="/login" data-testid="nav-login">Ingresar</Link>
            <Link href="/register" data-testid="nav-register">Registrarse</Link>
          </>
        )}
        <Link href="/cart" className="cart-link" data-testid="nav-cart">
          🛒 <span className="badge" data-testid="cart-count">{cartCount}</span>
        </Link>
      </div>
    </header>
  );
}
