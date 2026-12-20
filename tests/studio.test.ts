import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCurriculum, type TaskItem } from '../server/content';
import { runJob } from '../server/runner';
import { cacheObserver } from '../shared/cache-trace';
import type { TraceBatch, TraceStep, RunTrace } from '../shared/trace';
import { changedSlot, firstChange, joinSlots, mainStep, mentorQuestion } from '../web/src/traceLogic';
import { boardColumns } from '../web/src/boardPicture';
import { fileLabel, findMarkers } from '../web/src/markers';
import { editable, lineDiff, overlay, updateVersions, type Snapshot } from '../web/src/logbook';

test('Marker navigation ignores status values and provided files, and explains bare placeholders', () => {
  const files = {
    'a.ts': "const status = 'TODO';\nexport async function save() {\n // TODO\n}\nthrow Error('TODO: validate')",
    'b.tsx': 'return <p>TODO: open the board</p>;',
    'schema.ts': '  # TODO: Issue\n  enum IssueStatus { TODO DONE }',
    'playground.ts': '// TODO',
    'web/preview.tsx': '// TODO',
    'kit.ts': '// TODO',
    'unrelated.ts': '// TODO',
  };
  assert.deepEqual(findMarkers(files, Object.keys(files).slice(0, -1), new Set(['kit.ts'])), [
    { file: 'a.ts', line: 3, description: 'save' },
    { file: 'a.ts', line: 5, description: 'validate' },
    { file: 'b.tsx', line: 1, description: 'open the board' },
    { file: 'schema.ts', line: 1, description: 'Issue' },
  ]);
  const paths = ['server/graphql/schema/index.ts', 'server/graphql/resolvers/index.ts', 'web/a.ts'];
  assert.deepEqual(
    paths.map((file) => fileLabel(file, paths)),
    ['schema/index.ts', 'resolvers/index.ts', 'a.ts'],
  );
});

test('Comparisons keep the current playground, locked files and current file set', () => {
  const files = { 'file.ts': 'draft', 'kit.ts': 'given', 'playground.ts': 'current input' };
  const previous = { 'file.ts': 'saved', 'kit.ts': 'altered', 'playground.ts': 'other input', 'retired.ts': 'deleted' };
  const locked = new Set(['kit.ts']);
  assert.deepEqual(overlay(files, previous, locked, true), { ...files, 'file.ts': 'saved' });
  assert.deepEqual(editable(overlay(files, previous, locked), locked), {
    'file.ts': 'saved',
    'playground.ts': 'other input',
  });
  assert.equal(files['file.ts'], 'draft');
});

test('History deduplicates repeated runs and trims only unpinned versions', () => {
  const item = (i: number, pinned = false): Snapshot => ({
    id: String(i),
    at: i,
    pinned,
    label: 'Run',
    files: { a: String(i) },
  });
  let history = [item(0, true)];
  for (let i = 1; i < 15; i++) history = updateVersions(history, item(i));
  assert.deepEqual(
    updateVersions(history, item(14)).map((v) => v.at),
    [14, 13, 12, 11, 10, 0],
  );
  assert.equal(history.at(-1)?.pinned, true);
});

test('Both sides of a diff survive repeated lines, CRLF, generated files and blank final lines', () => {
  for (const [a, b] of [
    ['a\nb', 'a\r\na\r\nb\r\n'],
    ['', ''],
    ['A\nB\nA\nA', 'A\nA\nB'],
    ['123\n'.repeat(1300), 'abc\n'.repeat(1300)],
  ]) {
    const diff = lineDiff(a, b);
    assert.equal(
      diff
        .filter((d) => d.before)
        .map((d) => d.text)
        .join('\n'),
      a,
    );
    assert.equal(
      diff
        .filter((d) => d.after)
        .map((d) => d.text)
        .join('\n'),
      b.replaceAll('\r\n', '\n'),
    );
  }
});

