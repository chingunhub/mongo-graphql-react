import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronRight, CircleHelp, FileSearch2, ScanLine, X } from 'lucide-react';
import { readCase } from '../cases/catalog';
import { firstFork, rememberAttempt, type CaseBook } from '../cases/model';
import { currentLanguage } from '../i18n';
import { remember, recall, say } from './Workbench';
import { practiceKey } from './CasePractice';

export default function CaseDialog({ number, close }: { number: number; close: (answered: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [answered, complete] = useState(false);
  const [edition, next] = useState<0 | 1>(() => (recall<CaseBook>(practiceKey, {})?.[number]?.next === 1 ? 1 : 0));
  const [round, advance] = useState(1);
  const [pick, choose] = useState<number | null>(null);
  const [hint, reveal] = useState(false);
  const [view, viewMode] = useState<'compare' | 'observed' | 'fixed'>('compare');
  const [saved, store] = useState(true);
  const story = readCase(number, edition, currentLanguage());
  const fork = firstFork(story);
  const right = pick === fork;
  const finish = () => close(answered);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const select = (i: number) => {
    if (right) return;
    const solved = i === fork;
    // Only the first unaided choice changes scheduling. Correcting the same
    // case is useful feedback, but does not turn an assisted solve into recall.
    const record = recall<CaseBook>(practiceKey, {}) ?? {};
    if (pick === null) {
      record[number] = rememberAttempt(record[number], edition, solved && !hint, solved);
      complete(true);
    } else if (solved && record[number]) {
      record[number] = { ...record[number]!, solved: true };
    }
    store(remember(practiceKey, record));
    choose(i);
  };
  const again = () => {
    next(edition === 0 ? 1 : 0);
    advance(2);
    choose(null);
    reveal(false);
    viewMode('compare');
    if (dialog.current) dialog.current.scrollTop = 0;
    dialog.current?.querySelector<HTMLElement>('h2')?.focus();
  };
  return (
    <dialog
      className="case-desk"
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        finish();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) finish();
      }}
    >
      <div className="case-sheet">
        <div className="case-banner">
          <FileSearch2 size={18} />
          {say('Case', 'Жишээ')} {String(number).padStart(2, '0')}
          {edition === 1 ? 'B' : 'A'}
          <span>{say('Optional practice', 'Нэмэлт дасгал')}</span>
          <button type="button" className="icon-btn" title={say('Close case', 'Хаах')} onClick={finish}>
            <X size={18} />
          </button>
        </div>
        <h2 id={titleId} tabIndex={-1}>
          {story.title}
        </h2>
        <p>{story.goal}</p>
        <div className="case-prompt">
          {right ? (
            <>
              <span>
                <Check size={16} />
                {say('First change', 'Эхний өөрчлөлт')} · {fork + 1}
              </span>
              <div className="case-switch">
                {(['observed', 'compare', 'fixed'] as const).map((m, i) => (
                  <button key={m} type="button" aria-pressed={view === m} onClick={() => viewMode(m)}>
                    {[say('Before', 'Өмнө'), say('Compare', 'Харьцуулах'), say('After', 'Дараа')][i]}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <span>
              <ScanLine size={16} />
              {say('Select the first step that went wrong.', 'Алдаа анх гарсан алхмыг сонгоорой.')}
            </span>
          )}
        </div>
        <div className={'case-evidence ' + (right ? 'case-' + view : 'choose')} key={edition}>
          {story.rows.map(([name, before, after], i) => {
            const changed = after !== undefined;
            const status = !right
              ? i === pick
                ? 'inspect'
                : ''
              : i === fork
                ? 'fork'
                : changed
                  ? 'effect'
                  : 'unchanged';
            return (
              <button
                type="button"
                key={i}
                className={'case-row ' + status}
                disabled={right}
                aria-pressed={i === pick}
                onClick={() => select(i)}
              >
                <span className="row-no">{right && i === fork ? <Check size={14} /> : i + 1}</span>
                <b>{name}</b>
                <span className="case-value">
                  {(!right || !changed || view !== 'fixed') && (
                    <code className={right && changed ? 'was' : ''}>{before}</code>
                  )}
                  {right && changed && view === 'compare' && <ArrowRight size={15} />}
                  {right && changed && view !== 'observed' && <code className="became">{after}</code>}
                </span>
                {!right && <ChevronRight size={14} />}
              </button>
            );
          })}
        </div>
        <div className={'case-help ' + (right ? 'solved' : '')} aria-live="polite">
          {right ? (
            <p>{story.explanation}</p>
          ) : (
            <>
              {pick !== null && (
                <p>
                  {pick < fork
                    ? say(
                        'This still fits the goal. Follow it one step further.',
                        'Энэ алхам одоогоор зөв байна. Цааш нь дагаад үзээрэй.',
                      )
                    : say(
                        'You caught a symptom. Which earlier step produced it?',
                        'Үр дагаврыг нь оллоо. Өмнөх аль алхмаас болсон бэ?',
                      )}
                </p>
              )}
              {hint && <p>{story.clue}</p>}
            </>
          )}
        </div>
        <div className="case-actions">
          {!right
            ? !hint && (
                <button type="button" className="icon-btn" onClick={() => reveal(true)}>
                  <CircleHelp size={15} />
                  {say('One clue', 'Нэг санамж')}
                </button>
              )
            : round === 1 && (
                <button type="button" className="btn small" onClick={again}>
                  {say('Try another case', 'Өөр жишээ')}
                  <ArrowRight size={15} />
                </button>
              )}
          <button className={'btn small ' + (right ? 'primary' : '')} type="button" onClick={finish}>
            {right ? say('Done', 'Дуусах') : say('Back', 'Буцах')}
          </button>
        </div>
        {!saved && (
          <small>
            {say('Storage is unavailable. You can still practice.', 'Хадгалах боломжгүй ч дасгалаа хийж болно.')}
          </small>
        )}
      </div>
    </dialog>
  );
}
