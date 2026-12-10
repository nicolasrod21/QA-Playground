'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert } from '@/components/Alert';
import { useApp } from '@/components/AppProvider';
import { FieldError } from '@/components/FieldError';
import { api, errorMessage } from '@/lib/client';

export default function RegisterPage() {
  const router = useRouter();
  const { setUser } = useApp();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.password !== form.confirm) {
      setFieldErrors({ confirm: 'Las contraseñas no coinciden' });
      return;
    }
    setFieldErrors({});
    setBusy(true);
    const r = await api('/api/auth/register', {
      method: 'POST',
      body: { fullName: form.fullName, email: form.email, password: form.password },
    });
    setBusy(false);
    if (!r.ok) {
      setError(errorMessage(r.data));
      setFieldErrors(r.data?.error?.details ?? {});
      return;
    }
    setUser(r.data.user);
    router.push('/');
  }

  return (
    <div className="form-page">
      <h1>Crear cuenta</h1>
      <form onSubmit={submit} className="form" noValidate data-testid="register-form">
        <label htmlFor="fullName">Nombre completo</label>
        <input id="fullName" value={form.fullName} onChange={set('fullName')} data-testid="fullname-input" />
        <FieldError name="fullName" errors={fieldErrors} />
        <label htmlFor="email">Email</label>
        <input id="email" type="email" value={form.email} onChange={set('email')} data-testid="email-input" />
        <FieldError name="email" errors={fieldErrors} />
        <label htmlFor="password">Contraseña</label>
        <input id="password" type="password" value={form.password} onChange={set('password')} data-testid="password-input" />
        <small className="muted">Mínimo 8 caracteres, una mayúscula y un número.</small>
        <FieldError name="password" errors={fieldErrors} />
        <label htmlFor="confirm">Repetir contraseña</label>
        <input id="confirm" type="password" value={form.confirm} onChange={set('confirm')} data-testid="confirm-password-input" />
        <FieldError name="confirm" errors={fieldErrors} />
        {error && <Alert type="error" testId="register-error">{error}</Alert>}
        <button type="submit" className="btn btn-primary" disabled={busy} data-testid="register-button">
          {busy ? 'Creando…' : 'Crear cuenta'}
        </button>
      </form>
      <p>¿Ya tienes cuenta? <Link href="/login" data-testid="go-login">Ingresa</Link></p>
    </div>
  );
}