const ada = { key: 'K1', label: 'Ada' },
  bob = { key: 'K2', label: 'Bob' },
  blank = { key: 'null', label: 'null' };
const batch: TraceBatch = { size: 2, count: 2, requested: [bob, ada], rows: [ada, bob], returned: [ada, bob] };

test('Only known public batches judge identity. Missing keys, partial captures and counts are distinct.', () => {
  assert.deepEqual(
    joinSlots(batch).map((x) => x.matches),
    [undefined, undefined],
  );
  assert.deepEqual(
    joinSlots(batch, true).map((x) => x.matches),
    [false, false],
  );
  const absent = { ...batch, rows: [ada], returned: [blank, ada] };
  assert.deepEqual(
    joinSlots(absent, true).map((x) => x.matches),
    [true, true],
  );
  assert.equal(joinSlots({ ...absent, size: 35 }, true)[0].matches, undefined);
  const values = {
    ...absent,
    values: true,
    rows: [{ ...ada, count: 3 }],
    returned: [
      { key: 'count', label: '0' },
      { key: 'count', label: '3' },
    ],
  };
  assert.deepEqual(
    joinSlots(values, true).map((x) => [x.expected, x.matches]),
    [
      ['0', true],
      ['3', true],
    ],
  );
});

test('Trace delta skips query return order, reports the first changed slot before the response', () => {
  const req: TraceStep = { id: 1, layer: 'request', title: 'Request', request: 1, state: 'ok' };
  const step: TraceStep = { id: 2, layer: 'batch', title: 'Loader', request: 1, state: 'ok', batch };
  const a: RunTrace = { steps: [req, step], example: 'newsroom', trimmed: false };
  const b = structuredClone(a);
  b.steps[1].batch!.rows.reverse();
  assert.equal(firstChange(a, b), undefined);
  b.steps[0].result = 'Changed';
  b.steps[1].batch!.returned.reverse();
  const change = firstChange(a, b)!;
  assert.equal(change.index, 1);
  assert.deepEqual(changedSlot(change.prev, change.next), { slot: 1, from: 'Ada', to: 'Bob' });
  assert.equal(mainStep(a), step);
  assert.match(mentorQuestion(step, a), /Slot 1 expected Bob/);
  const logs: RunTrace = { steps: [{ ...step, batch: undefined, layer: 'console', logIndex: 0 }], trimmed: false };
  assert.equal(firstChange(logs, logs, [{ text: 'one' }], [{ text: 'two' }])?.index, 0);
});

test('Cache history shows status and sizes, without argument strings, IDs, credentials or text values', () => {
  const watch = cacheObserver(2);
  const id = 'Issue:private-id';
  const raw = {
    ROOT_QUERY: { 'issues({"owner":"private-arg"})': [{ __ref: id }], issue: { __ref: id } },
    [id]: {
      id: 'private-id',
      status: 'TODO',
      title: 'private title',
      issueCount: 7,
      password: 'private',
      accessToken: 'secret',
      email: 'mail',
    },
  };
  const first = watch(raw)!;
  assert.equal(first.records, 2);
  assert.doesNotMatch(JSON.stringify(first), /private|secret|email|accessToken|password|mail/);
  assert.equal(watch(raw), undefined);
  raw[id].status = 'DONE';
  assert.deepEqual(watch(raw)!.changes, [{ record: 'Issue 1', field: 'status', before: 'TODO', after: 'DONE' }]);
  const evictions = watch({})!;
  assert.ok(evictions.changes.every((c) => c.after === undefined));
  assert.equal(
    watch(Object.fromEntries(Array.from({ length: 180 }, (_, i) => ['Issue:' + i, { status: 'OPEN' }])))!.limited,
    true,
  );
});

const curriculum = loadCurriculum();
const activity = (key: string) => curriculum.byKey.get(key) as TaskItem;
function run(key: string, reference = false) {
  const item = activity(key);
  return runJob({
    mode: 'run',
    playgroundKey: key,
    env: 'node',
    db: item.db,
    files: { ...item.starter, ...(reference ? item.solution : {}) },
  });
}

