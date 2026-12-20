import { execute } from '@forge/kit';
import { createApolloServer } from './server/graphql/server';
import { buildContext } from './server/graphql/context';
import { signToken } from './server/auth/tokens';
import { User } from './server/models/User';
import { Project } from './server/models/Project';
import { Issue } from './server/models/Issue';

// Follow one date into MongoDB and back. Try a leap day or an impossible date.
const dueDate = '2024-01-10';
const user = await User.create({ name: 'Hana', email: 'hana@example.test', password: 'local-example-123' });
const project = await Project.create({ name: 'Atlas', key: 'AT', owner: user._id, members: [user._id] });
const ctx = await buildContext({ req: { headers: { authorization: 'Bearer ' + signToken(String(user._id)) } } });
const server = createApolloServer();
try {
  console.log('Form sent', dueDate);
  const result = await execute(server,
    'mutation($i: CreateIssueInput!) { createIssue(input: $i) { id key dueDate isOverdue } }',
    { i: { projectId: String(project._id), title: 'Review the loading screen', dueDate } }, ctx);
  if (result.errors?.length) console.log('API', result.errors.map((e: Error) => e.message));
  else {
    const issue = result.data.createIssue;
    const stored = await Issue.findById(issue.id);
    console.log('Database', stored?.dueDate ?? 'No date');
    console.log('API', issue.key, issue.dueDate, 'overdue?', issue.isOverdue);
  }
} finally {
  await server.stop();
}
