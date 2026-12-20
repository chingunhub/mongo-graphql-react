import { checkPermission, requireLogin, type Resolvers, type User } from './permissions';

// Can a signed-in reader view a ticket without being allowed to close it?
const api: Resolvers = {
  view: () => 'visible',
  close: () => 'closed',
};
requireLogin(api, 'view');
checkPermission(api, 'close', 'tickets:manage');

const visitors: [string, User | undefined][] = [
  ['Guest', undefined],
  ['Reader', { _id: 'ruth', actions: ['tickets:read'] }],
  ['Agent', { _id: 'sol', actions: ['tickets:manage'] }],
  ['Owner', { _id: 'tao', isOwner: true }],
];

for (const [role, user] of visitors) {
  for (const method of ['view', 'close']) {
    try {
      const result = await api[method](null, {}, { user }, {});
      console.log(role, method, '→', result);
    } catch (error) {
      console.log(role, method, '→', (error as Error).message);
    }
  }
}
