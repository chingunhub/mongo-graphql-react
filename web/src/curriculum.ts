import { createContext, useContext } from 'react';
import type { CurriculumData, ItemSummary, ModuleSummary } from './api';

export interface CurriculumState {
  data: CurriculumData | null;
  refresh: () => Promise<void>;
  find: (key: string) => { mod: ModuleSummary; item: ItemSummary; index: number } | null;
  neighbors: (key: string) => { prev?: ItemSummary; next?: ItemSummary };
}
export const CurriculumContext = createContext<CurriculumState>(null!);
export const useCurriculum = () => useContext(CurriculumContext);

export function partColor(part: string) {
  if (/mongo/i.test(part)) return 'var(--mongo)';
  if (/client|react/i.test(part)) return 'var(--react)';
  if (/graphql|server/i.test(part)) return 'var(--gql)';
  return 'var(--forge)';
}
