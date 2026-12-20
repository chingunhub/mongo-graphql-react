import type { Files, RunOutput } from './api';
import { savedKey } from './profile';

export interface Snapshot {
  id: string;
  at: number;
  label: string;
  files: Files;
  pinned: boolean;
  checks?: { name: string; passed: boolean }[];
}

export function editable(files: Files, locked: ReadonlySet<string>) {
  return Object.fromEntries(Object.entries(files).filter(([p]) => !locked.has(p)));
}

/** Only apply known, writable paths. A previous course release can have a different file tree. */
export function overlay(files: Files, saved: Files, locked: ReadonlySet<string>, keepPlayground = false) {
  const next = { ...files };
  for (const p of Object.keys(files)) {
    if (locked.has(p) || (keepPlayground && /(^|\/)playground\.tsx?$/.test(p))) continue;
    if (Object.hasOwn(saved, p) && typeof saved[p] === 'string') next[p] = saved[p];
  }
  return next;
}

export function sameFiles(a: Files, b: Files) {
  return a === b || (Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((p) => a[p] === b[p]));
}

export function updateVersions(old: Snapshot[], add: Snapshot) {
  const rest = old.filter((v) => !(v.pinned === add.pinned && sameFiles(v.files, add.files)));
  let recent = 0;
  return [add, ...rest].filter((v) => v.pinned || ++recent <= 5);
}

export function verdict(out: RunOutput) {
  if (out.compileErrors) return 'Compile error';
  if (out.crashed) return 'Stopped';
  if (out.mode === 'run') return 'Playground';
  return out.results.filter((r) => r.passed).length + '/' + out.results.length + ' checks';
}

export function checkDelta(old: Snapshot['checks'], out: RunOutput | null) {
  if (!old?.length || !out?.results.length) return;
  const previous = new Map(old.map((r) => [r.name, r.passed]));
  return out.results.filter((r) => previous.has(r.name) && r.passed !== previous.get(r.name));
}

// Store outside localStorage, where taking a snapshot could otherwise crowd out
// the unsaved-draft recovery record. No logs, tests, credentials or reference files.
export function versionStore(key: string, change?: (old: Snapshot[]) => Snapshot[]): Promise<Snapshot[]> {
  key = savedKey(key);
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('forge-learner-versions', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('history');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('history', change ? 'readwrite' : 'readonly');
      const store = tx.objectStore('history');
      let next: Snapshot[] = [];
      const read = store.get(key);
      read.onsuccess = () => {
        const value: Snapshot[] = Array.isArray(read.result) ? read.result : [];
        next = change ? change(value) : value;
        if (change) store.put(next, key);
      };
      tx.oncomplete = () => {
        db.close();
        resolve(next);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

export interface Difference {
  before?: number;
  after?: number;
  text: string;
}
export function lineDiff(before: string, after: string): Difference[] {
  const a = before.replaceAll('\r\n', '\n').split('\n'),
    b = after.replaceAll('\r\n', '\n').split('\n');
  const out: Difference[] = [];
  let start = 0,
    endA = a.length,
    endB = b.length;
  while (start < Math.min(endA, endB) && a[start] === b[start]) {
    out.push({ before: start + 1, after: start + 1, text: a[start++] });
  }
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const w = endB - start + 1,
    size = (endA - start + 1) * w;
  // A pasted generated file should never lock up the editor.
  const lengths = new Uint32Array(size < 1_500_000 ? size : 0);
  const offset = (i: number, j: number) => (i - start) * w + j - start;
  if (lengths.length) {
    for (let i = endA - 1; i >= start; i--) {
      for (let j = endB - 1; j >= start; j--) {
        const k = offset(i, j);
        lengths[k] = a[i] === b[j] ? 1 + lengths[k + w + 1] : Math.max(lengths[k + w], lengths[k + 1]);
      }
    }
  }
  let i = start,
    j = start;
  while (i < endA || j < endB) {
    if (i < endA && j < endB && a[i] === b[j]) out.push({ before: ++i, after: ++j, text: a[i - 1] });
    else if (i < endA && (j === endB || !lengths.length || lengths[offset(i + 1, j)] >= lengths[offset(i, j + 1)]))
      out.push({ before: ++i, text: a[i - 1] });
    else out.push({ after: ++j, text: b[j - 1] });
  }
  while (i < a.length) out.push({ before: ++i, after: ++j, text: a[i - 1] });
  return out;
}
