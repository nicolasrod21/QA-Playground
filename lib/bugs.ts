import { parseBugList } from './bugs-catalog';

/**
 * Bugs activos para la petición. Prioridad:
 * 1. Header X-QA-Bugs ("none" desactiva todo, "all" activa todo, o lista separada por comas)
 * 2. Cookie qa_bugs (la que guarda la página /bugs)
 * 3. Variable de entorno QA_BUGS_DEFAULT
 */
export function activeBugs(req: Request): Set<string> {
  const header = req.headers.get('x-qa-bugs');
  if (header !== null) return header.trim() === 'none' ? new Set() : parseBugList(header);
  const cookie = req.headers.get('cookie') ?? '';
  const m = cookie.match(/(?:^|;\s*)qa_bugs=([^;]*)/);
  if (m) return parseBugList(m[1]);
  return parseBugList(process.env.QA_BUGS_DEFAULT);
}

export const bugOn = (req: Request, id: string) => activeBugs(req).has(id);
