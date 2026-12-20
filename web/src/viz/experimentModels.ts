// Small, deterministic models for the illustrations. Playground traces live separately.
export const batchCases = [
  { keys: ['p3', 'p1', 'p2'], rows: ['p1', 'p2', 'p3'] },
  { keys: ['p2', 'p9', 'p1'], rows: ['p1', 'p2'] },
  { keys: ['p3', 'p2', 'p3', 'p9'], rows: ['p2', 'p3'] },
];
export const authors: Record<string, string> = { p1: 'Ada', p2: 'Ida', p3: 'Joan', null: 'null' };
export function checkBatch({ keys, rows }: (typeof batchCases)[number], assigned: string[]) {
  const slots = keys.map((key, i) => {
    const expected = rows.includes(key) ? key : 'null';
    return { key, expected, got: assigned[i], hit: assigned[i] === expected };
  });
  const problem = slots.findIndex((s) => !s.hit);
  return {
    slots,
    problem,
    status:
      keys.length !== assigned.length || assigned.some((a) => !a) ? 'length' : problem === -1 ? 'correct' : 'order',
  };
}

export type AgentId = 'A' | 'B';
type SeatRead = 'idle' | 'ready' | 'denied' | 'confirmed';
export function sellSeat(turns: readonly AgentId[], conditional: boolean) {
  const visitors: Record<AgentId, SeatRead> = { A: 'idle', B: 'idle' };
  let owner: AgentId | undefined;
  const receipts: AgentId[] = [];
  const log: { id: AgentId; action: 'read' | 'write'; result: SeatRead }[] = [];
  for (const id of turns) {
    if (visitors[id] === 'idle') {
      visitors[id] = owner ? 'denied' : 'ready';
      log.push({ id, action: 'read', result: visitors[id] });
    } else if (visitors[id] === 'ready') {
      if (conditional && owner) visitors[id] = 'denied';
      else {
        visitors[id] = 'confirmed';
        owner = id;
        receipts.push(id);
      }
      log.push({ id, action: 'write', result: visitors[id] });
    }
  }
  const canAct = (id: AgentId) => visitors[id] === 'idle' || visitors[id] === 'ready';
  return { visitors, owner, receipts, log, canAct, done: !canAct('A') && !canAct('B') };
}

// This example models one particular schema with a Number min:1 constraint,
// a required title with trim:true, and one document pre-save hook for the slug.
export type BookOperation = 'save' | 'updateOne' | 'insertMany';
export function bookWrite(
  operation: BookOperation,
  rawTitle: string,
  rawPages: string,
  validateUpdates: boolean,
  saveHook = false,
) {
  const title = rawTitle.trim();
  const pages = rawPages === '' ? null : Number(rawPages);
  const validates = operation !== 'updateOne' || validateUpdates;
  const castFailed = Number.isNaN(pages);
  const errors: string[] = [];
  if (castFailed) errors.push('pages · CastError');
  if (validates) {
    if (!title) errors.push('title · required');
    if (pages === null) errors.push('pages · required');
    else if (pages < 1) errors.push('pages · min 1');
  }
  const writes = !errors.length;
  const slug = saveHook && operation === 'save' && writes ? title.toLowerCase().replace(/\s+/g, '-') : undefined;
  const written = writes ? { title, pages, ...(slug ? { slug } : {}) } : null;
  return { title, pages, validates, castFailed, errors, slug, written };
}

export type Library = 'north' | 'south';
export type CatalogueState = 'online' | 'missing' | 'offline';
export function bookReference(
  library: Library,
  selectTitle: boolean,
  includeLibrary: boolean,
  catalogue: CatalogueState,
) {
  const rep = { __typename: 'Book', ...(includeLibrary ? { library } : {}), isbn: '42' };
  const loan = { dueDate: '2030-01-23' };
  if (!selectTitle) return { status: 'skipped', result: loan, rep: undefined, calls: 1 } as const;
  // This example keeps book nullable. The receiving service checks its own North context.
  const status = !includeLibrary
    ? 'incomplete'
    : catalogue === 'offline'
      ? 'unavailable'
      : library !== 'north'
        ? 'forbidden'
        : catalogue === 'missing'
          ? 'missing'
          : 'found';
  const result = { ...loan, book: status === 'found' ? { title: 'The Last Lighthouse' } : null };
  return { status, result, rep, calls: status === 'incomplete' ? 1 : 2 } as const;
}

export const portalUsers = {
  mara: { portal: 'help', owner: 'c-17' },
  nina: { portal: 'help', owner: 'u-nina' },
  otto: { portal: 'partners', owner: 'u-otto' },
} as const;
export type Portal = 'help' | 'partners' | 'none';
export type Account = keyof typeof portalUsers | 'guest' | 'expired';
export const portalTickets = [
  { id: 't1', portal: 'help', owner: 'c-17', label: 'Printer is on fire' },
  { id: 't2', portal: 'help', owner: 'u-nina', label: 'Refund for order 5512' },
  { id: 't3', portal: 'partners', owner: 'u-otto', label: 'New API key, please' },
  { id: 't4', portal: 'help', owner: 'c-17', label: 'Wrong invoice address' },
];
export function identify(portal: Portal, account: Account) {
  const user = account === 'guest' || account === 'expired' ? undefined : portalUsers[account];
  const valid = portal !== 'none' && user?.portal === portal;
  const owner = valid ? user?.owner : undefined;
  const tickets = portalTickets.filter((t) => t.portal === portal && t.owner === owner);
  const reason =
    portal === 'none'
      ? 'anonymous'
      : valid
        ? 'member'
        : account === 'guest' || account === 'expired'
          ? account
          : 'mismatch';
  return {
    portal: portal === 'none' ? undefined : portal,
    user: valid ? account : undefined,
    owner,
    tickets,
    reason,
  } as const;
}
