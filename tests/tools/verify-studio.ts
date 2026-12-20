// npm run verify:studio [-- --all]. Exercise the deployed build, never a
// development server, existing profile, real microphone or live tutor.
import assert from 'node:assert/strict';
import type { Page } from 'playwright';
import { loadCurriculum } from '../../server/content.js';
import { withStudio } from './studio-server.js';
import { checkVoice } from './studio-call.js';
import { checkProfiles } from './studio-profiles.js';

const course = loadCurriculum();
const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';

async function edit(page: Page, code: string) {
  const editor = page.locator('.cm-host .cm-content');
  await editor.click();
  await page.keyboard.press(modifier + '+a');
  await page.keyboard.insertText(code);
  await page.waitForFunction(() => document.querySelector('.cm-host .cm-content')?.textContent?.length);
}

async function navigation(page: Page) {
  await page.goto('/');
  await page.locator('.resume-row a').click();
  await page.waitForSelector('.lesson-page');
  await page.locator('.part-next').click();
  await page.locator('button[title="My note"]').click();
  await page.locator('.reader-note textarea').fill('Only this browser');
  await page.locator('.brand').click();
  await page.locator('.resume-row a').click();
  await page.waitForSelector('.part-track button:nth-child(2)[aria-current=step]');
  await page.locator('button[title="My note"]').click();
  assert.equal(await page.locator('.reader-note textarea').inputValue(), 'Only this browser');

  await page.goto('/learn/m23/f23-inbox');
  await page.waitForSelector('.next-build');
  assert.equal((await (await page.request.get('/api/curriculum')).json()).lastVisited, 'm00/l1-welcome');
  await page.locator('.next-build').click();
  await page.waitForURL('**/learn/m14/f14-manifest?profile=main');
  // Skipping ahead is a deliberate learner choice. The editor must initialize
  // a real draft after unlocking, including marker navigation.
  await page.goto('/learn/m06/f6-schema');
  await page.locator('.locked-screen summary').click();
  page.once('dialog', (dialog) => void dialog.accept());
  await page.locator('.locked-screen .btn').click();
  await page.locator('.jump-markers select').selectOption({ index: 6 });
  await page.waitForSelector('.file-tab.active [title$="/issue.ts"]');
  await page.waitForFunction(() =>
    document.querySelector('.cm-host .cm-activeLine')?.textContent?.includes('extend type Query'),
  );
  await page.keyboard.press(modifier + '+k');
  await page.waitForSelector('.course-finder');
  await page.keyboard.press('Escape');
  console.log('OK   bookmarks, notes, prerequisite links, file markers and search');
}

async function warmup(page: Page) {
  const task = course.byKey.get('m00/d1-warmup')!;
  assert.notEqual(task.kind, 'lesson');
  if (task.kind === 'lesson') throw Error('Expected exercise');
  await page.goto('/learn/' + task.key);
  await page.locator('.run-button').click();
  await page.waitForSelector('.first-board');
  assert.equal(await page.locator('.jump-markers option:not([disabled])').count(), 1);
  for (let attempt = 1; attempt <= 3; attempt++) {
    const response = page.waitForResponse((r) => r.url().endsWith('/submit'));
    await page.locator('.submit-button').click();
    assert.equal((await response).status(), 200);
    await page.waitForSelector('.checks');
    const saved = await (await page.request.get('/api/items/' + task.key)).json();
    assert.equal(saved.attempts, attempt);
    assert.equal(saved.solutionAvailable, attempt === 3);
  }
  await page.locator('.task-left .tab').filter({ hasText: 'Solution' }).click();
  await page.getByRole('button', { name: 'Reveal solution' }).click();
  await page.waitForSelector('.solution-file');
  await edit(page, task.solution['board.ts']);
  await page.keyboard.press(modifier + '+s');
  await page.waitForSelector('.jump-markers', { state: 'detached' });
  await page.keyboard.press(modifier + '+Enter');
  await page.waitForSelector('.first-board .board-msg.added');
  await page.keyboard.press(modifier + '+Shift+Enter');
  await page.waitForSelector('.checks .result-banner.pass');
  await page.locator('.checks .case-trigger').click();
  await page.locator('.case-row').first().click();
  await page.waitForSelector('.case-help');
  await page.reload();
  await page.waitForSelector('.cm-host .cm-content');
  assert.equal(await page.locator('.jump-markers').count(), 0);
  console.log('OK   ungraded runs, solution gate, keyboard, transfer case and saved draft');
}

