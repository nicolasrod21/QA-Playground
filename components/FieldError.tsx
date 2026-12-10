export function FieldError({ name, errors }: { name: string; errors: Record<string, string> }) {
  if (!errors[name]) return null;
  return <span className="field-error" data-testid={`error-${name.replace('.', '-')}`}>{errors[name]}</span>;
}
