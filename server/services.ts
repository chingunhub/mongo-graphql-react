// Long-running child servers:
//  - the *reference* Taskforge API (course solution, seeded DB) used by lessons and React previews
//  - *your* Taskforge (finale "Launch"), built from your workspace files
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import * as esbuild from 'esbuild';
import { guardFile, LOOP_GUARD_RUNTIME } from './loop-guard.js';
import { ROOT, MONGO_BASE, REFERENCE_PORT, LAUNCH_PORT, CONTENT_DIR } from './paths.js';
import { projectDatabase, projectKey, readyPort } from './profile-projects.js';
import { scopedKey, scopedUrl } from './profiles.js';
import { bundleNode, writeTree, type Files } from './runner.js';
import { readFileSync, existsSync } from 'node:fs';

interface Svc {
  name: string;
  port: number;
  proc: ChildProcess | null;
  status: 'stopped' | 'starting' | 'running' | 'crashed';
  log: string[];
  boot?: Promise<{ status: Svc['status']; port: number; log: string[] }>;
}

const services = new Map<string, Svc>();
function service(name: 'reference' | 'mine') {
  const key = projectKey(name);
  const existing = services.get(key);
  if (existing) return existing;
  const port = name === 'reference' ? REFERENCE_PORT : key === name ? LAUNCH_PORT : 0;
  const child: Svc = { name: key, port, proc: null, status: 'stopped', log: [] };
  services.set(key, child);
  return child;
}

export function serviceInfo(name: 'reference' | 'mine') {
  const s = service(name);
  return { status: s.status, port: s.port, log: s.log.slice(-80) };
}

function readRefFile(name: string) {
  return readFileSync(join(CONTENT_DIR, '_reference', name), 'utf8');
}

/** The boot script prints "[boot] ready" once it's listening and seeded. */
async function waitForReady(svc: Svc, proc: ChildProcess, ms = 45000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (svc.proc !== proc) return false; // exited or replaced
    const line = svc.log.find((l) => l.startsWith('[boot] ready '));
    if (line) {
      if (!svc.port) svc.port = readyPort(line, '[boot] ready ') ?? 0;
      return !!svc.port;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

/**
 * Bundle a server workspace + a boot file and run it as a child process.
 * The boot file imports `./server/index` (startServer) and `./__boot__/seed`.
 */
export async function startService(
  name: 'reference' | 'mine', files: Files, dbName: string, reseed: boolean,
  stage?: { auth: boolean },
) {
  const svc = service(name);
  // Opening the sample project while the course is loading shares the same seed.
  if (svc.boot) return svc.boot;
  const boot = startChild(name, files, dbName, reseed, stage).catch((error: Error) => {
    svc.status = 'crashed';
    svc.log.push('Could not start server: ' + error.message);
    return serviceInfo(name);
  });
  svc.boot = boot;
  try { return await boot; }
  finally { if (svc.boot === boot) svc.boot = undefined; }
}

async function startChild(
  name: 'reference' | 'mine',
  files: Files,
  dbName: string,
  reseed: boolean,
  stage?: { auth: boolean },
) {
  const svc = service(name);
  await stopService(name);
  if (svc.name !== name) svc.port = 0;
  svc.status = 'starting';
  svc.log = [];
  const dir = join(ROOT, '.runs', `svc-${svc.name}`);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const boot: Files = {
    '__boot__/main.ts': readRefFile(stage ? 'boot-stage.ts' : 'boot.ts'),
    '__boot__/seed.ts': readRefFile('seed.ts'),
    ...(stage && {
      '__boot__/stage-context.ts': readRefFile(stage.auth ? 'stage-context-auth.ts' : 'stage-context-open.ts'),
    }),
  };
  await writeTree(dir, { ...files, ...boot });
  let bundle: string;
  try {
    bundle = await bundleNode(dir, '__boot__/main.ts', 'server');
  } catch (err) {
    svc.status = 'crashed';
    const e = err as { errors?: esbuild.Message[]; message: string };
    svc.log.push(
      ...(e.errors?.map((m) => `Compile error ${m.location?.file}:${m.location?.line} ${m.text}`) ?? [e.message]),
    );
    return serviceInfo(name);
  }
  const proc = spawn(process.execPath, ['--enable-source-maps', '--no-warnings', bundle], {
    cwd: dir,
    env: {
      ...process.env,
      PORT: String(svc.port),
      MONGO_URI: `${MONGO_BASE}/${projectDatabase(name, dbName)}`,
      RESEED: reseed ? '1' : '',
      TOKEN_SECRET: 'forge-academy-local-secret',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  svc.proc = proc;
  const push = (d: Buffer) => {
    for (const line of String(d).split(/\r?\n/)) if (line.trim()) svc.log.push(line);
    if (svc.log.length > 400) svc.log.splice(0, svc.log.length - 400);
  };
  proc.stdout?.on('data', push);
  proc.stderr?.on('data', push);
  proc.once('error', (error) => {
    if (svc.proc !== proc) return;
    svc.proc = null;
    svc.status = 'crashed';
    svc.log.push('[server error] ' + error.message);
  });
  proc.on('exit', (code) => {
    if (svc.proc === proc) {
      svc.proc = null;
      svc.status = code === 0 ? 'stopped' : 'crashed';
      svc.log.push(`[process exited with code ${code}]`);
    }
  });
  const ok = await waitForReady(svc, proc);
  if (svc.proc === proc) {
    svc.status = ok ? 'running' : 'crashed';
    if (!ok) {
      svc.log.push('[server did not report ready within 45s]');
      proc.kill();
    }
  }
  return serviceInfo(name);
}

export async function stopService(name: 'reference' | 'mine') {
  await stopChild(service(name));
}
async function stopChild(svc: Svc) {
  const proc = svc.proc;
  if (!proc) return;
  svc.proc = null;
  svc.status = 'stopped';
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      resolve();
    }, 2500);
    proc.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    proc.kill();
  });
}

export async function stopAll() {
  await Promise.all([...services.values()].map(stopChild));
}

/** Forward a GraphQL request to a running child service. */
export async function proxyGraphQL(name: 'reference' | 'mine', body: unknown, auth?: string) {
  const svc = service(name);
  // Wait before sending the request once. A mutation must never be retried on a
  // network error because the first attempt could have committed successfully.
  if (name === 'reference' && svc.boot) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([svc.boot, new Promise<void>(resolve => { timer = setTimeout(resolve, 12000); })]);
    } finally { clearTimeout(timer); }
  }
  if (svc.status !== 'running') {
    const next = name === 'reference'
      ? svc.status === 'starting' ? 'Wait for the API indicator to turn green, then run again.' : 'Open Taskforge to check the reference server log and restart it.'
      : 'Start your project from Taskforge.';
    return {
      status: 503,
      json: { errors: [{ message: `The ${name === 'reference' ? 'reference' : 'Taskforge'} server ${svc.status === 'crashed' ? 'failed to start' : 'is ' + svc.status}. ${next}` }] },
    };
  }
  const r = await fetch(`http://127.0.0.1:${svc.port}/graphql`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) },
    body: JSON.stringify(body),
  });
  return { status: r.status, json: await r.json() };
}

