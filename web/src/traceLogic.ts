import type { RunTrace, TraceBatch, TraceName, TraceStep } from '../../shared/trace';

export interface Slot {
  index: number;
  want: TraceName;
  got?: TraceName;
  expected: string;
  from: number;
  matches: boolean | undefined;
}

export function joinSlots(batch: TraceBatch, newsroom = false): Slot[] {
  const partial = batch.size > batch.requested.length;
  return batch.requested.map((want, index) => {
    const got = batch.returned[index];
    const source = batch.rows.findIndex((row) => row.key === want.key);
    const row = batch.rows[source];
    const blank = source < 0 && !partial;
    // For counts, a numeral doesn't identify the row it came from. Highlight the
    // row requested by key, and never invent a causal link between equal counts.
    const from = batch.values ? source : got && got.key !== '?' ? batch.rows.findIndex((r) => r.key === got.key) : -1;
    let matches: boolean | undefined;
    let expected = want.label;
    if (newsroom && batch.values && (blank || row?.count != null)) {
      expected = String(row?.count ?? 0);
      matches = got?.label === expected;
    } else if (newsroom && !batch.values && blank) {
      expected = 'null';
      matches = got?.key === 'null';
    } else if (newsroom && !batch.values && source >= 0) {
      matches = got?.key === want.key;
    } else if (!got && batch.count !== undefined && index >= batch.count) matches = false;
    return { index, want, got, expected, from, matches };
  });
}

export function batchProblem(step: TraceStep, newsroom: boolean) {
  return !!step.batch && (step.state === 'error' || joinSlots(step.batch, newsroom).some((s) => s.matches === false));
}

export function mainStep(trace: RunTrace) {
  const steps = trace.steps;
  return (
    steps.find((s) => batchProblem(s, trace.example === 'newsroom')) ??
    steps.find((s) => s.batch) ??
    steps.find((s) => s.state === 'error') ??
    steps.find((s) => s.layer === 'request') ??
    steps.find((s) => s.layer === 'query') ??
    steps[0]
  );
}

type Logs = readonly { text: string }[];
export function firstChange(a: RunTrace, b: RunTrace, before?: Logs, after?: Logs) {
  const key = ({ layer, title, detail, result, state, batch, fields, after, logIndex }: TraceStep, logs?: Logs) => {
    // MongoDB does not guarantee the order of group output. Compare the
    // observed set but keep the exact slot order of requests and responses.
    const slots = batch && { ...batch, rows: [...batch.rows].sort((x, y) => x.key.localeCompare(y.key)) };
    return JSON.stringify([
      layer,
      title,
      detail,
      result,
      state,
      slots,
      fields,
      after,
      logIndex !== undefined && logs?.[logIndex]?.text,
    ]);
  };
  // A request's result is recorded back onto its starting step. Prefer a
  // difference inside that operation to a later consequence at its boundary.
  let summary: { index: number; prev: TraceStep; next: TraceStep } | undefined;
  for (let i = 0; i < Math.max(a.steps.length, b.steps.length); i++) {
    const prev = a.steps[i],
      next = b.steps[i];
    if (summary && (prev?.request !== summary.prev.request || next?.request !== summary.next.request)) return summary;
    if (!prev || !next) return { index: i, prev, next };
    if (key(prev, before) === key(next, after)) continue;
    if (
      prev.layer === 'request' &&
      next.layer === 'request' &&
      prev.request === next.request &&
      prev.detail === next.detail
    ) {
      summary = { index: i, prev, next };
    } else return { index: i, prev, next };
  }
  return summary;
}

export function changedSlot(prev?: TraceStep, next?: TraceStep) {
  if (!prev?.batch || !next?.batch) return;
  const a = prev.batch.returned,
    b = next.batch.returned;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i]?.key !== b[i]?.key || a[i]?.label !== b[i]?.label)
      return { slot: i + 1, from: a[i]?.label ?? '—', to: b[i]?.label ?? '—' };
  }
}

export function stepSummary(step?: TraceStep) {
  if (!step) return 'No corresponding step';
  if (step.batch) return step.title + ' → ' + (step.batch.returned.map((r) => r.label).join(', ') || 'no values');
  return [step.title, step.detail, step.result].filter(Boolean).join(' · ');
}

export function mentorQuestion(step: TraceStep, trace: RunTrace) {
  const issue = step.batch && joinSlots(step.batch, trace.example === 'newsroom').find((s) => s.matches === false);
  const source = step.source ? ' (' + step.source.file + ' line ' + step.source.line + ')' : '';
  return (
    'In my playground, step ' +
    step.id +
    source +
    ' shows ' +
    stepSummary(step).slice(0, 300) +
    (issue
      ? '. Slot ' +
        (issue.index + 1) +
        ' expected ' +
        issue.expected +
        ' and received ' +
        (issue.got?.label ?? 'nothing')
      : '') +
    '. Help me reason through what happened. Ask me one question before giving a hint.'
  );
}
