import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCurriculum } from '../server/content';
import { examplesIn } from '../shared/examples';
import { pagesFor, suggested } from '../web/src/study';
import { casePairs, readCase } from '../web/src/cases/catalog';
import { dueCase, firstFork, rememberAttempt } from '../web/src/cases/model';

const course = loadCurriculum();
const compact = (s: string) => s.replace(/\s+/g, ' ').trim();

test('Headings, nested examples and quiz-like code stay inside their fence', () => {
  const source = [
    '## Start',
    'A paragraph before the long sample.',
    '````md',
    '## Fake heading',
    '```viz-flow',
    '{}',
    '```',
    '````',
    '~~~ts',
    '## Code only',
    '~~~',
    '## Next',
    '```viz seat-race',
    '{}',
    '```',
  ].join('\n');
  const pages = pagesFor(source);
  assert.deepEqual(
    pages.map((p) => p.title),
    ['Start', 'Next'],
  );
  assert.deepEqual(
    examplesIn(source).map((x) => x.kind),
    ['seat-race'],
  );
  assert.deepEqual(
    pages.map((p) => p.interactive),
    [false, true],
  );
  assert.equal(compact(pages.map((p) => p.text).join(' ')), compact(source));
});

for (const lang of ['en', 'mn'] as const) {
  test(lang + ' reader preserves every lesson and search target, with distinct note headings', () => {
    let total = 0,
      count = 0;
    const data = lang === 'en' ? course : loadCurriculum(lang);
    for (const item of data.byKey.values()) {
      if (item.kind !== 'lesson') continue;
      const pages = pagesFor(item.body, item.minutes, lang === 'mn' ? 'Тойм' : 'Overview');
      assert.ok(pages.length >= 1);
      assert.equal(compact(pages.map((p) => p.text).join(' ')), compact(item.body), item.key);
      assert.equal(new Set(pages.map((p) => p.title)).size, pages.length, item.key);
      const examples = examplesIn(item.body);
      const parts = pages.flatMap((p) => examplesIn(p.text));
      assert.deepEqual(
        parts.map((x) => x.kind),
        examples.map((x) => x.kind),
        item.key,
      );
      assert.ok(examples.length || item.body.includes('```checkpoint'), item.key);
      assert.ok(pages.every((p) => p.minutes >= 1 && p.text.trim().length > 0));
      count++;
      total += parts.length;
    }
    assert.equal(count, 62);
    assert.equal(total, 123);
  });
}

test('A search topic stays in its own stage. A locked build never becomes Continue.', () => {
  const data = structuredClone({ modules: course.modules, settings: { unlockAll: false }, lastVisited: '' });
  const items = data.modules.flatMap((m) => m.items);
  const idx = items.findIndex((i) => i.key === 'm16/l1-concurrency');
  assert.notEqual(idx, -1);
  assert.equal(suggested(data).current.key, 'm00/l1-welcome');
  data.lastVisited = items[idx].key;
  assert.equal(suggested(data).current.key, data.lastVisited);
  Object.assign(items[idx], { done: true });
  Object.assign(items[idx + 1], { locked: true });
  assert.equal(suggested(data).current.key, items[idx + 2].key);
  for (const item of items) Object.assign(item, { done: true, status: 'passed' });
  assert.equal(suggested(data).finished, true);
});

test('Every module has two different cases with a real first change in the evidence', () => {
  assert.equal(casePairs.length, course.modules.length);
  for (const mod of course.modules) {
    for (const lang of ['en', 'mn']) {
      const a = readCase(mod.number, 0, lang),
        b = readCase(mod.number, 1, lang);
      assert.notEqual(a.title, b.title, mod.id);
      for (const c of [a, b]) {
        assert.ok(c.goal && c.clue && c.explanation && c.rows.length >= 3, c.title);
        const fork = firstFork(c);
        assert.ok(fork >= 0, c.title);
        assert.ok(c.rows.slice(0, fork).every((r) => r[2] === undefined || r[2] === r[1]));
        assert.notEqual(c.rows[fork][1], c.rows[fork][2]);
      }
      if (lang === 'mn' && mod.stage === 1) assert.notEqual(a.title, readCase(mod.number, 0, 'en').title);
    }
  }
});

test('A hint resets spacing and next time uses the other situation', () => {
  const day = 86400000;
  const a = rememberAttempt(undefined, 0, true, true, 0);
  assert.deepEqual([a.next, a.due], [1, 3 * day]);
  const b = rememberAttempt(a, 1, true, true, a.due);
  assert.deepEqual([b.next, b.due], [0, 10 * day]);
  const c = rememberAttempt(b, 0, true, true, b.due);
  assert.equal(c.due, 24 * day);
  const d = rememberAttempt(c, 1, false, true, c.due);
  assert.equal(d.due, 25 * day);
  assert.equal(d.streak, 0);
  assert.equal(dueCase({ 3: c, 4: d }, [4, 3], d.due), 3);
  assert.equal(dueCase({ 3: c }, [3], c.due - 1), undefined);
  assert.equal(rememberAttempt(c, 1, false, false, 0).due, day);
});
