import { createHash } from 'node:crypto';
import { ORIGINAL } from '../shared/profiles.js';
import { databaseName } from './paths.js';
import { activeProfile } from './profiles.js';

type Project = 'reference' | 'mine';

// The finished demo powers the whole course. Each learner-built project has
// its own server process, build, database and queue. Keep legacy names intact.
export function projectKey(kind: Project) {
  const { id } = activeProfile();
  return kind === 'reference' || id === ORIGINAL ? kind : 'mine-' + id;
}

export function projectDatabase(kind: Project, name: string) {
  const key = projectKey(kind);
  // MongoDB database names must stay short even in a separate Git worktree.
  const suffix = key === kind ? '' : '_' + createHash('sha256').update(key).digest('hex').slice(0, 20);
  return databaseName(name + suffix);
}

/** A named profile requests port 0. Read the actual port from its boot message. */
export function readyPort(line: string, prefix: string) {
  if (!line.startsWith(prefix)) return;
  try {
    const { hostname, port, protocol } = new URL(line.slice(prefix.length).trim());
    if (protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(hostname) && Number(port) > 0)
      return Number(port);
  } catch {
    /* The child may still be writing its ready line. */
  }
}
