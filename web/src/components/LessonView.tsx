import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  List,
  NotebookPen,
  PanelsTopLeft,
  X,
} from 'lucide-react';
import { api, type LessonData } from '../api';
import { useCurriculum } from '../curriculum';
import { currentLanguage, t } from '../i18n';
import { Markdown } from './Markdown';
import { beforeNavigate, navigate, onLinkClick, onReaderReady } from '../router';
import { courseUrl } from '../profile';
import { bookmarkKey, notesKey, pagesFor, type Bookmark, type ReadingTarget } from '../study';
import { examplesIn } from '../../../shared/examples';
import { recall, remember, say, usePreference } from './Workbench';
import { ReadingScope } from './ReadingState';
import { askMentor } from './MentorDesk';
import { CasePractice } from './CasePractice';
import { lessonView, useTutorView } from '../tutorView';

export function LessonView({ itemKey }: { itemKey: string }) {
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    setError('');
    api.item<LessonData>(itemKey).then(
      (value) => {
        if (current) setLesson(value);
      },
      (e) => {
        if (current) setError(e.message);
      },
    );
    return () => {
      current = false;
    };
  }, [itemKey, attempt]);
  if (error)
    return (
      <div role="alert" className="locked-screen">
        {error}{' '}
        <button className="btn" onClick={() => retry((n) => n + 1)}>
          Retry
        </button>
      </div>
    );
  return lesson ? (
    <Reader lesson={lesson} itemKey={itemKey} />
  ) : (
    <div className="reading-load" role="status">
      <span className="spinner" />
    </div>
  );
}