test('The opening board follows learner code and only whitelisted sample labels reach the picture', async () => {
  const key = 'm00/d1-warmup';
  const missing = await run(key);
  assert.equal(missing.ok, false);
  assert.ok(missing.trace?.board);
  assert.equal(boardColumns(missing.trace.board).ok, false);
  const finished = await run(key, true);
  assert.equal(finished.ok, true);
  assert.equal(boardColumns(finished.trace!.board!).ok, true);
  const modified = await runJob({
    mode: 'run',
    playgroundKey: key,
    env: 'node',
    db: false,
    files: {
      'playground.ts':
        "const a=[{id:'private-id',title:'private title',priority:'HIGH',status:'TODO'}];console.log('Input',a);a.push(a[0]);console.log('Result',{TODO:[a[0]],IN_PROGRESS:[],IN_REVIEW:[],DONE:[]})",
    },
  });
  assert.equal(modified.trace?.board?.result?.changed, true);
  assert.doesNotMatch(JSON.stringify(modified.trace), /private/);
  assert.equal(boardColumns(modified.trace!.board!).ok, false);
});

test('DataLoader observation is bounded, masks values and runs the batch once', async () => {
  const out = await runJob({
    mode: 'run',
    playgroundKey: 'probe',
    env: 'node',
    db: false,
    files: {
      'playground.ts': `import DataLoader from 'dataloader';
      let count=0;
      const loader=new DataLoader(async ids=>{count++; return ids.map(i=>({_id:i}))});
      await Promise.all([loader.load('private-1'),loader.load('private-2')]);
      console.log('ran',count);
      for(let i=0;i<235;i++) console.log(i);`,
    },
  });
  assert.ok(out.ok);
  assert.match(out.logs[0].text, /ran 1/);
  assert.equal(out.trace?.steps.filter((s) => s.layer === 'batch').length, 1);
  assert.doesNotMatch(JSON.stringify(out.trace), /private-/);
  assert.equal(out.trace?.steps[0].batch?.size, 2);
  assert.ok(out.trace!.steps.length <= 220);
  assert.equal(out.trace?.trimmed, true);
});

test('Neither normal internal runs nor hidden tests return public replay data', async () => {
  const item = activity('m00/d1-warmup');
  const files = { ...item.starter, ...item.solution };
  const internal = await runJob({ mode: 'run', env: 'node', db: false, files });
  const tests = await runJob({
    mode: 'test',
    playgroundKey: item.key,
    env: 'node',
    db: false,
    files,
    tests: item.tests,
  });
  assert.equal(internal.ok, true);
  assert.equal(tests.ok, true);
  assert.equal(internal.trace, undefined);
  assert.equal(tests.trace, undefined);
});

test('Wrong bylines replay points at the loader and the corrected run preserves identity and query budget', async () => {
  const key = 'm09/b1-wrong-bylines';
  const starter = await run(key);
  assert.ok(starter.ok, starter.crashed?.message);
  const trace = starter.trace!;
  const first = mainStep(trace);
  assert.equal(first.layer, 'batch');
  assert.equal(first.source?.file, 'loaders.ts');
  assert.equal(joinSlots(first.batch!, true)[0].matches, false);
  assert.deepEqual(
    trace.steps.filter((s) => s.layer === 'request').map((s) => s.label),
    ['Three healthy articles', 'After removing a reviewer', 'With a new article'],
  );
  const good = await run(key, true);
  assert.ok(good.ok, good.crashed?.message);
  assert.ok(
    good.trace!.steps.filter((s) => s.batch).every((s) => joinSlots(s.batch!, true).every((x) => x.matches !== false)),
  );
  assert.equal(good.logs.filter((l) => l.text.includes('queries: 3')).length, 3);
});
