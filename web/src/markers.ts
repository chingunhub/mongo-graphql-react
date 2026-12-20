import type { Files } from './api';

interface Marker {
  file: string;
  line: number;
  description: string;
}

// Match the course's actual starter conventions. TODO is also a valid issue
// status throughout Taskforge, so a word search would bury the real stubs.
function prompt(line: string) {
  const comment = line.match(/^\s*(?:\/\/|#|\/\*|\*)\s*TODO\b(.*)$/);
  const error = line.match(/\bthrow\s+(?:new\s+)?Error\(\s*(['"])TODO\b(.*)\1\s*\)/);
  const placeholder = line.match(/<p>\s*TODO\b([^<]*)<\/p>/);
  const text = comment?.[1] ?? error?.[2] ?? placeholder?.[1];
  return text
    ?.replace(/\s*\*\/\s*$/, '')
    .replace(/^\s*[:–-]?\s*/, '')
    .replace(/\\(['"])/g, '$1')
    .trim();
}

export function findMarkers(files: Files, focus: readonly string[], readonly: ReadonlySet<string>): Marker[] {
  const markers: Marker[] = [];
  for (const file of new Set(focus)) {
    if (!files[file] || readonly.has(file) || /(^|\/)(playground|preview)\.[tj]sx?$/.test(file)) continue;
    const lines = files[file].split(/\r?\n/);
    let block = '';
    for (const [i, line] of lines.entries()) {
      if (!line.includes('TODO')) {
        const declaration = line.match(
          /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|const|class|let)\s+([\w$]+)/,
        );
        const method = line.match(/^\s*(?:async\s+)?([\w$]+)\s*(?:\([^;]*\)\s*\{|:\s*(?:async\s*)?\()/);
        if (declaration || method) block = declaration?.[1] ?? method![1];
        if (/^}/.test(line)) block = '';
        continue;
      }
      const description = prompt(line);
      if (description === undefined) continue;
      markers.push({ file, line: i + 1, description: description || block || 'TODO' });
    }
  }
  return markers;
}

/** Shortest distinguishable suffix for tabs with the same basename. */
export function fileLabel(file: string, open: readonly string[]) {
  const parts = file.split('/');
  for (let n = 1; n < parts.length; n++) {
    const suffix = parts.slice(-n).join('/');
    if (!open.some((p) => p !== file && (p === suffix || p.endsWith('/' + suffix)))) return suffix;
  }
  return file;
}
