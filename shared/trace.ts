/** A bounded, visual account of one public playground execution. No hidden-test data. */
export type TraceLayer = 'document' | 'query' | 'request' | 'resolver' | 'batch' | 'console' | 'cache' | 'service';
export interface TraceName {
  key: string;
  label: string;
  owner?: string;
  count?: number;
}
export interface TraceBatch {
  requested: TraceName[];
  rows: TraceName[];
  returned: TraceName[];
  size: number;
  count?: number;
  // A scalar count is a value, not a document ID. Never compare these by ID.
  values?: boolean;
}
export interface TraceStep {
  label?: string;
  logIndex?: number;
  id: number;
  layer: TraceLayer;
  title: string;
  state: 'waiting' | 'ok' | 'error';
  detail?: string;
  result?: string;
  source?: { file: string; line: number };
  request?: number;
  parent?: number;
  batch?: TraceBatch;
  fields?: string[];
  after?: string[];
}
export interface RunTrace {
  steps: TraceStep[];
  trimmed: boolean;
  example?: 'newsroom' | 'board';
  board?: BoardPicture;
}

export const statuses = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'] as const;
export const priorities = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'] as const;
export interface BoardCard {
  key: number;
  title: string;
  status: (typeof statuses)[number];
  priority: (typeof priorities)[number];
}
export interface BoardPicture {
  input: BoardCard[];
  result?: { order: string[]; columns: Partial<Record<BoardCard['status'], number[]>>; changed: boolean };
}
