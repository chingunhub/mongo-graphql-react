import { PubSub } from 'graphql-subscriptions';
import { generateResolvers, publishTicketChanged } from './subscriptions';

// Which of these three updates will arrive first? Try removing the priority filter.
const events = new PubSub();
const { ticketListChanged } = generateResolvers(events);
const context = { subdomain: 'north', user: { _id: 'toni' } };
const listener = await ticketListChanged.subscribe(null, { priority: 'high' }, context);
const first = listener.next();
try {
  await new Promise(resolve => setImmediate(resolve));
  for (const [subdomain, priority, subject] of [
    ['south', 'high', 'Screen flickers'],
    ['north', 'normal', 'Update address'],
    ['north', 'high', 'Export is stuck'],
  ]) {
    console.log('Sent', subdomain, priority, subject);
    await publishTicketChanged(events, subdomain, { _id: subject, priority, subject });
  }
  const event = await Promise.race([first, new Promise<null>(resolve => setTimeout(() => resolve(null), 400))]);
  console.log('Inbox', event?.value?.ticketListChanged?.subject ?? 'No matching update');
} finally {
  await listener.return?.();
}
