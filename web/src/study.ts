import type { CurriculumData, ItemSummary } from './api';
import { isDone } from './components/moduleProgress';
export { pagesFor, type Page } from '../../shared/reading';

export type Bookmark = { step: number; total: number; heading: string; offset?: number; minutes?: number };
export const bookmarkKey = (item: string, lang: string) => 'bookmark-' + lang + '-' + item;
export const notesKey = (item: string, lang: string) => 'notes-' + lang + '-' + item;
export type ReadingTarget = { example: number } | { heading: string };

export function suggested(data: CurriculumData) {
  const items = data.modules.flatMap((m) => m.items);
  const pending = (i: ItemSummary) => !i.locked && !isDone(i);
  const recent = items.find((i) => i.key === data.lastVisited);
  const module = data.modules.find((m) => m.items.includes(recent!));
  const first = items.find(pending);
  // When someone jumped straight to queues, finishing a lesson should keep
  // them in that part of the course, not send them back to Orientation.
  const nearby =
    recent && !recent.locked && module
      ? (module.items.slice(module.items.indexOf(recent)).find(pending) ??
        items
          .slice(items.indexOf(recent))
          .find((i) => pending(i) && data.modules.some((m) => m.stage === module.stage && m.items.includes(i))))
      : undefined;
  const next = nearby ?? first;
  const current = next ?? recent ?? items[0];
  return { current, recent, module: data.modules.find((m) => m.items.includes(current)), finished: !first };
}
