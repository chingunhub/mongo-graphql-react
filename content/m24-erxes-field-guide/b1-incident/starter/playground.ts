import { login, createTicket, ticketSummary, openTicket } from './api';

// Short reproduction of the Friday log. Try requesting North first.
await login('north', 'lee');
await login('south', 'sam');
const first = await createTicket('north', 'lee', 'New screen');
await createTicket('south', 'sam', 'Lost keys');
await createTicket('south', 'sam', 'Printer jam');
console.log('South • two tickets filed', await ticketSummary('south', 'sam'));
console.log('North • one ticket filed', await ticketSummary('north', 'lee'));

async function read() {
  try {
    return (await openTicket('north', 'lee', String(first._id))).subject;
  } catch (error) {
    return (error as Error).message;
  }
}
console.log('North • quiet', await read());
const [result] = await Promise.all([read(), login('south', 'new-agent')]);
console.log('North • during a South login', result);
console.log('North • retry', await read());
