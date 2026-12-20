import { examplesIn } from './examples';

export interface Page {
  title: string;
  text: string;
  interactive: boolean;
  questions: number;
  minutes: number;
}

/** Only split *authored* headings. A sample, Mermaid-like DSL, indented
 * code, checkpoint divider, or quoted heading must stay inside its block. */
export function pagesFor(body: string, minutes = 12, intro = 'Overview'): Page[] {
  const chunks: { title: string; lines: string[] }[] = [];
  let part = { title: intro, lines: [] as string[] };
  let fence = '';
  const push = () => {
    if (part.lines.join('\n').trim()) chunks.push(part);
  };
  for (const line of body.replaceAll('\r\n', '\n').split('\n')) {
    if (fence) {
      part.lines.push(line);
      if (line.trimEnd().trimStart().startsWith(fence) && [...line.trim()].every((c) => c === fence[0])) fence = '';
      continue;
    }
    const start = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (start) {
      fence = start[1];
      part.lines.push(line);
      continue;
    }
    const head = line.match(/^ {0,3}(##|###)\s+(.+)/);
    // Keep short introductions with the example they actually introduce.
    if (head && (head[1] === '##' || part.lines.join(' ').length > 1120)) {
      const title = head[2]
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[`*]/g, '')
        .trim();
      if (part.lines.join(' ').trim().length < 210 && part.title === intro) part.title = title;
      else {
        push();
        part = { title, lines: [] };
      }
    }
    part.lines.push(line);
  }
  push();
  if (!chunks.length) return [{ title: intro, text: body, questions: 0, interactive: false, minutes }];
  const sections = chunks.map(({ title, lines }) => {
    const text = lines.join('\n').trim();
    const questions = (text.match(/^`{3}(?:quiz|checkpoint)\b/gm) ?? []).length;
    const interactive = examplesIn(text).length > 0;
    const weight = Math.max(40, text.split(/\s+/).length + 64 * questions + (interactive ? 60 : 0));
    return { title, text, interactive, questions, weight };
  });
  const total = sections.reduce((n, s) => n + s.weight, 0);
  return sections.map(({ weight, ...section }) => ({
    ...section,
    minutes: Math.max(1, Math.round((minutes * weight) / total)),
  }));
}
