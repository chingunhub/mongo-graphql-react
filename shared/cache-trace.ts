export interface CacheField {
  record: string;
  field: string;
  before?: string;
  after?: string;
}
export interface CacheChange {
  index: number;
  client: number;
  records: number;
  changes: CacheField[];
  limited: boolean;
}

const statuses = new Set(['TODO', 'OPEN', 'DOING', 'DONE', 'IN_PROGRESS', 'IN_REVIEW', 'BACKLOG', 'CLOSED', 'BLOCKED']);
const root = new Map([
  ['ROOT_QUERY', 'Query'],
  ['ROOT_MUTATION', 'Mutation'],
  ['ROOT_SUBSCRIPTION', 'Subscription'],
]);

/** Project to teaching data inside the preview. Never send raw cache objects,
 * identifier strings, field arguments, personal text, auth data or headers. */
export function cacheObserver(client: number) {
  let previous = new Map<string, string>();
  const aliases = new Map<string, string>();
  const fields = new Map<string, number>();
  const counts = new Map<string, number>();
  let index = 0;
  const alias = (key: string) => {
    if (root.has(key)) return root.get(key)!;
    if (!aliases.has(key)) {
      const type = key.match(/^([A-Za-z_][A-Za-z_0-9]{0,40}):/)?.[1] ?? 'Record';
      const n = (counts.get(type) ?? 0) + 1;
      if (aliases.size >= 500) return type + ' …';
      counts.set(type, n);
      aliases.set(key, type + ' ' + n);
    }
    return aliases.get(key)!;
  };
  const shape = (field: string, data: unknown): string => {
    if (data === null) return 'null';
    if (field === 'status' && typeof data === 'string' && statuses.has(data)) return data;
    if (/Count$/.test(field) && typeof data === 'number' && Number.isSafeInteger(data)) return String(data);
    if (Array.isArray(data)) return data.length + (data.length === 1 ? ' item' : ' items');
    if (typeof data === 'object' && data && '__ref' in data && typeof data.__ref === 'string')
      return '→ ' + alias(data.__ref);
    return typeof data;
  };
  return (data: Record<string, unknown>): CacheChange | undefined => {
    const next = new Map<string, string>();
    const entities = Object.keys(data).filter((k) => !k.startsWith('__'));
    for (const id of entities.slice(0, 120)) {
      const item = data[id];
      if (!item || typeof item !== 'object') continue;
      for (const [key, value] of Object.entries(item).slice(0, 48)) {
        const field = key.match(/^([A-Za-z_][A-Za-z_0-9]{0,48})/)?.[1];
        if (!field || field.startsWith('_') || /auth|password|secret|token|cookie|email|session/i.test(field)) continue;
        let name = field;
        if (field !== key) {
          if (!fields.has(key) && fields.size < 300) fields.set(key, fields.size + 1);
          name += ' (args ' + (fields.get(key) ?? '…') + ')';
        }
        next.set(alias(id) + '.' + name, shape(field, value));
      }
    }
    const changes: CacheField[] = [];
    for (const key of new Set([...next.keys(), ...previous.keys()])) {
      const before = previous.get(key),
        after = next.get(key);
      if (before === after) continue;
      const [record, field] = key.split('.');
      changes.push({ record, field, before, after });
    }
    previous = next;
    if (!changes.length) return;
    // Put visible status and list changes before shape-only noise in a new cache.
    const sort = (c: CacheField) => (/status|issues|comments|Count/.test(c.field) ? 0 : 1);
    changes.sort((a, b) => sort(a) - sort(b));
    return {
      client,
      index: ++index,
      records: entities.length,
      limited: changes.length > 100 || entities.length > 120,
      changes: changes.slice(0, 100),
    };
  };
}
