'use client';

import { useEffect, useState } from 'react';
import { Alert } from '@/components/Alert';
import { useApp } from '@/components/AppProvider';
import { api } from '@/lib/client';

interface Bug { id: string; area: string; title: string; hint: string; active: boolean }

export default function BugsPage() {
  const { refreshBugs } = useApp();
  const [bugs, setBugs] = useState<Bug[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api('/api/bugs').then((r) => {
      if (!r.ok) return;
      setBugs(r.data.data);
      setSelected(new Set(r.data.data.filter((b: Bug) => b.active).map((b: Bug) => b.id)));
    });
  }, []);

  function toggle(id: string) {
    setSaved(false);
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  async function save(ids: Set<string>) {
    const value = ids.size ? [...ids].join(',') : 'none';
    document.cookie = `qa_bugs=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax`;
    setSelected(new Set(ids));
    await refreshBugs();
    setSaved(true);
  }

  return (
    <div>
      <h1>Bugs intencionales</h1>
      <p>
        Activa bugs para practicar su detección. Se guardan en la cookie <code>qa_bugs</code> de este navegador. En la API
        también puedes usar el header <code>X-QA-Bugs: id1,id2</code> (o <code>all</code> / <code>none</code>).
      </p>
      <div className="row">
        <button className="btn" onClick={() => save(new Set(bugs.map((b) => b.id)))} data-testid="enable-all-bugs">Activar todos</button>
        <button className="btn" onClick={() => save(new Set())} data-testid="disable-all-bugs">Desactivar todos</button>
        <button className="btn btn-primary" onClick={() => save(selected)} data-testid="save-bugs">Guardar selección</button>
      </div>
      {saved && <Alert type="ok" testId="bugs-saved">Configuración guardada ({selected.size} activo/s).</Alert>}
      <table className="table" data-testid="bugs-table">
        <thead><tr><th></th><th>Área</th><th>Bug</th><th>Pista</th></tr></thead>
        <tbody>
          {bugs.map((b) => (
            <tr key={b.id} data-testid={`bug-row-${b.id}`}>
              <td>
                <input type="checkbox" id={`bug-${b.id}`} checked={selected.has(b.id)} onChange={() => toggle(b.id)}
                  data-testid={`bug-toggle-${b.id}`} />
              </td>
              <td><span className="pill">{b.area}</span></td>
              <td><label htmlFor={`bug-${b.id}`}><strong>{b.title}</strong><br /><code className="small">{b.id}</code></label></td>
              <td className="small">{b.hint}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