function Reader({ itemKey, lesson }: { itemKey: string; lesson: LessonData }) {
  const { find, neighbors, refresh } = useCurriculum();
  const ctx = find(itemKey);
  const { prev, next } = neighbors(itemKey);
  const lang = currentLanguage();
  const key = bookmarkKey(itemKey, lang);
  const pages = useMemo(() => pagesFor(lesson.body, lesson.minutes, say('Overview', 'Тойм')), [lesson, lang]);
  const demos = useMemo(
    () => pages.flatMap((p, part) => examplesIn(p.text).map((ex, num) => ({ ...ex, part, num }))),
    [pages],
  );
  const prior = useMemo(() => recall<Bookmark | null>(key, null), [key]);
  const [index, setIndex] = useState(() => {
    if (!prior || !Number.isInteger(prior.step)) return 0;
    if (pages[prior.step]?.title === prior.heading) return prior.step;
    return Math.max(
      0,
      pages.findIndex((p) => p.title === prior.heading),
    );
  });
  const [all, setAll] = usePreference('read-all', false);
  const [visited, visit] = useState(() => new Set([index]));
  const [noteOpen, toggleNotes] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  useTutorView({ key: itemKey, read: () => lessonView(scroll.current, index) });
  const menu = useRef<HTMLDetailsElement>(null);
  const demoMenu = useRef<HTMLDetailsElement>(null);
  const demoNumber = useRef<number | null>(null);
  const focusNote = useRef(false);
  const noteArea = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<number | null>(prior?.offset ?? 0);
  const noteKey = notesKey(itemKey, lang);
  const [notes, changeNotes] = useState<Record<string, string>>(() => recall(noteKey, {}));
  const [stored, setStored] = useState(true);
  const page = pages[index];
  const last = index === pages.length - 1;
  const select = useCallback(
    (n: number, full = all) => {
      if (n < 0 || n >= pages.length) return;
      if (menu.current) menu.current.open = false;
      if (demoMenu.current) demoMenu.current.open = false;
      pending.current = 0;
      if (all !== full) setAll(full);
      setIndex(n);
      visit((old) => new Set(old).add(n));
    },
    [pages, all, setAll],
  );
  const save = useCallback(
    (pos: number, offset: number) => {
      const p = pages[pos];
      remember(key, {
        step: pos,
        heading: p.title,
        total: pages.length,
        minutes: p.minutes,
        offset,
      } satisfies Bookmark);
    },
    [pages, key],
  );
  const openTarget = useCallback(
    (target: ReadingTarget) => {
      if ('example' in target) {
        const demo = demos[target.example];
        if (!demo) return;
        demoNumber.current = demo.num;
        toggleNotes(false);
        select(demo.part);
      } else {
        const num = pages.findIndex((p) => p.title === target.heading);
        if (num < 0) return;
        focusNote.current = true;
        toggleNotes(true);
        select(num);
      }
    },
    [pages, demos, select],
  );
  useEffect(() => onReaderReady(itemKey, openTarget), [itemKey, openTarget]);

  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el || pending.current === null) return;
    const section = el.querySelector<HTMLElement>('[data-part="' + index + '"]');
    const start = all && index > 0 && section ? Math.max(0, section.offsetTop - 18) : 0;
    el.scrollTop = start + Math.max(0, pending.current);
    pending.current = null;
    if (demoNumber.current !== null) {
      const demo = section?.querySelectorAll<HTMLElement>('.lesson-example')[demoNumber.current];
      demoNumber.current = null;
      if (demo) {
        el.scrollTop += demo.getBoundingClientRect().top - el.getBoundingClientRect().top - 16;
        demo.focus({ preventScroll: true });
      }
    }
    if (focusNote.current) {
      noteArea.current?.focus({ preventScroll: true });
      focusNote.current = false;
    }
    save(index, Math.max(0, el.scrollTop - start));
  }, [index, all, visited, save]);

  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout>;
    const record = (unmount = false) => {
      if (pending.current !== null) return;
      const parts = [...el.querySelectorAll<HTMLElement>('[data-part]')];
      const bottom = el.scrollTop > 0 && el.clientHeight + el.scrollTop >= el.scrollHeight - 2;
      const here = all
        ? bottom
          ? parts.at(-1)
          : parts.filter((p) => p.offsetTop <= el.scrollTop + 55).at(-1)
        : undefined;
      const at = all ? Number(here?.dataset.part ?? 0) : index;
      if (!unmount && all && at !== index) setIndex(at);
      save(at, Math.max(0, el.scrollTop - (all && at > 0 && here ? here.offsetTop - 18 : 0)));
    };
    const scrollEnd = () => {
      clearTimeout(timer);
      timer = setTimeout(record, 130);
    };
    el.addEventListener('scroll', scrollEnd);
    const flush = () => record(true);
    const remove = beforeNavigate(async () => flush());
    window.addEventListener('pagehide', flush);
    return () => {
      remove();
      window.removeEventListener('pagehide', flush);
      el.removeEventListener('scroll', scrollEnd);
      clearTimeout(timer);
    };
  }, [all, index, save]);

  useEffect(() => {
    const dismiss = (e: Event) => {
      for (const ref of [menu, demoMenu])
        if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false;
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menu.current?.open) menu.current.open = false;
      if (e.key === 'Escape' && demoMenu.current?.open) demoMenu.current.open = false;
      if (
        !e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.isComposing ||
        e.defaultPrevented ||
        (e.target as HTMLElement)?.closest?.('input,textarea,select,dialog,.mentor-host,[contenteditable]')
      )
        return;
      if (e.key === 'PageUp' || e.key === 'PageDown') {
        e.preventDefault();
        select(index + (e.key === 'PageUp' ? -1 : 1));
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    window.addEventListener('keydown', keys);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      window.removeEventListener('keydown', keys);
    };
  }, [index, select]);

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (!lesson.done) await api.completeLesson(itemKey);
      await refresh();
      await navigate(next ? '/learn/' + next.key : '/');
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  const title = page.title;
  const editNote = (body: string) => {
    const state = { ...notes, [title]: body };
    changeNotes(state);
    setStored(remember(noteKey, state));
  };
  const ask = () => {
    const selection = window.getSelection();
    const phrase =
      selection && scroll.current?.contains(selection.anchorNode) ? selection.toString().trim().slice(0, 850) : '';
    askMentor(
      itemKey,
      say('I’m on “', 'Одоо “') +
        title +
        say(
          '”. Can we work through one concrete example at a time? Begin by asking me what I predict.',
          '” хэсэг дээр байна. Нэг жишээ сонгоод эхлээд надаар таалгаж болох уу?',
        ) +
        (phrase ? '\n\n' + phrase : ''),
    );
  };

  return (
    <div className="reader">
      <div className="reading-tools">
        <div className="reading-top">
          <details className="outline" ref={menu}>
            <summary title={say('Lesson outline', 'Хичээлийн бүтэц')}>
              <List size={17} />
              <span>
                {say('Part', 'Хэсэг')} {index + 1} / {pages.length}
              </span>
              <ChevronDown size={13} />
            </summary>
            <div className="outline-list">
              <strong>{lesson.title}</strong>
              {pages.map((part, i) => (
                <button key={i} type="button" onClick={() => select(i)} aria-current={i === index ? 'step' : undefined}>
                  <small>{String(i + 1).padStart(2, '0')}</small>
                  <span>{part.title}</span>
                  {notes[part.title] ? (
                    <NotebookPen size={14} />
                  ) : part.interactive ? (
                    <PanelsTopLeft size={14} />
                  ) : null}
                  <small>
                    {part.minutes} {say('min', 'мин')}
                  </small>
                </button>
              ))}
            </div>
          </details>
          <span className="reader-clock">
            <Clock3 size={13} /> ~{all ? lesson.minutes : page.minutes} {say('min', 'мин')}
          </span>
          <span className="reader-spacer" />
          {demos.length > 0 && (
            <details className="outline examples" ref={demoMenu}>
              <summary title={say('Jump to an example', 'Жишээ рүү очих')}>
                <PanelsTopLeft size={16} />
                <span>
                  {say('Examples', 'Жишээнүүд')} · {demos.length}
                </span>
              </summary>
              <div className="outline-list">
                {demos.map((d, i) => (
                  <button type="button" key={i} onClick={() => openTarget({ example: i })}>
                    <small>
                      {say('Part', 'Хэсэг')} {d.part + 1}
                    </small>
                    <span>{d.title}</span>
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
            </details>
          )}
          {pages.length > 1 && (
            <button
              className="icon-btn"
              onClick={() => select(index, !all)}
              title={all ? 'Read in sections' : 'Read the full lesson'}
              aria-pressed={all}
            >
              <BookOpen size={16} />
              <span>{all ? say('Sections', 'Хэсгүүд') : say('Full lesson', 'Бүтнээр')}</span>
            </button>
          )}
          <button
            className="icon-btn"
            onClick={() => toggleNotes((v) => !v)}
            title={say('My note', 'Тэмдэглэл')}
            aria-pressed={noteOpen}
          >
            <NotebookPen size={16} />
            <span>
              {say('Note', 'Тэмдэглэх')}
              {notes[title] ? ' · 1' : ''}
            </span>
          </button>
          <button
            className="icon-btn"
            title={say('Ask about this part', 'Энэ хэсгийг асуух')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={ask}
          >
            <CircleHelp size={16} />
            <span>{say('Ask', 'Асуу')}</span>
          </button>
        </div>
        <nav className="part-track" aria-label={say('Sections', 'Хэсгүүд')}>
          {pages.map((part, i) => (
            <button
              key={i}
              title={part.title}
              aria-label={part.title}
              aria-current={index === i ? 'step' : undefined}
              className={index > i ? 'behind' : ''}
              onClick={() => select(i)}
            />
          ))}
        </nav>
      </div>
      {noteOpen && (
        <div className="reader-note">
          <label>
            {say('Explain it in your own words', 'Өөрийн үгээр тайлбарла')} · {title}
            <textarea
              ref={noteArea}
              rows={2}
              value={notes[title] ?? ''}
              maxLength={2400}
              placeholder={say(
                'What would you look for if this broke tomorrow?',
                'Маргааш энэ эвдэрвэл юуг нь шалгах вэ?',
              )}
              onChange={(e) => editNote(e.target.value)}
            />
          </label>
          <button className="icon-btn" onClick={() => toggleNotes(false)} aria-label="Close note">
            <X size={17} />
          </button>
          <small role="status">
            {stored
              ? say('Private to this browser', 'Зөвхөн энэ хөтөч дээр')
              : say('Could not save in this browser', 'Энэ хөтөч дээр хадгалсангүй')}
          </small>
        </div>
      )}
      <div className="reader-scroll" ref={scroll}>
        <article className="lesson-page">
          <div className="crumbs">
            {t('lesson.crumb', { number: ctx?.mod.number ?? '', title: ctx?.mod.title ?? '' })}
            {lesson.done && (
              <span>
                <Check size={14} />
                {t('lesson.completed')}
              </span>
            )}
          </div>
          <h1 className={index > 0 && !all ? 'reader-small-title' : ''}>{lesson.title}</h1>
          {pages.map((part, i) =>
            all || visited.has(i) ? (
              <section key={i} data-part={i} hidden={!all && i !== index} className="reading-part">
                <ReadingScope name={key + '-' + i}>
                  <Markdown authored text={part.text} />
                </ReadingScope>
              </section>
            ) : null,
          )}
          {(last || all) && ctx && ctx.mod.items.filter((i) => i.kind === 'lesson').at(-1)?.key === itemKey && (
            <div className="case-coda">
              <CasePractice number={ctx.mod.number} />
            </div>
          )}
          {(last || all) && (
            <footer className="finish-lesson">
              <div>
                <b>
                  {lesson.done ? say('Already completed', 'Үзсэн хичээл') : say('End of lesson', 'Хичээлийн төгсгөл')}
                </b>
                {next && (
                  <small>
                    {say('Next', 'Дараа')} · {next.title}
                  </small>
                )}
              </div>
              <button className="btn primary" disabled={busy} onClick={finish}>
                {lesson.done ? say('Continue', 'Үргэлжлүүлэх') : say('Finish lesson', 'Дуусгах')}{' '}
                <ArrowRight size={16} />
              </button>
            </footer>
          )}
          {error && (
            <p role="alert" className="callout caution">
              {error}
            </p>
          )}
        </article>
      </div>
      <div className="reader-foot">
        <div>
          {index > 0 ? (
            <button className="icon-btn" title={pages[index - 1].title} onClick={() => select(index - 1)}>
              <ArrowLeft size={16} />
              {say('Back', 'Өмнөх')}
            </button>
          ) : prev ? (
            <a className="icon-btn" title={prev.title} href={courseUrl('/learn/' + prev.key)} onClick={onLinkClick}>
              <ArrowLeft size={16} />
              {say('Previous', 'Өмнөх')}
            </a>
          ) : null}
        </div>
        {last ? (
          <a className="icon-btn" href={courseUrl('/')} onClick={onLinkClick}>
            {say('Save my place & exit', 'Хадгалаад гарах')}
          </a>
        ) : (
          <button type="button" className="part-next" onClick={() => select(index + 1)}>
            <small>{say('Next', 'Дараа')}</small>
            <span>{pages[index + 1].title}</span>
            <ArrowRight size={17} />
          </button>
        )}
      </div>
    </div>
  );
}
