// A production build and real MongoDB, isolated from every open copy of the
// academy. Keep credentials, personal data and the user's database out of QA.
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readdir, realpath, rm, symlink, unlink } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { mongo } from 'mongoose';
import { chromium, type Browser } from 'playwright';
import { ROOT } from '../../server/paths.js';
import assert from 'node:assert/strict';
import { books, matches, readNext } from '../../web/src/viz/querySamples.js';

async function checkQueryExamples(db: mongo.Db) {
  const reviews = db.collection('reviews');
  await reviews.insertMany(structuredClone(books));
  for (const by of ['sam', 'mia'] as const)
    for (const rating of [1, 3, 5])
      for (const together of [true, false]) {
        const filter = together
          ? { reviews: { $elemMatch: { by, rating } } }
          : { 'reviews.by': by, 'reviews.rating': rating };
        const found = await reviews.find(filter).toArray();
        assert.deepEqual(
          found.map((b) => b.title).sort(),
          books
            .filter((b) => matches(b, by, rating, together).found)
            .map((b) => b.title)
            .sort(),
        );
      }
  const issues = db.collection<{ _id: number; minute: number }>('issues');
  for (const change of ['unchanged', 'insert', 'delete'] as const) {
    await issues.deleteMany({});
    await issues.insertMany(readNext(change, 'offset').rows);
    for (const method of ['offset', 'time', 'pair'] as const) {
      const { next, after } = readNext(change, method);
      const older = { minute: { $lt: after.minute } };
      const filter =
        method === 'offset'
          ? {}
          : method === 'time'
            ? older
            : { $or: [older, { minute: after.minute, _id: { $lt: after._id } }] };
      const found = await issues
        .find(filter)
        .sort({ minute: -1, _id: -1 })
        .skip(method === 'offset' ? 3 : 0)
        .limit(3)
        .toArray();
      assert.deepEqual(found, next);
    }
  }
  console.log('OK   12 array queries and 9 page boundaries against MongoDB');
}

async function mongoBinary() {
  if (process.env.FORGE_MONGOD) return process.env.FORGE_MONGOD;
  const exe = process.platform === 'win32' ? 'mongod.exe' : 'mongod';
  const candidates = [join(ROOT, 'runtime', 'mongodb', 'bin', exe), join(ROOT, '..', 'runtime', 'mongodb', 'bin', exe)];
  if (process.platform === 'win32') {
    const directory = join(process.env.ProgramFiles || 'C:/Program Files', 'MongoDB', 'Server');
    for (const version of (await readdir(directory).catch(() => [])).sort().reverse()) {
      candidates.push(join(directory, version, 'bin', exe));
    }
  }
  return candidates.find((path) => existsSync(path)) ?? exe;
}

async function ports() {
  const servers = Array.from({ length: 4 }, () => createServer());
  try {
    await Promise.all(servers.map((server) => once(server.listen(0, '127.0.0.1'), 'listening')));
    return servers.map((s) => String((s.address() as AddressInfo).port));
  } finally {
    await Promise.all(servers.map((server) => new Promise<void>((done) => server.close(() => done()))));
  }
}

async function browserForTest() {
  if (process.env.FORGE_CHROME) return chromium.launch({ executablePath: process.env.FORGE_CHROME });
  for (const channel of [undefined, 'chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel });
    } catch {
      /* try an installed browser */
    }
  }
  throw Error('Install Chromium with npx playwright install chromium, or set FORGE_CHROME to its executable.');
}

async function stop(child: ChildProcess | undefined) {
  if (!child?.pid || child.exitCode !== null || child.signalCode) return;
  const finished = once(child, 'exit');
  const wait = (ms: number) => Promise.race([finished, delay(ms, undefined, { ref: false })]);
  await wait(4000);
  if (child.exitCode === null && !child.signalCode) {
    child.kill();
    await wait(2000);
  }
}

