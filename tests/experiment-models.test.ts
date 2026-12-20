import test from 'node:test';
import assert from 'node:assert/strict';
import { Mongoose } from 'mongoose';
import { runSelection } from '../web/src/viz/selection';
import { audience, incidents, inspect } from '../web/src/viz/incidentSamples';
import { books, matches, readNext } from '../web/src/viz/querySamples';

test('The new array and cursor labs make the counterexamples visible', () => {
  assert.deepEqual(
    books.map((b) => matches(b, 'sam', 5, false).found),
    [true, true, false],
  );
  assert.deepEqual(
    books.map((b) => matches(b, 'sam', 5, true).found),
    [false, true, false],
  );
  assert.equal(readNext('delete', 'offset').lost?._id, 6);
  assert.equal(readNext('insert', 'offset').again?._id, 7);
  for (const change of ['unchanged', 'insert', 'delete'] as const) {
    assert.equal(readNext(change, 'time').lost?._id, 6);
    assert.deepEqual(
      readNext(change, 'pair').next.map((t) => t._id),
      [6, 5, 4],
    );
  }
});

test('Incident timelines distinguish queue outage, lost acknowledgement and stale UI', () => {
  assert.deepEqual(
    incidents.map((i) => {
      const s = inspect(i, []);
      return [s.pending, s.receipt, s.visible];
    }),
    [
      [true, false, false],
      [true, true, false],
      [false, true, false],
    ],
  );
  for (const i of incidents) {
    const end = inspect(i, ['refresh', 'dispatch', 'dispatch', 'refresh']);
    assert.ok(end.complete);
    assert.equal(end.spans.filter((s) => ['Applied once', 'Receipt saved'].includes(s.summary)).length, 1);
  }
  assert.equal(inspect(incidents[1], ['refresh']).complete, false);
  assert.equal(inspect(incidents[2], ['refresh']).complete, true);
});

test('The audience gate honors the server tenant even for listeners without region preferences', () => {
  assert.deepEqual(
    audience('North', 'East', 'region')
      .filter((l) => l.leaked)
      .map((l) => l.name),
    ['Ren'],
  );
  assert.deepEqual(
    audience('North', 'West', 'both')
      .filter((l) => l.delivered)
      .map((l) => l.name),
    ['Kai'],
  );
  for (const tenant of ['North', 'South'] as const)
    for (const area of ['East', 'West'] as const) {
      const events = audience(tenant, area, 'both');
      assert.ok(events.some((l) => l.delivered));
      assert.ok(!events.some((l) => l.leaked));
      for (const l of events) assert.equal(l.delivered, l.tenant === tenant && (!l.area || l.area === area));
    }
});
import {
  batchCases,
  checkBatch,
  bookReference,
  bookWrite,
  identify,
  sellSeat,
  type AgentId,
} from '../web/src/viz/experimentModels';

test('All six seat schedules keep one owner under conditional writes', () => {
  for (const schedule of ['AABB', 'ABAB', 'ABBA', 'BBAA', 'BABA', 'BAAB']) {
    const turns = Array.from(schedule) as AgentId[];
    const unsafe = sellSeat(turns, false);
    const safe = sellSeat(turns, true);
    assert.equal(unsafe.done, true);
    assert.equal(safe.done, true);
    assert.equal(unsafe.receipts.length, turns[0] === turns[1] ? 1 : 2);
    assert.equal(unsafe.owner, unsafe.receipts.at(-1));
    assert.deepEqual(safe.receipts, [turns[0] === turns[1] ? turns[0] : turns[2]]);
    assert.equal(safe.owner, safe.receipts[0]);
    assert.equal(safe.visitors[safe.owner!], 'confirmed');
  }
});

test('Reordering, missing keys and repeated keys have separate outcomes', () => {
  for (const [i, scene] of batchCases.entries()) {
    const raw = checkBatch(scene, scene.rows);
    assert.equal(raw.status, i === 0 ? 'order' : 'length');
    const correct = scene.keys.map((key) => (scene.rows.includes(key) ? key : 'null'));
    const fixed = checkBatch(scene, correct);
    assert.equal(fixed.status, 'correct');
    assert.equal(fixed.problem, -1);
    assert.equal(checkBatch(scene, [...correct, 'null']).status, 'length');
    assert.equal(checkBatch(scene, [...correct].fill('', 0, 1)).status, 'length');
  }
  assert.deepEqual(
    checkBatch(batchCases[2], []).slots.map((s) => s.expected),
    ['p3', 'p2', 'p3', 'null'],
  );
});

