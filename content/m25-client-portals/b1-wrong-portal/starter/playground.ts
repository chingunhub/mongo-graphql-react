import { handle } from './api';
import { sign } from './tokens';

// Replay a site change using only the fictional accounts in store.ts.
const session = sign({ userId: 'u-otto' });
for (const clientPortalId of ['cp-partners', 'cp-help']) {
  const headers = { 'x-app-token': sign({ clientPortalId }), 'client-auth-token': session };
  console.log('Open', clientPortalId);
  const account = await handle({ operation: 'cpCurrentUser', headers });
  console.log('Account', (account.data as { _id?: string } | null)?._id ?? 'guest');
  const list = await handle({ operation: 'cpGetTickets', headers });
  console.log('Tickets', Array.isArray(list.data) ? list.data.map(ticket => ticket._id) : list.errors?.[0].message);
}
