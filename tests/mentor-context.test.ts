import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { EventEmitter } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Turn, Connection } from '../server/mentor/providers/types';
import { addDelta, finalTurns, type SpokenTurn } from '../shared/transcript.js';

test('overlapping Live transcripts keep each speaker together without merging later questions', () => {
  const turns: SpokenTurn[] = [];
  // Both channels emit words until the tutor pauses before the learner has finished.
  addDelta(turns, 'user', 'What is this lesson', 2600, 3600);
  addDelta(turns, 'assistant', 'It covers', 3600, 3800);
  addDelta(turns, 'user', ' about ?', 3800, 4200);
  addDelta(turns, 'assistant', ' reading', 4200, 5400);
  addDelta(turns, 'user', ' Please answer in just one', 5400, 6200);
  addDelta(turns, 'user', ' short', 6400, 6600);
  addDelta(turns, 'user', ' sentence.', 7000, 7400);
  addDelta(turns, 'assistant', ' a grid.', 7400, 8400);
  addDelta(turns, 'user', 'Next?', 8600, 9000);
  assert.deepEqual(
    finalTurns(turns).map((t) => t.text),
    ['What is this lesson about? Please answer in just one short sentence.', 'It covers reading a grid.', 'Next?'],
  );
  // A lesson change or a typed message keeps adjacent speech separate.
  addDelta(turns, 'user', 'New page', 9000, 9400, turns.length);
  turns.push({ role: 'user', text: 'typed', kind: 'typed' });
  addDelta(turns, 'user', 'Read it', 9400, 9800);
  assert.deepEqual(
    turns.slice(2).map((t) => t.text),
    ['Next?', 'New page', 'typed', 'Read it'],
  );
  addDelta(turns, 'assistant', 'Call fill', 10000, 10400);
  addDelta(turns, 'assistant', 'Rect.', 10400, 10600);
  addDelta(turns, 'assistant', 'Then check', 11000, 11400);
  turns.push({ role: 'user', text: 'Why?', kind: 'typed' });
  addDelta(turns, 'assistant', '.', 11400, 11600);
  addDelta(turns, 'assistant', 'Because', 13000, 13200);
  assert.deepEqual(
    turns.slice(-3).map((t) => t.text),
    ['Call fillRect. Then check.', 'Why?', 'Because'],
  );
});

// Import all data-owning modules only after isolating the profile. Never load a real API key.
const directory = mkdtempSync(join(tmpdir(), 'forge-mentor-test-'));
process.env.FORGE_DATA = directory;
delete process.env.FORGE_MENTOR_OPENAI_KEY;
delete process.env.FORGE_MENTOR_VOICE_MODEL;
delete process.env.FORGE_MENTOR_ANTHROPIC_KEY;
const { mountMentor } = await import('../server/mentor/routes');
const { openaiProvider } = await import('../server/mentor/providers/openai');
const { emitActivity } = await import('../server/mentor/activity');
const { loadCurriculum, taskStart } = await import('../server/content');
const { flushAll, freshProfile } = await import('../server/progress');
const { bindProfile, withProfile } = await import('../server/profiles');
const { loadThread, writeThread } = await import('../server/mentor/threads');
const cur = loadCurriculum();
const a = cur.byKey.get('m01/f1-user-model')!,
  b = cur.byKey.get('m02/f2-projects-issues')!;
const turns: Turn[] = [],
  sent: any[] = [],
  configs: any[] = [];
class Sideband extends EventEmitter {
  send(event: unknown) {
    sent.push(event);
    if ((event as { type: string }).type === 'session.close') {
      setImmediate(() => this.emit('event', { type: 'session.closed', usage: { seconds: 30 } }));
    }
  }
  close() {}
}
let sideband = new Sideband(),
  calls = 0;
