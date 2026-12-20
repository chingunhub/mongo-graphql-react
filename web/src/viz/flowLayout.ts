import type { FlowSpec } from './Flow';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const centerX = (b: Box) => b.x + b.w / 2;
const centerY = (b: Box) => b.y + b.h / 2;

/** Make authored labels legible without measuring the DOM during render.
 * Authored prose breaks between words. Identifiers stay on a single line. */
function lines(text: string | undefined, count: number) {
  if (!text) return [];
  const out: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    if (out.length && out.at(-1)!.length + word.length + 1 <= count) out[out.length - 1] += ' ' + word;
    else out.push(word);
  }
  return out;
}

export function flowLayout(spec: FlowSpec) {
  const cols = Math.max(0, ...spec.nodes.map((n) => n.col)) + 1;
  const width = Array<number>(cols).fill(0);
  const pad = Array<number>(cols).fill(30);
  const labels = spec.nodes.map((n) => {
    const name = n.w ?? 156;
    const title = lines(n.label, Math.floor((name - 14) / 7.65));
    const sub = lines(n.sub, Math.floor((name - 16) / 6.72));
    const w = Math.max(
      name,
      ...title.map((s) => Math.ceil(s.length * 7.65) + 15),
      ...sub.map((s) => Math.ceil(s.length * 6.72) + 16),
    );
    const h = Math.max(n.sub ? 56 : 44, title.length * 16 + sub.length * 14 + (sub.length ? 22 : 16));
    width[n.col] = Math.max(width[n.col], w);
    return { title, sub, w, h };
  });
  const node = (id: string) => spec.nodes.find((n) => n.id === id)!;
  const notes = spec.edges.map((e) => {
    const a = node(e.from),
      b = node(e.to);
    const multiColumn = Math.abs(a.col - b.col) > 1;
    const words = lines(e.label, multiColumn || a.col === b.col ? 20 : 14);
    const w = Math.ceil(Math.max(0, ...words.map((w) => w.length)) * 6.8) + 12;
    const h = words.length * 13 + 8;
    if (e.label && Math.abs(a.col - b.col) === 1) {
      const i = Math.min(a.col, b.col);
      pad[i] = Math.max(pad[i], w + 32);
    }
    return { words, w, h, bypass: multiColumn && a.row === b.row };
  });
  const top = Math.max(0, ...notes.filter((n) => n.bypass).map((n) => n.h + 22));
  const rowHeight = Math.max(
    spec.rowHeight ?? 92,
    Math.max(...labels.map((l) => l.h)) +
      Math.max(
        32,
        ...notes.map((n, i) => {
          const e = spec.edges[i];
          return e.label && node(e.from).col === node(e.to).col ? n.h + 30 : 0;
        }),
      ),
  );
  const xs: number[] = [];
  let x = 12;
  for (let i = 0; i < cols; i++) {
    xs.push(x + width[i] / 2);
    const gap = Math.max(pad[i], (spec.colWidth ?? 190) - (width[i] + (width[i + 1] ?? 0)) / 2);
    x += width[i] + (i === cols - 1 ? 12 : gap);
  }
  const boxes: Record<string, Box> = {};
  for (const [i, n] of spec.nodes.entries()) {
    const { w, h } = labels[i];
    boxes[n.id] = { x: xs[n.col] - w / 2, y: top + (n.row + 0.5) * rowHeight - h / 2, w, h };
  }
  const edges = spec.edges.map((e, i) => {
    const a = boxes[e.from],
      b = boxes[e.to],
      label = notes[i];
    const ax = centerX(a),
      bx = centerX(b),
      ay = centerY(a),
      by = centerY(b);
    const horizontal = ax !== bx;
    const dir = Math.sign(horizontal ? bx - ax : by - ay);
    const reverse = spec.edges.some((other) => other.from === e.to && other.to === e.from);
    const lane = reverse ? dir * 14 : 0;
    if (label.bypass) {
      const y = label.h / 2 + 4;
      return { d: 'M' + ax + ',' + a.y + ' V' + y + ' H' + bx + ' V' + (b.y - 2), mx: (ax + bx) / 2, my: y, ...label };
    }
    if (!horizontal) {
      const y1 = ay + (dir * a.h) / 2,
        y2 = by - (dir * b.h) / 2;
      return { d: 'M' + ax + ',' + y1 + ' V' + (y2 - dir * 2), mx: ax, my: (y1 + y2) / 2, ...label };
    }
    const x1 = ax + (dir * a.w) / 2,
      x2 = bx - (dir * b.w) / 2;
    const y1 = ay + lane,
      y2 = by + lane;
    const mx = (x1 + x2) / 2,
      my = (y1 + y2) / 2;
    // Anchor sloped links toward the destination's side of each box.
    const slope = Math.sign(y2 - y1) * Math.min(15, Math.abs(y2 - y1) / 4);
    const d = 'M' + x1 + ',' + (y1 + slope) + ' L' + (x2 - 2 * dir) + ',' + (y2 - slope);
    return { d, mx, my, ...label };
  });
  const H = top + (Math.max(0, ...spec.nodes.map((n) => n.row)) + 1) * rowHeight;
  return { W: x, H, boxes, labels, edges };
}
