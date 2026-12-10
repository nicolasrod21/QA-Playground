'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/client';

export interface SessionUser {
  id: number;
  email: string;
  fullName: string;
  role: 'customer' | 'admin';
}

interface AppState {
  user: SessionUser | null;
  loading: boolean;
  cartCount: number;
  bugs: Set<string>;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  refreshBugs: () => Promise<void>;
  setUser: (u: SessionUser | null) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [cartCount, setCartCount] = useState(0);
  const [bugs, setBugs] = useState<Set<string>>(new Set());

  const refreshCart = useCallback(async () => {
    const r = await api('/api/cart');
    setCartCount(r.ok ? r.data.itemCount : 0);
  }, []);

  const refreshUser = useCallback(async () => {
    const r = await api('/api/auth/me');
    setUser(r.ok ? r.data : null);
    setLoading(false);
  }, []);

  const refreshBugs = useCallback(async () => {
    const r = await api('/api/bugs');
    if (r.ok) setBugs(new Set(r.data.data.filter((b: { active: boolean }) => b.active).map((b: { id: string }) => b.id)));
  }, []);

  useEffect(() => {
    refreshUser();
    refreshBugs();
  }, [refreshUser, refreshBugs]);

  useEffect(() => {
    if (user) refreshCart();
    else setCartCount(0);
  }, [user, refreshCart]);

  return (
    <Ctx.Provider value={{ user, loading, cartCount, bugs, refreshUser, refreshCart, refreshBugs, setUser }}>
      {children}
    </Ctx.Provider>
  );
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}
