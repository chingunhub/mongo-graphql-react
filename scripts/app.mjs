// Forge Academy launcher, the same on Windows and Mac: start what's missing, then open the app in its own window.
// `npm run app`, or the desktop icon. `-- stop` stops the server, and `-- --no-open` skips the window.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import {
  MIN_NODE,
  ROOT,
  appBrowsers,
  background,
  canBuild,
  doctorCommand,
  isForgeUp,
  isInstalled,
  loadPaths,
  mongoPlan,
  nodeIsNewEnough,
  portInUse,
  portState,
  uiIsStale,
  useInstallLayout,
} from './app-lib.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Launched from an icon there's no terminal, so the message needs a dialog. */
function fail(message) {
  console.error(message);
  if (!process.stdout.isTTY && !process.argv.includes('--no-open') && !process.argv.includes('stop')) {
    const env = { ...process.env, FORGE_MESSAGE: message };
    if (process.platform === 'win32')
      spawnSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show($env:FORGE_MESSAGE, 'Forge Academy') | Out-Null",
        ],
        { env, windowsHide: true },
      );
    if (process.platform === 'darwin')
      spawnSync(
        'osascript',
        ['-e', 'display alert "Forge Academy" message (system attribute "FORGE_MESSAGE")'],
        { env },
      );
  }
  process.exit(1);
}

async function waitFor(ready, seconds) {
  const deadline = Date.now() + seconds * 1000;
  let interval = 40;
  while (Date.now() < deadline) {
    if (await ready()) return true;
    await sleep(interval);
    // Respond quickly to a normal start. Back off if a dependency is slow.
    interval = Math.min(400, interval + 10);
  }
  return false;
}

/** Returns what the server needs to know about MongoDB. */
async function prepareMongo(paths) {
  const plan = mongoPlan({ isWorktree: paths.IS_WORKTREE });
  if (plan.kind === 'given') return {};
  if (plan.kind === 'system') {
    // The sandbox and reference API need it, but lessons don't, so the course still opens without it.
    if ((await portState(plan.port)) === 'free' && process.platform === 'win32')
      spawnSync('powershell.exe', ['-NoProfile', '-Command', 'Start-Service MongoDB'], { windowsHide: true });
    return {};
  }
  const log = join(paths.DATA_DIR, 'mongod.log');
  const state = await portState(plan.port);
  const dbPath = join(paths.DATA_DIR, 'mongodb');
  if (state !== 'free') {
    // A leftover private database can be reused. Never adopt or shut down
    // a system database just because it answers on our usual port.
    let ours = false;
    if (state === 'mongo') {
      const { default: mongoose } = await import('mongoose');
      const connection = mongoose.createConnection(plan.uri + '/admin', { serverSelectionTimeoutMS: 2000 });
      try {
        await connection.asPromise();
        const opts = await connection.db.admin().command({ getCmdLineOpts: 1 });
        const path = opts.parsed?.storage?.dbPath;
        ours = path && realpathSync(path) === realpathSync(dbPath);
      } catch {
        // Unavailable or unrelated database.
      } finally {
        await connection.close();
      }
    }
    if (!ours) fail(`Port ${plan.port} is in use by another program. Set FORGE_MONGO_PORT to a free port.`);
  }
  if (state === 'free') {
    mkdirSync(dbPath, { recursive: true });
    const args = ['--port', plan.port, '--bind_ip', '127.0.0.1', '--dbpath', dbPath, '--logpath', log, '--logappend'];
    const child = background(plan.binary, args.map(String)).on('error', (error) =>
      fail(`MongoDB couldn't start: ${error.message}\nA security tool may be blocking ${plan.binary}.`),
    );
    if (!(await waitFor(async () => (await portState(plan.port)) === 'mongo', 30)) || child.exitCode !== null)
      fail(`MongoDB didn't start. See ${log}`);
  }
  return { FORGE_MONGO: plan.uri, FORGE_PRIVATE_MONGO: '1' };
}

function buildUi() {
  const built = existsSync(join(ROOT, 'dist', 'web', 'index.html'));
  if (built && (isInstalled() || !uiIsStale())) return;
  if (canBuild()) {
    const vite = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
    const args = [vite, 'build', '--config', 'web/vite.config.ts'];
    const { status } = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'ignore', windowsHide: true });
    if (status === 0) return;
  }
  if (!built) fail(`The Forge Academy interface could not be built. For help, run: ${doctorCommand()}`);
}

function startServer(paths, env) {
  const out = openSync(join(paths.DATA_DIR, 'server.log'), 'w');
  const err = openSync(join(paths.DATA_DIR, 'server.err.log'), 'w');
  const args = isInstalled() && existsSync(join(ROOT, 'dist', 'desktop.mjs'))
    ? ['--enable-source-maps', 'dist/desktop.mjs']
    : ['--import', 'tsx', 'server/main.ts'];
  background(process.execPath, args, {
    cwd: ROOT,
    env,
    stdio: ['ignore', out, err],
  });
}

function openWindow(url) {
  // Own window, no tabs or address bar. Fall back to the default browser.
  const browser = appBrowsers().find((path) => existsSync(path));
  if (browser) background(browser, ['--app=' + url, '--window-size=1440,920']);
  else if (process.platform === 'win32') background('cmd.exe', ['/c', 'start', '', url]);
  else background(process.platform === 'darwin' ? 'open' : 'xdg-open', [url]);
}

if (!nodeIsNewEnough()) fail(`Forge Academy needs Node ${MIN_NODE} or newer, and this is ${process.version}.`);
useInstallLayout();
const paths = await loadPaths();
const url = `http://127.0.0.1:${paths.PORT}/`;

if (process.argv.includes('stop')) {
  if (await isForgeUp(paths.PORT)) {
    const response = await fetch(url + 'api/shutdown', { method: 'POST', signal: AbortSignal.timeout(10000) });
    if (!response.ok) fail('Could not save progress. Check the Forge Academy server log and try again.');
    if (!(await waitFor(async () => !(await portInUse(paths.PORT)), 15)))
      fail('Forge Academy is still shutting down. Check the server log before restarting.');
  }
  process.exit(0);
}

if (!(await isForgeUp(paths.PORT))) {
  if (await portInUse(paths.PORT))
    fail(`Port ${paths.PORT} is in use by another program. Set FORGE_PORT to a free port.`);
  mkdirSync(paths.DATA_DIR, { recursive: true });
  buildUi();
  const mongo = await prepareMongo(paths);
  const auto = !process.argv.includes('--no-open') || process.argv.includes('--stop-on-close');
  startServer(paths, {
    ...process.env, ...mongo,
    FORGE_LAUNCH_TIME: String(Math.round(performance.timeOrigin)),
    FORGE_STOP_ON_CLOSE: auto ? '1' : '0',
  });
  if (!(await waitFor(() => isForgeUp(paths.PORT), 40)))
    fail(`The Forge Academy server didn't start. See ${join(paths.DATA_DIR, 'server.err.log')}`);
}
if (!process.argv.includes('--no-open')) openWindow(url);
