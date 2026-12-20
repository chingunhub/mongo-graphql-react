import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, CornerDownLeft, FlaskConical, NotebookPen, PanelsTopLeft, Search, X } from 'lucide-react';
import { useCurriculum } from '../curriculum';
import { currentLanguage } from '../i18n';
import { navigate } from '../router';
import { KindIcon } from './Sidebar';
import { recall, say } from './Workbench';
import { isDone } from './moduleProgress';
import { notesKey, type ReadingTarget } from '../study';
import type { ItemSummary, ModuleSummary } from '../api';

type Group = 'course' | 'examples' | 'notes';
type Entry = {
  mod: ModuleSummary;
  item: ItemSummary;
  group: Group;
  title: string;
  hint: string;
  terms: string;
  target?: ReadingTarget;
  lab?: boolean;
};

export function Finder({ close }: { close: () => void }) {
  const { data } = useCurriculum();
  const [group, switchTo] = useState<Group>('course');
  const [term, setTerm] = useState('');
  const [selected, select] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const lang = currentLanguage();
  const entries = useMemo(() => {
    const all: Record<Group, Entry[]> = { course: [], examples: [], notes: [] };
    for (const mod of data?.modules ?? [])
      for (const item of mod.items) {
        const base = [
          mod.number,
          mod.id,
          mod.title,
          mod.part,
          item.title,
          item.key,
          item.kind,
          item.workspace,
          item.summary,
          item.kind === 'bughunt' ? 'bug hunt' : '',
        ].join(' ');
        all.course.push({
          mod,
          item,
          group: 'course',
          title: item.title,
          terms: base,
          hint:
            mod.title +
            ' · ' +
            item.kind +
            (item.locked ? ' · ' + say('Locked', 'Түгжээтэй') : isDone(item) ? ' · ✓' : ''),
        });
        if (item.kind !== 'lesson') continue;
        for (const [example, d] of (item.examples ?? []).entries()) {
          const kind =
            d.type === 'lab' ? say('Lab', 'Туршилт') : d.type === 'query' ? 'GraphQL' : say('Diagram', 'Зураг');
          all.examples.push({
            mod,
            item,
            group: 'examples',
            title: d.title,
            terms: [base, d.kind, d.title, kind].join(' '),
            hint: kind + ' · ' + item.title,
            target: { example },
            lab: d.type !== 'walkthrough',
          });
        }
        const notes = recall<Record<string, string>>(notesKey(item.key, lang), {});
        for (const [heading, text] of Object.entries(notes ?? {})) {
          if (typeof text !== 'string' || !text.trim()) continue;
          all.notes.push({
            mod,
            item,
            group: 'notes',
            title: text.trim(),
            terms: [base, heading, text].join(' '),
            hint: heading + ' · ' + item.title,
            target: { heading },
          });
        }
      }
    return all;
  }, [data, lang]);
  const results = useMemo(() => {
    const q = term.toLowerCase().trim();
    const words = q.split(/\s+/);
    const all = group === 'course' && q ? [...entries.course, ...entries.examples, ...entries.notes] : entries[group];
    if (!q) return all;
    const score = (r: Entry) => {
      const title = r.title.toLowerCase();
      return (
        (title === q ? 10 : 0) +
        (r.group === 'course' ? 1 : 0) +
        words.reduce((s, w) => s + (title.startsWith(w) ? 4 : title.includes(w) ? 2 : 0), 0)
      );
    };
    return all.filter((r) => words.every((w) => r.terms.toLowerCase().includes(w))).sort((a, b) => score(b) - score(a));
  }, [group, term, entries]);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector('input')?.focus();
    return () => el.close();
  }, []);
  useEffect(() => {
    dialog.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selected, term, group]);
  function visit(i: number) {
    if (!results[i]) return;
    close();
    void navigate('/learn/' + results[i].item.key, results[i].target);
  }
  const title = say('Find a lesson or exercise', 'Хичээл эсвэл дасгал хайх');
  const tabs = [
    ['course', say('Course', 'Хичээл')],
    ['examples', say('Examples', 'Жишээ')],
    ['notes', say('My notes', 'Миний тэмдэглэл')],
  ] as const;
  return (
    <dialog
      ref={dialog}
      className="course-finder"
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="finder-search">
        <Search size={20} />
        <input
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="finder-list"
          aria-activedescendant={results[selected] ? 'match-' + selected : undefined}
          aria-label={title}
          value={term}
          placeholder={
            group === 'notes'
              ? say('Search your notes', 'Тэмдэглэл хайх')
              : group === 'examples'
                ? say('Find an example', 'Жишээ хайх')
                : say('Search lessons, examples and notes', 'Хичээл, жишээ, тэмдэглэл хайх')
          }
          onChange={(e) => {
            setTerm(e.target.value);
            select(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') {
              e.preventDefault();
              visit(selected);
            }
            if (!results.length || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
            e.preventDefault();
            select((selected + (e.key === 'ArrowUp' ? -1 : 1) + results.length) % results.length);
          }}
        />
        <button type="button" className="icon-btn" title="Close" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div className="finder-tabs">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            aria-pressed={group === key}
            onClick={() => {
              select(0);
              switchTo(key);
              dialog.current?.querySelector('input')?.focus();
            }}
          >
            {label}
            {key !== 'course' && <small>{entries[key].length}</small>}
          </button>
        ))}
      </div>
      <div id="finder-list" role="listbox">
        {!results.length && (
          <p className="finder-empty">
            {group === 'notes' && !entries.notes.length
              ? say(
                  'Use Note in a lesson. Your notes in this language will appear here on this browser.',
                  'Хичээл дотор Тэмдэглэх товчийг дарна уу. Энэ хэлний тэмдэглэлүүд энд харагдана.',
                )
              : say(
                  'No matches. Try a topic like “cache” or a module number.',
                  'Олдсонгүй. Сэдэв эсвэл модулийн дугаараар хайгаарай.',
                )}
          </p>
        )}
        {results.map(({ mod, item, title, hint, group: g, lab }, i) => (
          <button
            type="button"
            tabIndex={-1}
            id={'match-' + i}
            role="option"
            aria-selected={selected === i}
            key={g + item.key + i}
            onClick={() => visit(i)}
          >
            {g === 'notes' ? (
              <NotebookPen size={16} />
            ) : g === 'examples' ? (
              lab ? (
                <FlaskConical size={16} />
              ) : (
                <PanelsTopLeft size={16} />
              )
            ) : (
              <KindIcon item={item} />
            )}
            <span>
              <strong>{title}</strong>
              <small>
                {mod.number} · {hint}
              </small>
            </span>
            {selected === i ? <CornerDownLeft size={15} /> : <ArrowUpRight size={14} />}
          </button>
        ))}
      </div>
      <div className="finder-footer">
        <span>
          {results.length} {say('results', 'үр дүн')}
        </span>
        <span>{say('↑ ↓ to choose · Enter to open · Esc to close', '↑ ↓ сонгоно · Enter нээнэ · Esc хаана')}</span>
      </div>
    </dialog>
  );
}
