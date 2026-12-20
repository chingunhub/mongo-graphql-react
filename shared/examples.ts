/** Plain labels only. The index never evaluates a lesson, executes a query or marks it visited. */
export type Example = { title: string; type: 'lab' | 'walkthrough' | 'query'; kind: string };

export interface PracticeExample {
  key: string;
  number: number;
  source: string;
  question: string;
  title: string;
}

const labNames: Record<string, string> = {
  'stack-map': 'The full stack in motion',
  'batch-bench': 'Repair a shuffled DataLoader batch',
  'seat-race': 'Two customers, one seat',
  'catalogue-lab': 'Pass a reference between subgraphs',
  'portal-lab': 'Find the correct customer account',
  'selection-lab': 'Watch GraphQL resolve your selection',
  objectid: 'Read the bytes of an ObjectId',
  nullability: 'Follow a null through the result',
  cache: 'Find an object in the Apollo cache',
  'tenant-cache': 'Switch tenants without sharing a cache',
  'delivery-lab': 'Stop a worker before acknowledgement',
  'blast-radius': 'Trace a change through the dependency graph',
  'dual-write': 'Crash between two writes',
  'retry-lab': 'Spend a retry budget',
  'loader-lab': 'Count the queries for one page',
  'optimistic-lab': 'Roll back an optimistic update',
  'pace-lab': 'Plan a week of practice',
  'cursor-lab': 'Track rows between two page requests',
  'element-lab': 'Match two conditions in one array element',
  'trace-desk': 'Restore a missing activity',
  'audience-lab': 'Publish to the right listeners',
  'ui-test': 'Catch a test that runs before its data',
};

export function exampleBlocks(body: string) {
  const list: (Example & { source: string })[] = [];
  let heading = '';
  let section: { code: string[]; tag: string; meta: string; fence: string } | undefined;
  for (const line of body.split(/\r?\n/)) {
    if (!section) {
      const head = line.match(/^ {0,3}#{1,4}\s+(.+)/);
      if (head) heading = head[1].replace(/[`*]/g, '').trim();
      const start = line.match(/^ {0,3}(`{3,}|~{3,})\s*([\w-]*)\s*(.*)$/);
      if (start) section = { fence: start[1], tag: start[2], meta: start[3].split(/\s/)[0], code: [] };
      continue;
    }
    const { fence, tag, meta, code } = section;
    if (!line.trim().startsWith(fence) || ![...line.trim()].every((c) => c === fence[0])) {
      code.push(line);
      continue;
    }
    section = undefined;
    const source = [fence + tag + (meta ? ' ' + meta : ''), ...code, fence].join('\n');
    const src = code.join(' ').trim();
    if (tag === 'viz') {
      const name =
        meta === 'document-lab'
          ? /hooks|middleware/.test(src)
            ? 'Step through a save hook'
            : 'Cast and validate a document'
          : labNames[meta];
      list.push({ kind: meta, title: name || heading || meta, type: 'lab', source });
    } else if (/^viz-(tree|sequence|pipeline|flow)$/.test(tag)) {
      const title = src.match(/^\{\s*['"]?title['"]?\s*:\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')/);
      const label = src.match(/\blabel\s*:\s*['"]([^'"]+)['"]/);
      const name = (title?.[1] || title?.[2] || heading || label?.[1] || tag.slice(4)).replace(/\\(['"])/g, '$1');
      list.push({ kind: tag.slice(4), title: name, type: 'walkthrough', source });
    } else if (tag === 'graphql-try') {
      const first = src.match(/\{\s*(\w+)/)?.[1];
      list.push({ kind: tag, title: heading || 'GraphQL · ' + (first || 'Try a query'), type: 'query', source });
    }
  }
  return list;
}

export function examplesIn(body: string): Example[] {
  return exampleBlocks(body).map(({ title, kind, type }) => ({ title, kind, type }));
}