test('Model of a write agrees with the installed Mongoose caster and validators', async () => {
  const m = new Mongoose();
  const Book = m.model(
    'Probe',
    new m.Schema({
      title: { type: String, trim: true, required: true },
      pages: { type: Number, required: true, min: 1 },
    }),
  );
  for (const title of [' A day  off ', ' '])
    for (const pages of ['zero', '0', '', '-1', ' ', ' 4 ', '2.5', '0xA', '1e600', 'Infinity']) {
      const doc = new Book({ title, pages });
      const error = await doc.validate().then(
        () => undefined,
        (e) => e,
      );
      const actual = bookWrite('save', title, pages, false);
      assert.equal(actual.title, doc.title);
      assert.equal(actual.castFailed, error?.errors.pages?.name === 'CastError');
      if (!actual.castFailed) assert.equal(actual.pages, doc.pages);
      assert.equal(!!actual.written, !error, 'pages=' + pages);
      assert.equal(actual.slug, undefined);
    }
  assert.equal(bookWrite('save', ' A day  off ', '8', false, true).slug, 'a-day-off');
  assert.equal(bookWrite('insertMany', ' A day  off ', '8', false, true).slug, undefined);
  assert.equal(bookWrite('updateOne', 'A', '0', false, true).written?.pages, 0);
  assert.equal(bookWrite('updateOne', 'A', '0', true, true).written, null);
  assert.equal(bookWrite('updateOne', 'A', 'ten', false, true).written, null);
});

test('The live field lab runs actual GraphQL. Nullable parent absorbs a failed required name.', () => {
  const omitted = runSelection(2, false, true);
  assert.equal(omitted.calls.length, 5);
  assert.deepEqual(omitted.errors, []);
  const withLookup = runSelection(3, true, false);
  assert.equal(withLookup.calls.filter((c) => c.name === 'Person.name').length, 2);
  const failed = runSelection(2, true, true);
  assert.deepEqual(failed.errors, ['project.issues.0.assignee.name']);
  assert.deepEqual(JSON.parse(JSON.stringify(failed.data)), {
    project: {
      name: 'Taskforge',
      issues: [
        { title: 'Map export', assignee: null },
        { title: 'Sort by date', assignee: null },
      ],
    },
  });
  assert.equal(failed.calls.length, 8);
});

test('Federation skips the catalogue without title and separates missing, incomplete and forbidden', () => {
  assert.equal(bookReference('north', false, true, 'offline').calls, 1);
  assert.equal(bookReference('north', true, true, 'online').result.book?.title, 'The Last Lighthouse');
  for (const [args, status] of [
    [['south', true, true, 'online'], 'forbidden'],
    [['north', true, false, 'online'], 'incomplete'],
    [['north', true, true, 'offline'], 'unavailable'],
    [['north', true, true, 'missing'], 'missing'],
  ] as const) {
    const state = bookReference(...args);
    assert.equal(state.status, status);
    assert.equal(state.result.book, null);
    assert.equal(state.calls, status === 'incomplete' ? 1 : 2);
  }
});

test('All 15 account and portal choices stay scoped to their owner', () => {
  for (const p of ['help', 'partners', 'none'] as const)
    for (const account of ['mara', 'nina', 'otto', 'guest', 'expired'] as const) {
      const state = identify(p, account);
      const expected =
        p === 'help' && account === 'mara'
          ? ['t1', 't4']
          : p === 'help' && account === 'nina'
            ? ['t2']
            : p === 'partners' && account === 'otto'
              ? ['t3']
              : [];
      assert.deepEqual(
        state.tickets.map((row) => row.id),
        expected,
      );
      assert.equal(!!state.owner, !!expected.length);
      assert.ok(state.tickets.every((row) => row.owner === state.owner && row.portal === p));
    }
});
