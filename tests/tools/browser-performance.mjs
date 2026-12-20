// Called by check-browser.yml against an isolated installation. The drill types
// into a fresh sandbox. Never direct this at an existing learner's app.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const pages = [
  ['Home', '/', '.study-home h1, .home h1', 'main'],
  ['Taskforge', '/taskforge', '.relaydesk-page h1, .project-top', 'main'],
  ['Lesson', '/learn/m06/l3-execution', '.lesson-page h1, .lesson-page h2', '.reader-scroll'],
  ['Drill', '/learn/m00/d1-warmup', '.cm-host .cm-content', '.task-scroll'],
];

function percentile(values, fraction) {
  return Math.round(values.toSorted((a, b) => a - b)[Math.ceil(values.length * fraction) - 1] * 10) / 10;
}

// Use the same sweep for the course and for an ordinary scrolling document.
// This bounds what we can attribute to the app on a virtual display.
async function scrollSample(page, name, panel) {
  const area = await page.evaluate((panel) => {
    const el = document.querySelector(panel) ?? document.querySelector('main');
    el.scrollTop = 0;
    const box = el.getBoundingClientRect();
    return { x: box.x + box.width * 0.6, y: box.y + box.height / 2, length: el.scrollHeight - el.clientHeight };
  }, panel);
  assert.ok(area.length > 0, name + ' must have scrollable content');
  await page.mouse.move(area.x, area.y);
  await page.mouse.wheel(0, 200);
  await page.waitForFunction(
    (panel) => (document.querySelector(panel) ?? document.querySelector('main')).scrollTop > 0,
    panel,
  );
  await page.waitForTimeout(250);

  // Wheel event delivery differs between drivers. Use the same up/down sweep
  // for timing and keep the real-wheel check above as a separate assertion.
  const frames = await page.evaluate(async (panel) => {
    const el = document.querySelector(panel) ?? document.querySelector('main');
    const tick = () => new Promise((resolve) => requestAnimationFrame(resolve));
    el.scrollTop = 0;
    const height = Math.min(2200, el.scrollHeight - el.clientHeight);
    await tick();
    await tick();
    let prev = await tick();
    const frames = [];
    for (let i = 1; i <= 80; i++) {
      el.scrollTop = Math.round(height * (1 - Math.abs(i / 40 - 1)));
      const now = await tick();
      frames.push(now - prev);
      prev = now;
    }
    return frames;
  }, panel);
  return {
    avgMs: Math.round((frames.reduce((a, b) => a + b, 0) * 10) / frames.length) / 10,
    p95Ms: percentile(frames, 0.95),
    over25: frames.filter((n) => n > 25).length,
    over50: frames.filter((n) => n > 50).length,
  };
}

async function plainDocument(page) {
  await page.setContent(
    '<style>body { margin: 0 } main { height: 100vh; overflow: auto; font: 17px/1.6 system-ui }</style>' +
      '<main>' +
      '<p>A plain page of text with no app code, images or animation.</p>'.repeat(160) +
      '</main>',
  );
  return scrollSample(page, 'Plain text', 'main');
}

async function sample(page, base, [name, path, selector, panel]) {
  const response = await page.goto(base + path, { waitUntil: 'domcontentloaded' });
  assert.equal(response.status(), 200);
  await page.locator(selector).first().waitFor();
  // Same viewport and a filled, readable screen for every release. Record the
  // browser's clock, not the host's elapsed time waiting for Playwright.
  const ready = await page.evaluate(() => window.screenReady);
  await page.waitForTimeout(400);
  const timings = { name, readyMs: ready, ...(await scrollSample(page, name, panel)) };
  if (name === 'Home') {
    timings.jsBytes = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((r) => new URL(r.name).pathname.endsWith('.js'))
        .reduce((total, r) => total + r.decodedBodySize, 0),
    );
  }
  if (name === 'Drill') {
    const editor = page.locator('.cm-host .cm-content').first();
    await editor.click();
    const sample = '// browser timing only';
    await page.evaluate(() => {
      window.keyFrames = [];
      document.addEventListener(
        'keydown',
        (event) => {
          if (event.key.length !== 1) return;
          const start = performance.now();
          requestAnimationFrame(() => window.keyFrames.push(performance.now() - start));
        },
        true,
      );
    });
    await page.keyboard.type(sample, { delay: 25 });
    await page.waitForFunction((count) => window.keyFrames.length >= count, sample.length);
    assert.ok((await editor.innerText()).includes(sample), 'Lost editor input');
    timings.keyToFrameP95 = percentile(await page.evaluate(() => window.keyFrames), 0.95);
  }
  return timings;
}

