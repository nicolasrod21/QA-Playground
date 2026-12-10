export function Alert({ type, children, testId }: { type: 'ok' | 'error' | 'info'; children: React.ReactNode; testId?: string }) {
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'} data-testid={testId ?? `alert-${type}`}>
      {children}
    </div>
  );
}
