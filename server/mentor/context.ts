import type { Item } from '../content.js';
import { getProgress, peekItem } from '../progress.js';
import type { MentorDeps } from './tools.js';
import { pagesFor } from '../../shared/reading.js';
import { examplesIn } from '../../shared/examples.js';

const LANGUAGE_NAMES = { en: 'English', mn: 'Mongolian' } as const;
/** Focus files above this many characters are left for read_file instead of the snapshot. */
const SNAPSHOT_LIMIT = 120_000;

export function languageName(): string {
  return LANGUAGE_NAMES[getProgress().settings.language ?? 'en'] ?? 'English';
}

// Resolve browser coordinates against the actual course. No free-form browser
// text (including private notes, quiz answers or console output) enters here.
export function viewNote(item: Item, raw: unknown, files: Record<string, string> = {}): string {
  if (!raw || typeof raw !== 'object') return '';
  const view = raw as Record<string, unknown>;
  const index = (n: unknown) => (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : -1);
  const frame = index(view.frame);
  const step = frame > 0 && frame <= 10_000 ? ', step ' + frame : '';
  if (item.kind === 'lesson') {
    const parts = pagesFor(item.body, item.minutes);
    const i = index(view.part);
    const part = parts[i];
    if (!part) return '';
    const example = examplesIn(part.text)[index(view.example)];
    return (
      'Reading part ' +
      (i + 1) +
      ' of ' +
      parts.length +
      ' (“' +
      part.title +
      '”)' +
      (example ? ', looking at “' + example.title + '”' + step : '') +
      '.'
    );
  }
  const file = view.file;
  if (typeof file !== 'string' || !Object.hasOwn(files, file) || typeof files[file] !== 'string') return '';
  const total = files[file].split('\n').length;
  const line = index(view.line),
    end = index(view.end);
  const selected =
    line > 0 && line <= total
      ? end >= line && end <= total
        ? ' (selection ' + line + '–' + end + ')'
        : ' (line ' + line + ')'
      : '';
  const panel = ['tests', 'console', 'preview', 'versions', 'replay'].find((p) => p === view.panel);
  const example = view.example === true && item.example;
  return (
    'Open file ' +
    file +
    selected +
    '.' +
    (panel ? ' Visible panel: ' + panel + (panel === 'replay' ? step : '') + '.' : '') +
    (example ? ' Open example “' + example.title + '” from ' + example.key + '.' : '')
  );
}

/** Test names from the test files, for the item context. The test bodies stay out of it. */
function testNames(tests: Record<string, string>): string[] {
  const names: string[] = [];
  const re = /\b(?:test|it)(?:\.only|\.skip)?\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
  for (const src of Object.values(tests)) for (const m of src.matchAll(re)) names.push(m[2]);
  return names;
}

/**
 * The block that opens a conversation. Fixed for the conversation, so it stays in the cached prefix.
 * `talk` is the voice model's version: no authored hints and no code. It talks and hands anything
 * about the code to the backend, which gets the full block, so it can't give an answer away itself.
 */
export function itemContext(deps: MentorDeps, item: Item, { talk = false } = {}): string {
  const c = deps.curriculum();
  const mod = c.modules.find((m) => m.id === item.moduleId);
  const head = [
    `# Item context`,
    `Answer in: ${languageName()}`,
    `Module ${mod?.number ?? '?'}: ${mod?.title ?? item.moduleId}`,
    `Item: ${item.title} (${item.kind}, key ${item.key})`,
  ];
  if (item.kind === 'lesson') {
    return [...head, '', '## Lesson text', item.body].join('\n');
  }
  const shownHints = peekItem(item.key)?.hintsShown ?? 0;
  const files = deps.taskFiles(item);
  const ro = new Set(deps.readonlyPaths(item));
  const parts = [
    ...head,
    item.workspace ? `Project: ${item.workspace}, step ${(item.step ?? 0) + 1}` : '',
    '',
    '## Instructions',
    item.instructions,
    '',
    '## Files',
    ...Object.keys(files).map(
      (p) => `- ${p}${ro.has(p) ? ' (read-only)' : ''}${item.focus.includes(p) ? ' (focus)' : ''}`,
    ),
    '',
    '## Tests',
    ...testNames(item.tests).map((n) => `- ${n}`),
  ];
  if (talk) return parts.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
  parts.push(
    '',
    '## Authored hints (private guidance for you)',
    ...item.hints.map((h, i) => `${i + 1}. ${i < shownHints ? '[shown to the learner] ' : '[not shown] '}${h}`),
  );
  let budget = SNAPSHOT_LIMIT;
  const snapshot: string[] = [];
  for (const p of item.focus) {
    const content = files[p];
    if (content === undefined || content.length > budget) continue;
    budget -= content.length;
    snapshot.push(`### ${p}\n\`\`\`\n${content}\n\`\`\``);
  }
  if (snapshot.length) {
    parts.push('', '## Focus files when this conversation started (read_file for the current version)', ...snapshot);
  }
  return parts.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
}

/** A short note on progress, sent before a learner message when it differs from the last one. */
export function progressNote(item: Item): string {
  if (item.kind === 'lesson') {
    return `Update: lesson ${getProgress().lessons[item.key] ? 'marked done' : 'not marked done yet'}.`;
  }
  const ip = peekItem(item.key);
  const status = ip?.status ?? 'new';
  const last = ip?.lastResult
    ? `last submit ${ip.lastResult.passed}/${ip.lastResult.total} tests passing`
    : 'not submitted yet';
  return `Update: status ${status}, ${ip?.attempts ?? 0} submitted attempts, ${last}, ${ip?.hintsShown ?? 0} of ${item.hints.length} hints shown.`;
}
