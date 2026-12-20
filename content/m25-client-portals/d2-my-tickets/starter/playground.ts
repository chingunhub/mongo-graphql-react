import { Tickets } from './Tickets';
import { cpTicketQueries } from './resolvers';
import type { Context } from './guards';

// The same customer has a linked account at Help. Try removing erxesCustomerId.
const desk: Context = {
  clientPortal: { _id: 'help', name: 'Help' },
  cpUser: { _id: 'jo', clientPortalId: 'help', email: 'jo@example.test', erxesCustomerId: '42' },
};
await Tickets.create([
  { clientPortalId: 'help', userId: 'cp:42', subject: 'Missing parcel' },
  { clientPortalId: 'help', userId: 'cp:jo', subject: 'Before account linking' },
  { clientPortalId: 'club', userId: 'cp:42', subject: 'Membership renewal' },
]);
console.log('In the collection', await Tickets.countDocuments());
const rows = await cpTicketQueries.cpGetTickets(null, {}, desk, {});
console.log('Visible at Help', rows.map((t: { subject: string }) => t.subject));
