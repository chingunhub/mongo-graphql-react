export type Evidence = [layer: string, observed: string, fixed?: string];
export type Incident = {
  title: string;
  goal: string;
  clue: string;
  explanation: string;
  rows: Evidence[];
};
export type Pair = [Incident, Incident];

export function incident(
  title: string,
  goal: string,
  clue: string,
  explanation: string,
  ...rows: Evidence[]
): Incident {
  return { title, goal, clue, explanation, rows };
}

export const firstFork = (caseFile: Incident) =>
  caseFile.rows.findIndex((row) => row[2] !== undefined && row[1] !== row[2]);

export interface Practice {
  // Local, optional activity. Completing it never submits code or unlocks a step.
  firstTry: boolean;
  solved: boolean;
  next: 0 | 1;
  due: number;
  streak: number;
}

const DAY = 24 * 60 * 60 * 1000;

export function rememberAttempt(
  previous: Practice | undefined,
  edition: number,
  firstTry: boolean,
  solved: boolean,
  now = Date.now(),
): Practice {
  const streak = solved && firstTry ? Math.min(3, (previous?.streak ?? 0) + 1) : 0;
  return {
    firstTry,
    solved,
    next: edition === 1 ? 0 : 1,
    due: now + (streak === 0 ? 1 : streak === 1 ? 3 : streak === 2 ? 7 : 14) * DAY,
    streak,
  };
}

export type CaseBook = Record<string, Practice | undefined>;
export function dueCase(book: CaseBook, modules: number[], now = Date.now()) {
  return modules
    .filter((n) => Number.isFinite(book[n]?.due) && book[n]!.due <= now)
    .sort((a, b) => book[a]!.due - book[b]!.due)[0];
}