async function compare(page: Page) {
  const key = 'm09/b1-wrong-bylines';
  await page.goto('/learn/' + key);
  const original = await (await page.request.get('/api/items/' + key)).json();
  const updated = original.files['loaders.ts'].replace(
    'return Author.find({ _id: { $in: ids } }).lean();',
    'const rows=await Author.find({ _id: { $in: ids } }).lean();\n      return ids.map(id=>rows.find(r=>String(r._id)===id)??null);',
  );
  assert.notEqual(updated, original.files['loaders.ts']);
  await page.locator('.run-button').click();
  await page.waitForSelector('.wire-grid');
  await edit(page, updated);
  await page.locator('.result-tabs .tab').filter({ hasText: 'Versions' }).click();
  await page.getByRole('button', { name: 'Compare runs' }).click();
  await page.waitForSelector('.replay-compare');
  assert.match(await page.locator('.replay-compare').innerText(), /Nellie Bly.*Oriana Fallaci/s);
  const saved = await (await page.request.get('/api/items/' + key)).json();
  assert.equal(saved.files['loaders.ts'].replaceAll('\r\n', '\n'), updated.replaceAll('\r\n', '\n'));
  assert.equal(saved.attempts, 0);
  console.log('OK   MongoDB replay, first difference and no graded attempts');
}

async function sweep(page: Page) {
  await page.addInitScript(() => localStorage.setItem('forge-studio-read-all', 'true'));
  let lessons = 0,
    tasks = 0;
  for (const item of course.byKey.values()) {
    try {
      await page.goto('/learn/' + item.key, { waitUntil: 'domcontentloaded' });
      if (item.kind === 'lesson') {
        await page.waitForSelector('.lesson-page');
        if (item.key === 'm06/l3-execution') await page.waitForSelector('.selection-lab');
        if (item.key === 'm10/l2-testing-components') await page.waitForSelector('.test-lab');
        lessons++;
      } else {
        await page.locator('.practice-toggle').click();
        await page.waitForSelector('.practice-example :is(.viz,.gqltry)');
        tasks++;
      }
      await page.evaluate(() => document.fonts.ready);
      for (const width of [320, 375, 768, 1000, 1280, 1440]) {
        await page.setViewportSize({ width, height: 820 });
        const errors = await page.evaluate(async () => {
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const bad = [
            ...document.querySelectorAll<HTMLElement>(
              '.reader, .reader-scroll, .reading-top, .lesson-page, .reading-part, .reader-foot, .viz, .experiment, .quiz, .brief-host .task-left, .brief-host .task-scroll, .practice-example, .lesson-example, .editor-pane, .task-head',
            ),
          ].filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 3 && !el.closest('[hidden]'));
          const issues = [...bad, ...document.querySelectorAll('.viz-error')].map((el) => el.getAttribute('class'));
          const labels = document.querySelectorAll<SVGTextElement>('svg:is(.sequence-chart,.flow-chart) text');
          for (const label of labels) {
            const b = label.getBoundingClientRect();
            if (!b.width) continue;
            const frame = label.ownerSVGElement!.getBoundingClientRect();
            const box = label.parentElement?.querySelector('rect')?.getBoundingClientRect();
            if (
              [frame, box].some(
                (r) =>
                  r && (b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1),
              )
            ) {
              issues.push('label outside box: ' + label.textContent);
            }
          }
          return issues;
        });
        assert.deepEqual(errors, [], item.key + ' overflow or error at ' + width + 'px in ' + errors.join(', '));
      }
    } catch (e) {
      throw Error(item.key + ' failed', { cause: e });
    }
  }
  console.log('OK   ' + lessons + ' lessons and ' + tasks + ' exercise briefs with examples at six widths');
}

await withStudio(async (origin, browser) => {
  const context = await browser.newContext({ baseURL: origin, viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.setDefaultTimeout(18000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 160));
  });
  await navigation(page);
  await warmup(page);
  await compare(page);
  await checkVoice(page);
  if (process.argv.includes('--all')) await sweep(page);
  await checkProfiles(page);
  assert.deepEqual(errors, []);
  console.log('Studio verification passed');
});