// ---------- browser bundles (previews and the launched web app) ----------

const bundles = new Map<string, { js: string; css: string }>();
const bundleKey = (key: string) => key === 'reference-app' ? key : scopedKey(key);

/**
 * Every loop in the files being bundled gets a check, so a loop that never ends is stopped with a
 * message instead of freezing the tab the learner is working in (see loop-guard.ts).
 */
const loopGuardPlugin: esbuild.Plugin = {
  name: 'forge-loop-guard',
  setup(build) {
    const root = build.initialOptions.absWorkingDir!;
    build.onLoad({ filter: /\.(tsx?|jsx?|mjs)$/ }, async (args) => {
      if (!args.path.startsWith(root) || args.path.includes('node_modules')) return null;
      const file = args.path.slice(root.length + 1).split('\\').join('/');
      const contents = await guardFile(await readFile(args.path, 'utf8'), args.path, file);
      return contents === null ? null : { contents, loader: 'js' };
    });
  },
};

export async function buildBrowserBundle(key: string, files: Files, entry: string) {
  const dir = join(ROOT, '.runs', 'web-' + bundleKey(key).replace(/[^a-z0-9-]/gi, '_'));
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  // Only the supplied Taskforge launch entry needs an absolute API path.
  // Previews continue to use the shared lesson demo.
  const launch = key === 'launch' && files[entry] !== undefined
    ? { ...files, [entry]: files[entry].replaceAll('/mine/graphql', scopedUrl('/mine/graphql')) }
    : files;
  await writeTree(dir, launch);
  try {
    const result = await esbuild.build({
      absWorkingDir: dir,
      entryPoints: [entry],
      inject: /^(?:review\/)?m\d\d\//.test(key) && Object.values(files).some(s => s.includes('@apollo/client'))
        ? [join(ROOT, 'sandbox', 'cache-watch.mjs')] : [],
      bundle: true,
      platform: 'browser',
      format: 'esm',
      jsx: 'automatic',
      write: false,
      outdir: join(dir, 'out'),
      sourcemap: 'inline',
      define: { 'process.env.NODE_ENV': '"development"' },
      logLevel: 'silent',
      plugins: [loopGuardPlugin],
    });
    const js = result.outputFiles.find((f) => f.path.endsWith('.js'))?.text ?? '';
    const css = result.outputFiles.find((f) => f.path.endsWith('.css'))?.text ?? '';
    bundles.set(bundleKey(key), { js, css });
    return { ok: true as const };
  } catch (err) {
    const e = err as { errors?: esbuild.Message[]; message: string };
    return {
      ok: false as const,
      compileErrors: (e.errors ?? []).map((m) => ({
        file: (m.location?.file ?? '').replace(/\\/g, '/'),
        line: m.location?.line ?? 0,
        column: m.location?.column ?? 0,
        text: m.text,
        lineText: m.location?.lineText,
      })),
    };
  } finally {
    rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export function getBundle(key: string) {
  return bundles.get(bundleKey(key));
}

export function previewHtml(key: string, title: string) {
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<link rel="stylesheet" href="./bundle.css">
<style>
  :root { color-scheme: light dark; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
  body { margin: 0; padding: 16px; }
  .preview-error { white-space: pre-wrap; color: #c0392b; font: 13px ui-monospace, monospace; }
</style></head>
<body><div id="root"></div>
<script>
  let loopTold = false;
  window.addEventListener('error', (e) => {
    const loop = String(e.error?.message || e.message).startsWith('The loop at line');
    if (loop && loopTold) return;
    if (loop) loopTold = true;
    const el = document.createElement('pre'); el.className = 'preview-error';
    el.textContent = loop ? e.error.message : 'Runtime error: ' + (e.error?.stack || e.message); document.body.prepend(el);
  });
${LOOP_GUARD_RUNTIME}</script>
<script type="module" src="./bundle.js"></script></body></html>`;
}

export function stageListEntry() {
  return readRefFile('stage-list.tsx');
}

export function hasReferenceBoot() {
  return existsSync(join(CONTENT_DIR, '_reference', 'boot.ts'));
}
