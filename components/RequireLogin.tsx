'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useApp } from './AppProvider';

/** Redirige a /login si no hay sesión. Devuelve true cuando ya hay usuario. */
export function useRequireLogin() {
  const { user, loading } = useApp();
  const router = useRouter();
  useEffect(() => {
    if (!loading && !user) router.replace('/login?next=' + encodeURIComponent(window.location.pathname));
  }, [loading, user, router]);
  return !loading && !!user;
}
