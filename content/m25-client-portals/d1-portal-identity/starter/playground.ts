import { portalIdentity, type GatewayRequest } from './gateway';
import { createModels } from './models';
import { sign } from './tokens';

// The same account opens two sites. Which parts of the identity should survive?
const help = { _id: 'help', name: 'Help' };
const club = { _id: 'club', name: 'Club' };
const robin = { _id: 'robin', email: 'robin@example.test', clientPortalId: help._id };
const models = createModels([help, club], [robin]);

for (const portal of [help, club]) {
  const req: GatewayRequest = { headers: {
    'x-app-token': sign({ clientPortalId: portal._id }),
    'client-auth-token': sign({ userId: robin._id }),
  } };
  await portalIdentity(req, models);
  console.log(portal.name, '→', req.clientPortal?.name ?? 'no portal', '·', req.cpUser?._id ?? 'guest');
}