const fake: Connection = {
  async listModels() {
    return ['test-model'];
  },
  conversation(model) {
    return {
      model,
      addTurn(turn) {
        turns.push(turn);
      },
      async round(sink) {
        sink.text('Look at the current item.');
        return { calls: [], usage: { cost: 0 } };
      },
      addToolResults() {},
      size: () => 100,
      save: () => ({ fake: true }),
    };
  },
  voice: {
    async create(config) {
      configs.push(config);
      return {
        session: { id: 'call-' + ++calls },
        transport: { type: 'webrtc', sdp: 'v=0\r\n' },
      } as any;
    },
    attach() {
      sideband = new Sideband();
      return sideband as any;
    },
    async hangup() {},
    async look() {
      return {} as any;
    },
    async speech() {
      return Buffer.alloc(0);
    },
  },
};
openaiProvider.connect = () => fake;
const app = express();
app.use(express.json());
bindProfile(app);
mountMentor(app, {
  curriculum: () => cur,
  taskFiles: (task) => taskStart(cur, task),
  readonlyPaths: (task) => task.readonly,
});
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((r) => server.once('listening', r));
const origin = 'http://127.0.0.1:' + (server.address() as any).port;
const post = async (path: string, body: unknown) => {
  const response = await fetch(origin + '/api/mentor/' + path, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  assert.equal(response.status, 200, text);
  return text;
};
const chat = (key: string, view?: unknown) =>
  post('chat', {
    itemKey: key,
    view,
    message: 'Where should I look?',
    provider: 'openai',
    model: 'test-model',
    effort: 'medium',
  });
const event = (type: string, rest: Record<string, unknown> = {}) => sideband.emit('event', { type, ...rest });
test.after(async () => {
  event('session.closed');
  flushAll();
  server.closeAllConnections();
  await new Promise<void>((r) => server.close(() => r()));
  rmSync(directory, { recursive: true, force: true });
});

test('voice navigation refreshes full backend context even when both tasks have the same tool set', async () => {
  await post('key', {
    provider: 'openai',
    key: 'test-only-key',
    remember: false,
  });
  await chat(a.key, { file: 'server/models/User.ts', line: 2, end: 5, panel: 'tests', notes: 'private contents' });
  assert.match(turns.at(-1)?.note ?? '', /User\.ts \(selection 2–5\).*tests/);
  assert.doesNotMatch(turns.at(-1)?.note ?? '', /private contents/);
  const started = await post('voice/session', {
    itemKey: a.key,
    sdp: 'v=0\r\n',
    nudges: false,
  });
  const { id, voiceModel } = JSON.parse(started);
  // An open call must ignore another profile reading the same project.
  const sibling = freshProfile('Other learner');
  const root = origin + '/p/' + sibling.id + '/api/mentor/';
  const messages = (url: string) =>
    fetch(url + 'thread?provider=openai&item=' + a.key, { headers: { origin } }).then((r) => r.json());
  assert.deepEqual((await messages(root)).messages, []);
  assert.equal((await fetch(root + 'voice/session?id=' + id, { headers: { origin } })).status, 404);
  const n = sent.length;
  withProfile(sibling, () => emitActivity({ type: 'open', item: b }));
  assert.equal(sent.length, n);
  assert.ok((await fetch(root + 'threads', {method: 'DELETE', headers: {origin}})).ok);
  assert.ok((await messages(origin + '/api/mentor/')).messages.length > 0);
  assert.equal(configs[0].session.model, 'gpt-live-1.2');
  assert.equal(voiceModel, configs[0].session.model);
  assert.equal(configs[0].transport.type, 'webrtc');
  const active = await (await fetch(origin + '/api/mentor/voice/session?id=' + id)).json();
  assert.equal(active.voiceModel, voiceModel);
  assert.equal(active.voiceCost, 0.0125);
  assert.equal(active.backend, configs[0].session.delegation.responses.model);
  assert.match(configs[0].session.delegation.responses.instructions, new RegExp(a.key));
  sent.length = 0;
  const view = { file: 'server/models/User.ts', line: 3, panel: 'replay', frame: 6 };
  await post('voice/event', { id, type: 'view', itemKey: b.key, view });
  assert.equal(sent.length, 0);
  await post('voice/event', { id, type: 'view', itemKey: a.key, view });
  await post('voice/event', { id, type: 'view', itemKey: a.key, view });
  assert.equal(
    sent.filter((e) => e.type === 'session.thinking.append' && e.content.includes('replay, step 6')).length,
    1,
  );
  emitActivity({ type: 'open', item: b });
  const update = sent.find((e) => e.type === 'session.update');
  assert.ok(update?.session.delegation.responses.instructions.includes(b.key));
  assert.ok(
    sent.some(
      (e) => e.type === 'response.item.create' && e.item.role === 'developer' && e.item.content.includes(b.key),
    ),
  );
});
test('voice-to-text handoff supplies the new project step, then keeps it across subsequent messages', async () => {
  event('session.input_transcript.delta', {
    delta: 'Tell me about this new step.',
    start_ms: 0,
    end_ms: 100,
  });
  event('session.output_transcript.delta', {
    delta: 'Let us examine the new model.',
    start_ms: 120,
    end_ms: 200,
  });
  event('session.usage.updated', { usage: { seconds: 20 } });
  const closed = JSON.parse(await post('voice/end', { id: 'call-' + calls }));
  assert.equal(closed.voiceCost, 0.025);
  assert.equal(loadThread('openai', 'project-taskforge')?.contextItem, a.key);
  assert.equal(loadThread('openai', 'project-taskforge')?.lastItem, b.key);
  await chat(b.key);
  assert.ok(turns.at(-1)?.context?.includes(b.key));
  assert.match(turns.at(-1)?.note ?? '', /talked with you by voice/);
  await chat(b.key);
  assert.equal(turns.at(-1)?.context, undefined);
  assert.equal(loadThread('openai', 'project-taskforge')?.contextItem, b.key);
});
test('a saved pre-fix thread with an unknown model cursor refreshes context on restore', async () => {
  const task = [...cur.byKey.values()].find((i) => i.kind === 'drill')!;
  writeThread({
    provider: 'openai',
    scope: task.key,
    model: 'test-model',
    display: [],
    lastNote: '',
    lastItem: task.key,
    state: { fake: true },
  });
  await chat(task.key);
  assert.ok(turns.at(-1)?.context?.includes(task.key));
});

test('The mentor can identify a visible walkthrough from course coordinates, without arbitrary page text', async () => {
  const { pagesFor } = await import('../shared/reading');
  const { viewNote } = await import('../server/mentor/context');
  const lesson = cur.byKey.get('m09/l1-n-plus-one')!;
  assert.equal(lesson.kind, 'lesson');
  const part = pagesFor(lesson.body).findIndex((p) => p.interactive);
  assert.ok(part >= 0);
  await chat(lesson.key, { part, example: 0, frame: 2, text: 'private contents' });
  assert.match(turns.at(-1)?.note ?? '', /Reading part.*looking at.*step 2/);
  assert.doesNotMatch(turns.at(-1)?.note ?? '', /private contents/);
  assert.equal(viewNote(lesson, { part: -1 }), '');
  assert.equal(viewNote(a, { file: 'hidden.ts', line: 10 }), '');
  assert.equal(viewNote(a, { file: '__proto__' }), '');
});
test('navigation during a backend response queues replacement context and rejects stale tools', async () => {
  await post('voice/session', {
    itemKey: a.key,
    sdp: 'v=0\r\n',
    nudges: false,
  });
  event('session.delegation.created', { delegation: { id: 'old-response' } });
  event('response.event', {
    delegation_id: 'old-response',
    event: { type: 'response.created' },
  });
  sent.length = 0;
  emitActivity({ type: 'open', item: b });
  assert.ok(
    sent.some((e) => e.type === 'session.update' && e.session.delegation.responses.instructions.includes(b.key)),
  );
  assert.ok(!sent.some((e) => e.type === 'response.item.create'));
  event('response.event', {
    delegation_id: 'old-response',
    event: {
      type: 'response.output_item.done',
      item: {
        type: 'function_call',
        call_id: 'stale-tool',
        name: 'show_code',
        arguments: JSON.stringify({ code: 'OLD_CONTEXT_SHOULD_NOT_RENDER' }),
      },
    },
  });
  event('response.event', {
    delegation_id: 'old-response',
    event: { type: 'response.completed', response: {} },
  });
  await new Promise((r) => setImmediate(r));
  const contextIndex = sent.findIndex(
    (e) => e.type === 'response.item.create' && e.item.role === 'developer' && e.item.content.includes(b.key),
  );
  const continuation = sent.findIndex((e) => e.type === 'response.create');
  assert.ok(contextIndex >= 0 && contextIndex < continuation);
  assert.ok(sent.some((e) => e.item?.call_id === 'stale-tool' && e.item.output.includes('previous item')));
  event('session.closed');
});
