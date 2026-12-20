import { generateModels } from './connectionResolvers';

// A mail provider retried a delivery. Then two agents tried to close it.
const [desk, other] = await Promise.all([generateModels('north'), generateModels('north')]);
console.log('Same models?', desk === other);
const notice = { sourceId: 'msg-7', subject: 'Missing receipt' };
const [first, retry] = await Promise.all([desk.Tickets.createTicket(notice), other.Tickets.createTicket(notice)]);
console.log('Same ticket?', String(first._id) === String(retry._id));
console.log('Documents after retry', await desk.Tickets.countDocuments());

const closes = await Promise.allSettled([desk.Tickets.closeTicket(String(first._id)), other.Tickets.closeTicket(String(retry._id))]);
for (const [index, result] of closes.entries()) {
  console.log('Agent', index + 1, result.status === 'fulfilled' ? result.value.status : result.reason.message);
}