export async function withStudio(test: (origin: string, browser: Browser) => Promise<void>) {
  const [port, reference, launch, mongoPort] = await ports();
  const base = await realpath(tmpdir());
  const root = await mkdtemp(join(base, 'forge-studio-'));
  const origin = 'http://127.0.0.1:' + port;
  const address = 'mongodb://127.0.0.1:' + mongoPort;
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const name of Object.keys(env)) {
    if (/^FORGE_|API_KEY|OPENAI_|ANTHROPIC_/.test(name)) delete env[name];
  }
  Object.assign(env, {
    FORGE_DATA: join(root, 'data'),
    FORGE_STOP_ON_CLOSE: '1',
    FORGE_PRIVATE_MONGO: '1',
    FORGE_MONGO: address,
    FORGE_PORT: port,
    FORGE_REFERENCE_PORT: reference,
    FORGE_LAUNCH_PORT: launch,
  });
  const launchChild = (command: string, args: string[]) =>
    spawn(command, args, { cwd: root, env, windowsHide: true, stdio: 'inherit' });
  let browser: Browser | undefined, db: ChildProcess | undefined, app: ChildProcess | undefined;
  let linked = false;
  let started = false;
  try {
    // app-relative .runs/ and service bundles must be isolated too.
    for (const name of [
      'package.json',
      'package-lock.json',
      'tsconfig.json',
      'server',
      'shared',
      'web/public',
      'content',
      'dist/web',
      'sandbox',
    ]) {
      await cp(join(ROOT, name), join(root, name), { recursive: true });
    }
    await symlink(
      join(ROOT, 'node_modules'),
      join(root, 'node_modules'),
      process.platform === 'win32' ? 'junction' : 'dir',
    );
    linked = true;
    await mkdir(join(root, 'db'));
    db = launchChild(await mongoBinary(), [
      '--bind_ip',
      '127.0.0.1',
      '--port',
      mongoPort,
      '--dbpath',
      join(root, 'db'),
      '--logpath',
      join(root, 'mongo.log'),
      '--wiredTigerCacheSizeGB',
      '0.25',
    ]);
    await once(db, 'spawn').catch(() => {
      throw Error('Set FORGE_MONGOD to the mongod executable to run this check.');
    });
    const client = new mongo.MongoClient(address, { serverSelectionTimeoutMS: 15000 });
    try {
      const status = await client.db('admin').command({ serverStatus: 1 });
      if (status.pid !== db.pid) throw Error('The temporary MongoDB port is occupied.');
      await checkQueryExamples(client.db('studio_examples'));
    } finally {
      await client.close();
    }
    app = launchChild(process.execPath, ['--import', 'tsx', 'server/main.ts']);
    await once(app, 'spawn');
    for (let n = 0; n < 160; n++) {
      if (app.exitCode !== null) throw Error('Forge exited before it was ready');
      const health = await fetch(origin + '/api/health', { signal: AbortSignal.timeout(1000) }).catch(() => null);
      if (health?.ok && (await health.json()).ok) {
        started = true;
        break;
      }
      await delay(125);
    }
    if (!started) throw Error('Forge never became ready');
    browser = await browserForTest();
    await test(origin, browser);
    await browser.close();
    browser = undefined;
    for (let i = 0; i < 120 && (app.exitCode === null || db.exitCode === null); i++) await delay(175);
    if (app.exitCode !== 0 || db.exitCode !== 0)
      throw Error('Closing the last window should stop Forge and its private MongoDB cleanly.');
    console.log('OK   desktop auto-close, project services and private MongoDB');
  } finally {
    await browser?.close().catch(() => {});
    if (started && app?.exitCode === null) {
      await fetch(origin + '/api/shutdown', {
        method: 'POST',
        headers: { origin },
        signal: AbortSignal.timeout(2200),
      }).catch(() => {});
    }
    await stop(app);
    await stop(db);
    if (linked) await unlink(join(root, 'node_modules'));
    if (dirname(root) === base && (await realpath(root)) === root)
      await rm(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 });
  }
}
