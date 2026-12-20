import assert from 'node:assert/strict';
import type { Page } from 'playwright';
import { validProfileId } from '../../shared/profiles.js';

/** Run after the first warm-up, where the original already contains a solution and a lesson note. */
export async function checkProfiles(original: Page) {
  const tab = await original.context().newPage();
  tab.setDefaultTimeout(12000);
  const errors: string[] = [];
  tab.on('pageerror', (e) => errors.push(e.message));
  const json = async (path: string) => {
    const response = await tab.request.get(path);
    assert.ok(response.ok(), path);
    return response.json();
  };
  const item = '/api/items/m00/d1-warmup';
  const route = '**' + item + '/save';
  const name = tab.locator('#profile-name');
  const apply = tab.locator('.save-actions .primary');
  const open = tab.locator('.profiles-trigger');
  try {
    await tab.goto('/learn/m00/d1-warmup?profile=main');
    const before = await json('/api/progress/export');
    assert.ok(before.summary.done > 0);
    assert.ok((await json(item)).solutionAvailable);
    await tab.route(route, (r) => r.fulfill({ status: 503, json: { error: 'Please retry this save' } }));
    await tab.locator('.cm-host .cm-content').click();
    await tab.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home');
    await tab.keyboard.type('// keep this draft');
    await tab.keyboard.press('Enter');
    await open.click();
    await tab.locator('.profile-add').click();
    await name.fill('   original ');
    assert.equal(await apply.isDisabled(), true);
    await name.fill('Second pass');
    await apply.click();
    await tab.locator('.save-profiles .profile-error').filter({ hasText: 'Please retry this save' }).waitFor();
    assert.equal((await json('/api/profiles')).length, 1);
    await tab.unroute(route);
    await apply.click();
    await tab.waitForURL(/\/\?profile=[a-f0-9-]+$/);
    await tab.waitForSelector('.start-fresh');
    const id = new URL(tab.url()).searchParams.get('profile')!;
    assert.ok(validProfileId(id) && id !== 'main');
    assert.equal(
      new URL(await tab.locator('.resume-row a').evaluate((a: HTMLAnchorElement) => a.href)).searchParams.get(
        'profile',
      ),
      id,
    );
    const root = '/p/' + id;
    assert.match((await json(item)).files['board.ts'], /keep this draft/);
    assert.equal((await json(root + '/api/progress/export')).summary.done, 0);
    const fresh = await json(root + item);
    assert.equal(fresh.attempts, 0);
    assert.equal(fresh.solutionAvailable, false);
    assert.doesNotMatch(fresh.files['board.ts'], /keep this draft/);
    assert.equal((await json(root + '/api/curriculum')).settings.unlockAll, false);
    assert.equal((await tab.request.get('/p/unknown/api/curriculum')).status(), 404);
    assert.equal(
      (
        await tab.request.post('/p/unknown' + item + '/save', { data: { files: { 'board.ts': 'wrong save' } } })
      ).status(),
      404,
    );

    // A second tab in the same browser still belongs to main, even after a reload.
    await original.reload();
    await original.locator('.profiles-trigger').waitFor();
    assert.match((await original.locator('.profiles-trigger').getAttribute('title')) ?? '', /Original/);
    assert.equal((await json('/api/progress/export')).summary.done, before.summary.done);
    await tab.locator('.resume-row a').click();
    await tab.waitForSelector('.lesson-page');
    // The note created in navigation() belongs to section two. The layout
    // sweep can move the bookmark, so compare the exact same section.
    const section = tab.locator('.part-track button:nth-child(2)');
    await section.click();
    await tab.locator('button[title="My note"]').click();
    const note = tab.locator('.reader-note textarea');
    assert.equal(await note.inputValue(), '');
    await note.fill('Fresh notes');
    await tab.locator('.brand').click();
    await tab.locator('.start-fresh').click();
    await tab.locator('#profile-name:enabled').waitFor();
    assert.equal(await name.inputValue(), 'Profile 3');
    await tab.keyboard.press('Escape');
    await tab.locator('.save-row.current .rename-save').click();
    await name.fill('Second review');
    await apply.click();
    await tab.waitForSelector('.save-row.current .save-name');
    assert.equal(await tab.locator('.save-row.current .save-name b').innerText(), 'Second review');
    await tab.locator('.save-row:not(.current) .open-save').click();
    await tab.waitForURL('**/?profile=main');
    await tab.waitForSelector('.start-fresh');
    await tab.goto('/learn/m00/l1-welcome');
    await section.waitFor();
    const sections = tab.locator('button[title="Read in sections"]');
    if (await sections.isVisible()) await sections.click();
    await section.click();
    await tab.locator('button[title="My note"]').click();
    assert.equal(await note.inputValue(), 'Only this browser');
    await open.click();
    await tab.locator('.save-row:not(.current) .open-save').click();
    await tab.waitForURL('**/?profile=' + id);
    await tab.locator('.resume-row a').click();
    await tab.waitForSelector('.part-track button:nth-child(2)[aria-current=step]');
    await tab.locator('button[title="My note"]').click();
    assert.equal(await note.inputValue(), 'Fresh notes');
    assert.deepEqual(errors, []);
    console.log('OK   fresh profile, failed save and retry, two tabs, rename, notes, drafts, export and return');
  } finally {
    await tab.close();
  }
}
