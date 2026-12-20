import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { ORIGINAL, profileKey, profileUrl, validProfileId } from '../shared/profiles.js';

const base = realpathSync(tmpdir());
const dir = mkdtempSync(join(base, 'forge-profiles-'));
process.env.FORGE_DATA = dir;
const { findProfile, listProfiles, renameProfile, withProfile, profileDirectory, scopedKey, scopedUrl, ProfileError } =
  await import('../server/profiles.js');
const { freshProfile, flushAll, getProgress, itemProgress, saveProgress } = await import('../server/progress.js');
const { loadThread, writeThread, removeAllThreads } = await import('../server/mentor/threads.js');
const { projectKey, projectDatabase, readyPort } = await import('../server/profile-projects.js');
const { emptyProgress, createProgressStore } = await import('../server/progress-store.js');
const { databaseName } = await import('../server/paths.js');

after(() => {
  flushAll();
  if (dirname(realpathSync(dir)) === base && dir.startsWith(join(base, 'forge-profiles-'))) {
    rmSync(dir, { recursive: true, force: true });
  }
});

const stamp = '2026-12-19T12:00:00.000Z';
const warmup = 'm00/d1-warmup';
const original = findProfile(ORIGINAL)!;
const progressFile = join(dir, 'progress.json');
const legacy = emptyProgress();
legacy.lessons['m00/l1-welcome'] = { doneAt: stamp };
legacy.workspaces.taskforge = { files: { 'server/index.ts': '// saved project' }, updatedAt: stamp };
legacy.lastVisited = warmup;
legacy.settings = { unlockAll: true, language: 'mn', mentor: { provider: 'openai', model: 'example' } };
legacy.review.entries[warmup] = { stage: 2, due: stamp, at: stamp };
writeFileSync(progressFile, JSON.stringify(legacy, null, 1));

test('the original keeps its paths and browser keys, a fresh save starts locked with no work or history', () => {
  assert.equal(profileDirectory(), dir);
  assert.equal(scopedUrl('/api/items'), '/api/items');
  assert.equal(scopedKey('notes'), 'notes');
  assert.deepEqual(getProgress(), legacy);
  const first = freshProfile('  First   review  ');
  assert.equal(first.name, 'First review');
  assert.deepEqual(JSON.parse(readFileSync(progressFile, 'utf8')), legacy);
  withProfile(first, () => {
    assert.equal(profileDirectory(), join(dir, 'profiles', first.id));
    assert.equal(scopedUrl('/api/items'), '/p/' + first.id + '/api/items');
    assert.notEqual(scopedKey('notes'), 'notes');
    const empty = emptyProgress();
    empty.settings = { ...legacy.settings, unlockAll: false };
    assert.deepEqual(getProgress(), empty);
    assert.deepEqual(createProgressStore(profileDirectory()).get(), empty);
    getProgress().settings.mentor!.model = 'second model';
  });
  assert.equal(getProgress().settings.mentor?.model, 'example');
});

test('nested requests, delayed graders and mentor threads stay in their originating saves', async () => {
  const profiles = [original, freshProfile('Retake'), freshProfile('Study group')];
  const save = (index: number) =>
    withProfile(profiles[index], async () => {
      const text = 'draft ' + index;
      itemProgress(warmup).files = { 'board.ts': text };
      await delay(8 * (profiles.length - index));
      assert.equal(loadThread('openai', warmup), null);
      writeThread({
        provider: 'openai',
        scope: warmup,
        model: null,
        display: [{ role: 'user', text }],
        lastNote: '',
        lastItem: warmup,
        state: null,
      });
      itemProgress(warmup).attempts = index + 1;
      saveProgress();
    });
  await Promise.all(profiles.map((_, i) => save(i)));
  flushAll();
  withProfile(profiles[1], removeAllThreads);
  profiles.forEach((profile, index) =>
    withProfile(profile, () => {
      const persisted = createProgressStore(profileDirectory()).get();
      assert.equal(persisted.items[warmup].files?.['board.ts'], 'draft ' + index);
      assert.equal(persisted.items[warmup].attempts, index + 1);
      assert.equal(loadThread('openai', warmup)?.display[0].text, index === 1 ? undefined : 'draft ' + index);
    }),
  );
});

test('renaming preserves IDs, database names, drafts and browser keys and rejects ambiguous names', () => {
  const before = freshProfile('Туршилт');
  withProfile(before, () => {
    itemProgress(warmup).attempts = 7;
  });
  const after = renameProfile(before.id, 'Cafe\u0301');
  assert.equal(after.name, 'Café');
  assert.deepEqual(findProfile(before.id), after);
  assert.equal(
    withProfile(after, () => itemProgress(warmup).attempts),
    7,
  );
  assert.equal(profileKey(before.id, 'notes'), profileKey(after.id, 'notes'));
  assert.equal(renameProfile(ORIGINAL, 'Week one').id, ORIGINAL);
  assert.equal(listProfiles()[0].name, 'Week one');
  for (const name of [null, 5, ' ', 'x'.repeat(43), 'name\u0000', '\u202eforged']) {
    assert.throws(
      () => freshProfile(name),
      (e) => e instanceof ProfileError && e.status === 400,
    );
  }
  assert.throws(
    () => freshProfile('  CAFÉ '),
    (e) => e instanceof ProfileError && e.status === 409,
  );
  assert.throws(() => renameProfile(after.id, 'week ONE'), ProfileError);
  assert.throws(() => renameProfile(randomUUID(), 'Unknown'), ProfileError);
});

test('bad IDs and missing files cannot silently fall back to the original or zero a save', () => {
  for (const id of ['', '..', 'main/', 'user', '../main', 'a/b', '%2e%2e', 'main?x']) {
    assert.equal(validProfileId(id), false);
    assert.equal(findProfile(id), undefined);
    assert.equal(profileUrl(id, '/api/items'), '/p/unknown/api/items');
  }
  const missing = { id: randomUUID(), name: 'Unavailable', created: stamp };
  const path = join(dir, 'profiles', missing.id);
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, 'profile.json'), JSON.stringify(missing));
  assert.throws(() => withProfile(missing, getProgress), /no valid backup/);
  flushAll();
  assert.equal(existsSync(join(path, 'progress.json')), false);
  assert.ok(getProgress().lessons['m00/l1-welcome']);
});

test('learner projects have independent databases and ports, the shared lesson demo stays shared', () => {
  const profiles = [original, freshProfile('One'), freshProfile('Two')];
  const keys = profiles.map((p) => withProfile(p, () => projectKey('mine')));
  const dbs = profiles.map((p) => withProfile(p, () => projectDatabase('mine', 'taskforge_mine')));
  assert.equal(new Set(keys).size, 3);
  assert.equal(new Set(dbs).size, 3);
  assert.equal(dbs[0], databaseName('taskforge_mine'));
  for (const p of profiles) {
    assert.equal(
      withProfile(p, () => projectDatabase('reference', 'demo')),
      databaseName('demo'),
    );
    assert.equal(
      withProfile(p, () => projectKey('reference')),
      'reference',
    );
  }
  assert.equal(readyPort('[boot] ready http://localhost:48412/', '[boot] ready '), 48412);
  assert.equal(readyPort('[relaydesk] ready http://127.0.0.1:51122/', '[relaydesk] ready '), 51122);
  assert.equal(readyPort('[boot] ready http://example.com:3100/', '[boot] ready '), undefined);
  assert.equal(readyPort('unrelated line', '[boot] ready '), undefined);
});
