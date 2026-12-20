import { buildSchema, defaultFieldResolver, graphqlSync, responsePathAsArray } from 'graphql';

// Actual GraphQL execution over a tiny in-memory project, with no remote server.
const schema = buildSchema(`
  type Query { project(key: String!): Project }
  type Project { name: String!, issues(limit: Int!): [Issue!]! }
  type Issue { title: String!, assignee: Person }
  type Person { name: String! }
`);
const issues = [
  { title: 'Map export', assignee: { name: 'Ada' } },
  { title: 'Sort by date', assignee: null },
  { title: 'Avatar upload', assignee: { name: 'Joan' } },
];

export function runSelection(limit: number, assignees: boolean, fail: boolean) {
  const source =
    '{ project(key: "TF") { name issues(limit: ' +
    limit +
    ') { title' +
    (assignees ? ' assignee { name }' : '') +
    ' } } }';
  const calls: { name: string; path: string; result: string }[] = [];
  const result = graphqlSync({
    schema,
    source,
    rootValue: { project: { name: 'Taskforge', issues: () => issues.slice(0, limit) } },
    fieldResolver: (parent, args, context, info) => {
      const path = responsePathAsArray(info.path).join('.');
      const name = info.parentType.name + '.' + info.fieldName;
      if (fail && path === 'project.issues.0.assignee.name') {
        calls.push({ name, path, result: 'error' });
        throw new Error('Directory unavailable');
      }
      const v = defaultFieldResolver(parent, args, context, info);
      calls.push({
        name,
        path,
        result:
          v === null
            ? 'null'
            : Array.isArray(v)
              ? String(v.length) + ' × Issue'
              : typeof v === 'object'
                ? String(info.returnType)
                : String(v),
      });
      return v;
    },
  });
  return { source, calls, data: result.data, errors: result.errors?.map((e) => e.path?.join('.')) ?? [] };
}
