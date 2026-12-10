'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert } from '@/components/Alert';
import { useApp } from '@/components/AppProvider';
import { FieldError } from '@/components/FieldError';
import { api, errorMessage } from '@/lib/client';

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    const r = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    setBusy(false);
    if (!r.ok) {
      setError(errorMessage(r.data));
      setFieldErrors(r.data?.error?.details ?? {});
      return;
    }
    setUser(r.data.user);
    const next = new URLSearchParams(window.location.search).get('next');
    router.push(next && next.startsWith('/') ? next : '/');
  }

  return (
    <div className="form-page">
      <h1>Ingresar</h1>
      <form onSubmit={submit} className="form" noValidate data-testid="login-form">
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="email-input" />
        <FieldError name="email" errors={fieldErrors} />
        <label htmlFor="password">Contraseña</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="password-input" />
        <FieldError name="password" errors={fieldErrors} />
        {error && <Alert type="error" testId="login-error">{error}</Alert>}
        <button type="submit" className="btn btn-primary" disabled={busy} data-testid="login-button">
          {busy ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
      <p>¿No tienes cuenta? <Link href="/register" data-testid="go-register">Regístrate</Link></p>
      <details className="hint" data-testid="test-users">
        <summary>Usuarios de prueba</summary>
        <ul>
          <li><code>ana@qa.test</code> / <code>Password123!</code> (cliente)</li>
          <li><code>luis@qa.test</code> / <code>Password123!</code> (cliente)</li>
          <li><code>admin@qa.test</code> / <code>Admin123!</code> (admin)</li>
          <li><code>bloqueado@qa.test</code> / <code>Password123!</code> (cuenta bloqueada)</li>
        </ul>
      </details>
    </div>
  );
}