async function checkClose(page, name) {
  await page.waitForFunction(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  const browser = page.context().browser();
  const before = await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  const save = page.waitForResponse((r) => new URL(r.url()).pathname.endsWith('/save') && r.ok());
  const marker = '// saved after close ' + name;
  await page.keyboard.press('Enter');
  await page.keyboard.type(marker);
  const pending = await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  await save;
  await page.waitForFunction(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  assert.equal(before, true, 'A saved editor should close without asking');
  assert.equal(pending, false, 'An edit awaiting save should be protected');
  const url = page.url();
  const closed = page.waitForEvent('close');
  await page.close({ runBeforeUnload: true });
  await closed;
  // Check the server's copy in a fresh browser with no local recovery buffer.
  const next = await browser.newPage();
  try {
    await next.goto(url);
    const editor = next.locator('.cm-host .cm-content').first();
    await editor.waitFor();
    assert.ok((await editor.innerText()).includes(marker), 'Saved text did not survive closing the window');
    console.log('Window result', name, 'clean close, unsaved warning, save and reopen passed');
  } finally {
    await next.close();
  }
}

export async function checkBrowsers(base, version, candidate = false) {
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
  const info = await (await fetch(base + '/api/progress/export')).json();
  assert.equal(info.app, version);
  assert.equal(info.summary.done, 0, 'Use a disposable installation');
  const drivers = [
    { engine: chromium, name: 'chromium', options: { channel: 'chrome' } },
    { engine: webkit, name: 'webkit', options: {} },
  ];
  // Chrome's headless compositor can perform differently on a Retina display.
  // Only open a real window on the disposable macOS test machine.
  if (process.platform === 'darwin' && process.env.GITHUB_ACTIONS === 'true') {
    drivers.push({ engine: chromium, name: 'chrome-window', options: { channel: 'chrome', headless: false } });
  }
  for (const { engine, name, options } of drivers) {
    const browser = await engine.launch(options);
    const label = version + ' ' + name + ' ' + browser.version();
    try {
      const page = await browser.newPage({ viewport: { width: 1512, height: 840 }, deviceScaleFactor: 2 });
      page.setDefaultTimeout(15_000);
      console.log('Plain result', label, JSON.stringify(await plainDocument(page)));
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await page.addInitScript((screens) => {
        if (window.top !== window || location.protocol !== 'http:') return;
        localStorage.setItem('forge-studio-read-all', 'true');
        const selector = screens.find(([, path]) => path === location.pathname)?.[2];
        if (!selector) return;
        window.screenReady = new Promise((resolve) => {
          const observer = new MutationObserver(() => {
            if (!document.querySelector(selector)) return;
            observer.disconnect();
            requestAnimationFrame(async () => {
              await document.fonts.ready;
              requestAnimationFrame(() => resolve(Math.round(performance.now())));
            });
          });
          observer.observe(document, { childList: true, subtree: true });
        });
      }, pages);
      for (const screen of pages) {
        const timing = await sample(page, base, screen);
        console.log('Browser result', label, JSON.stringify(timing));
        assert.deepEqual(errors, []);
      }
      if (candidate) await checkClose(page, name);
    } finally {
      await browser.close();
    }
  }
}

// Match the launcher's Chrome app window, with an empty throwaway profile.
// Cmd+W should release one window, not force an entire browser to exit.
export async function checkDesktop(base) {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chrome',
    viewport: { width: 1440, height: 840 },
    deviceScaleFactor: 2,
    args: ['--app=' + base + '/', '--window-size=1440,920'],
  });
  const health = async () =>
    (await fetch(base + '/api/health', { signal: AbortSignal.timeout(2000) }).catch(() => null))?.ok;
  try {
    const page = context.pages()[0] ?? (await context.waitForEvent('page', { timeout: 12000 }));
    page.setDefaultTimeout(12_000);
    await page.locator(pages[0][2]).first().waitFor();
    assert.equal(await page.evaluate(() => matchMedia('(display-mode: standalone)').matches), true);
    const second = await context.newPage();
    await second.goto(base + '/');
    await second.locator(pages[0][2]).first().waitFor();
    await page.bringToFront();
    await page.reload();
    await page.locator(pages[0][2]).first().waitFor();
    await second.close();
    const since = Date.now();
    await page.getByLabel('App tools', { exact: true }).click();
    await page.getByRole('button', { name: 'Check scrolling' }).click();
    await page.locator('.scroll-check-prompt').waitFor();
    await page.mouse.move(850, 330);
    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(0, i % 6 < 3 ? 180 : -180);
      await page.waitForTimeout(90);
    }
    const report = page.locator('.window-check[open] dl');
    await report.waitFor();
    assert.match(await report.innerText(), /Longest gap/);
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    // Wait past the last-window grace period with the main window still present.
    await page.waitForTimeout(Math.max(0, 9500 - (Date.now() - since)));
    assert.equal(await health(), true);
    const closed = page.waitForEvent('close');
    await page.close({ runBeforeUnload: true });
    await closed;
    const start = Date.now();
    while (await health()) {
      if (Date.now() - start > 22_000) throw new Error('The final window left the server running');
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    console.log(
      'Desktop result',
      process.arch,
      'Chrome app window, scroll check, reload and two windows passed. Shutdown ms',
      Date.now() - start,
    );
  } finally {
    await context.close();
  }
}
