import assert from 'node:assert/strict';
import { join } from 'node:path';
import { ROOT } from '../../server/paths.js';
import type { Page } from 'playwright';

/** A deliberately fake audio device and transport. No microphone permissions,
 * API keys, outbound requests or billable calls, including the cancellation paths. */
export async function checkVoice(page: Page) {
  const status = await (await page.request.get('/api/mentor/status')).json();
  const provider = status.providers.find((p: { id: string }) => p.id === 'openai');
  provider.hasKey = true;
  status.provider = provider.id;
  status.model = provider.models[0];
  const ended: string[] = [];
  let count = 0,
    cap = false;
  const view = {
    id: 'demo',
    seconds: 29,
    maxSeconds: 60,
    voiceCost: 0,
    voiceModel: 'demo',
    backendCost: 0,
    cost: 0,
    backend: 'demo',
    codes: [],
    tools: [],
    capAsk: null,
    askSeconds: 20,
    capAt: 1,
    ended: null,
    error: null,
  };
  await page.route('**/api/mentor/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.split('/').pop();
    const json = (data: unknown) => route.fulfill({ json: data });
    if (path === 'status') return json(status);
    if (path === 'models') return json({ models: provider.models });
    if (path === 'thread') return json({ messages: [], lastItem: null });
    if (path === 'event') return json({ ok: true });
    if (path === 'session' && request.method() === 'POST') {
      const id = 'demo-' + ++count;
      await new Promise((resolve) => setTimeout(resolve, 350));
      return json({ ...view, id, sdp: 'empty' });
    }
    if (path === 'session') return json({ ...view, capAsk: cap ? 1 : null });
    if (path === 'end') {
      ended.push(request.postDataJSON().id);
      return json(view);
    }
    if (path === 'continue') {
      cap = false;
      return json(view);
    }
    return route.abort();
  });
  await page.addInitScript({ path: join(ROOT, 'tests', 'fixtures', 'studio-media.js') });
  await page.goto('/learn/m09/l1-n-plus-one');
  await page.locator('.mentor-btn').click();
  const talk = page.locator('.mentor-actions button[type=button]');
  await talk.click();
  await page.waitForSelector('.mentor-call.live button.btn.small:not([disabled]):not(.danger)');
  const minimize = page.locator('.mentor-window-bar button[title*=Minimize]');
  await minimize.click();
  await page.locator('.compact-call button:nth-child(2)').click();
  await page.waitForFunction('!window.device.tracks[0].enabled');
  const context = page.waitForRequest((r) => r.url().endsWith('/voice/event') && r.postDataJSON().view?.example === 0);
  await page.locator('.examples summary').click();
  await page.locator('.examples .outline-list button').first().click();
  assert.equal((await context).postDataJSON().itemKey, 'm09/l1-n-plus-one');
  await page.setViewportSize({ width: 320, height: 710 });
  assert.ok(await page.locator('.topbar').evaluate((e) => e.scrollWidth <= e.clientWidth));
  cap = true;
  await page.locator('.mentor-cap .btn.primary').click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await minimize.click();
  await page.locator('.topbar .brand').click();
  await page.locator('.compact-call button:first-child').click();
  const end = page.locator('.mentor-call .danger');
  await end.click();
  await page.waitForFunction('window.device.tracks[0].stopped');
  await page.goto('/learn/m00/d1-warmup');
  await page.waitForSelector('.cm-host .cm-content');
  if (!(await page.locator('.mentor-host').isVisible())) await page.locator('.mentor-btn').click();
  await page.evaluate('window.device.slow=true');
  await talk.click();
  await end.click();
  await page.waitForFunction('window.device.tracks[0].stopped');
  assert.equal(count, 1);
  await page.evaluate('window.device.slow=false');
  const pending = page.waitForRequest((r) => r.url().endsWith('/voice/session') && r.method() === 'POST');
  await talk.click();
  await pending;
  const closed = page.waitForResponse((r) => r.url().endsWith('/voice/end'));
  await end.click();
  await closed;
  assert.deepEqual(ended, ['demo-1', 'demo-2']);
  await page.waitForFunction('window.device.tracks.every(t=>t.stopped)');
  await page.locator('.mentor-window-bar button:last-child').click();
  console.log('OK   simulated voice, mobile mute, context, budget, hang-up and late responses');
}
