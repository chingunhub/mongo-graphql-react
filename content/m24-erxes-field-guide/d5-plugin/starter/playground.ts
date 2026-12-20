import { startTickets } from './main';
import { generateModels } from './connectionResolvers';
import { sendTRPCMessage, setUserHeader } from './erxes-api-shared';

// Compare two paths to the same tickets. Set priority to 'normal' for a different view.
const priority = 'high';
const subdomain = 'north';
const app = await startTickets();
try {
  const { Tickets } = await generateModels(subdomain);
  await Tickets.create([{ subject: 'Door sensor', priority: 'normal' }, { subject: 'Server offline', priority: 'high' }]);
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-subdomain': subdomain };
  setUserHeader(headers, { _id: 'min', isOwner: true });
  const response = await fetch(app.url + '/graphql', {
    method: 'POST', headers,
    body: JSON.stringify({
      query: 'query($p: String) { tickets(priority: $p) { subject priority } }',
      variables: { p: priority },
    }),
  });
  console.log('GraphQL list', await response.json());
  const count = await sendTRPCMessage({
    subdomain, pluginName: 'tickets', module: 'tickets', action: 'count', input: { priority }, defaultValue: 0,
  });
  console.log('tRPC count', count);
} finally {
  await app.stop();
}
