import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror, { type ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import { api, itemUrl, saveBody, type CompileError, type Files, type RunOutput, type TaskData } from '../api';
import { useCurriculum } from '../curriculum';
import { afterThis } from './moduleProgress';
import { Markdown } from './Markdown';
import { CodeBlock } from './CodeBlock';
import { useIsDark } from './useIsDark';
import { navigate, onLinkClick, beforeNavigate } from '../router';
import { createDraft } from '../draft';
import { courseUrl, onProfileLeave, savedKey, savedUrl } from '../profile';
import { Celebrate } from './Celebrate';
import { Milestone } from './Milestone';
import { milestones, type Milestone as MilestoneInfo } from '../../../shared/stages';
import { onUnloadFlush } from '../unloadGuard';
import { Splitter, usePaneSize } from './Splitter';
import { canFormat, editorExtensions, formatView } from './editorSetup';

import {
  ArrowRight,
  PanelsTopLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  CodeXml,
  ExternalLink,
  FileText,
  History,
  ListChecks,
  LockKeyhole,
  Maximize2,
  Minimize2,
  MonitorPlay,
  PanelLeftClose,
  Pin,
  Route,
  Search,
  Terminal,
  X,
} from 'lucide-react';
import { PaneWindow, PopButton, PopupNotice, recall, remember, say, usePopout, usePreference } from './Workbench';
import { askMentor } from './MentorDesk';
import { CompileErrors, ConsoleResults, TestsPanel } from './TaskOutput';
import { TraceReplay } from './TraceReplay';
import { Versions, useVersions } from './Versions';
import { fileLabel, findMarkers } from '../markers';
import { useTutorView } from '../tutorView';
import { sameFiles, verdict } from '../logbook';
import { ToolShelf } from './ToolShelf';
import { PreviewLab } from './PreviewLab';

type LeftTab = 'brief' | 'hints' | 'solution';
type BottomTab = 'console' | 'tests' | 'preview' | 'versions' | 'replay';
type Mode = 'brief' | 'code' | 'results';
type Edits = { tabs: string[]; active: string; offsets: Record<string, { cursor: number; scroll: number }> };

const KIND_LABEL = { drill: 'Drill', forge: 'Forge step', bughunt: 'Bug hunt' } as const;
const editorSetup = { tabSize: 2 };

function FileTree({
  files,
  active,
  readonly,
  focus,
  onOpen,
}: {
  files: string[];
  active: string;
  readonly: Set<string>;
  focus: Set<string>;
  onOpen: (p: string) => void;
}) {
  const [term, search] = useState('');
  // group by directory
  const sorted = files
    .filter((path) => path.toLowerCase().includes(term.toLowerCase()))
    .sort((a, b) => {
      const da = a.includes('/') ? 0 : 1;
      const db = b.includes('/') ? 0 : 1;
      return da - db || a.localeCompare(b);
    });
  let lastDir = '';
  const out: React.ReactNode[] = [];
  for (const p of sorted) {
    const dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
    const name = p.slice(p.lastIndexOf('/') + 1);
    if (dir !== lastDir) {
      if (dir)
        out.push(
          <div className="dir" key={'d' + dir}>
            ▾ {dir}/
          </div>,
        );
      else if (lastDir) out.push(<div className="dir" key="droot" style={{ marginTop: 6 }} />);
      lastDir = dir;
    }
    out.push(
      <button
        key={p}
        className={p === active ? 'active' : ''}
        style={{ paddingLeft: dir ? 12 + Math.min(3, dir.split('/').length) * 10 : 12 }}
        onClick={() => onOpen(p)}
        title={p}
      >
        {name}
        {readonly.has(p) ? <span className="ro">read-only</span> : focus.has(p) ? <span className="focus-dot" /> : null}
      </button>,
    );
  }
  return (
    <div className="filetree">
      <label>
        <Search size={14} />
        <input
          type="search"
          aria-label="Find a file"
          value={term}
          placeholder={say('Find a file', 'Файл хайх')}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && sorted[0]) onOpen(sorted[0]);
          }}
        />
      </label>
      {out.length ? out : <p className="empty">No files match.</p>}
    </div>
  );
}

export function TaskView({ itemKey, review = false }: { itemKey: string; review?: boolean }) {
  const [tutorUsed, setTutorUsed] = useState(false);
  useEffect(() => {
    if (review) return;
    const guided = (e: Event) => {
      if ((e as CustomEvent).detail === itemKey) setTutorUsed(true);
    };
    window.addEventListener('forge:mentored', guided);
    return () => window.removeEventListener('forge:mentored', guided);
  }, [itemKey, review]);
  const [task, setTask] = useState<TaskData | null>(null);
  const [revision, reloadTask] = useState(0);
  const [files, setFiles] = useState<Files>({});
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [active, setActive] = useState('');
  const [leftTab, setLeftTab] = useState<LeftTab>('brief');
  const [exampleOpen, showExample] = useState(false);
  const [bottomTab, setBottomTab] = useState<BottomTab>('console');
  const [mode, setMode] = useState<Mode>('brief');
  const [brief, setBrief] = useState(true);
  const [tree, setTree] = useState(false);
  const [wrap, setWrap] = usePreference('wrap', true);
  const [height, panelHeight] = useState<'min' | 'normal' | 'tall' | 'max'>('min');
  const [ranFiles, setRanFiles] = useState<Files | null>(null);
  const [testedFiles, setTestedFiles] = useState<Files | null>(null);
  const [pair, setPair] = useState<{ label: string; out: RunOutput } | null>(null);
  const [selected, select] = useState('');
  const briefWindow = usePopout('Brief', 590, 790);
  const outputWindow = usePopout('Results', 860, 650);
  const places = useRef<Edits['offsets']>({});
  const [recordKey, setRecordKey] = useState<string | null>(null);
  const tabStrip = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const filePop = useRef<HTMLDivElement>(null);
  const [runOut, setRunOut] = useState<RunOutput | null>(null);
  const [testOut, setTestOut] = useState<RunOutput | null>(null);
  const [busy, setBusy] = useState<'run' | 'submit' | null>(null);
  useEffect(() => onProfileLeave(() => busy ? say('Your current run is still in progress.', 'Код ажиллаж байна.') : ''), [busy]);
  const [hints, setHints] = useState<string[]>([]);
  const [solution, setSolution] = useState<Files | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewErrors, setPreviewErrors] = useState<CompileError[] | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [milestone, setMilestone] = useState<MilestoneInfo | null>(null);
  const closeMilestone = useCallback(() => setMilestone(null), []);
  const [saved, setSaved] = useState(true);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const draftRef = useRef<ReturnType<typeof createDraft> | null>(null);
  const [formatNote, setFormatNote] = useState<{ ok: boolean; text: string } | null>(null);
  const dark = useIsDark();
  const cmRef = useRef<ReactCodeMirrorRef>(null);
  // Resizable panes (sizes remembered per viewer; double-click a handle to reset).
  const taskRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLElement>(null);
  const [leftW, setLeftW] = usePaneSize('task-left', { min: 280, max: 1100 });
  const [bottomH, setBottomH] = usePaneSize('bottom-panel', { min: 132, max: 1200 });
  const { data: curriculum, refresh, neighbors, find } = useCurriculum();
  const filesRef = useRef(files);
  filesRef.current = files;
  const activeRef = useRef(active);
  activeRef.current = active;
  const readonlyRef = useRef<Set<string>>(new Set());

  const readonly = useMemo(() => new Set(task?.readonly ?? []), [task]);
  readonlyRef.current = readonly;
  const versions = useVersions(recordKey, readonly);
  const show = useCallback(
    (tab: BottomTab) => {
      setBottomTab(tab);
      if (results.current) results.current.scrollTop = 0;
      setMode(outputWindow.child ? 'code' : 'results');
      if (outputWindow.child) outputWindow.child.focus();
      panelHeight((h) =>
        h === 'max' ? h : tab === 'replay' || tab === 'versions' || tab === 'preview' ? 'tall' : 'normal',
      );
    },
    [outputWindow.child],
  );
  const showBrief = (tab: LeftTab) => {
    setLeftTab(tab);
    setBrief(true);
    if (briefWindow.child) briefWindow.child.focus();
    else setMode('brief');
  };
  useEffect(() => {
    if (!tree) return;
    const outside = (e: Event) => {
      const target = e.target as HTMLElement;
      if (!filePop.current?.contains(target) && !target.closest?.('.file-toggle')) setTree(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTree(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [tree]);

  useEffect(() => {
    let cancelled = false;
    let dispose = () => {};
    api.item<TaskData>(itemKey, review).then(
      (t) => {
        if (cancelled) return;
        if (t.locked) {
          setTask(t);
          return;
        }
        let storage: Storage | undefined;
        try {
          storage = localStorage;
        } catch {
          /* Browser storage may be disabled. */
        }
        const draft = createDraft({
          initial: t.files,
          storage,
          key: savedKey('forge-draft:' + itemUrl(itemKey, review) + (t.reviewCycle ?? '')),
          save: (files, version) => api.save(itemKey, files, version, review ? t.reviewCycle : false),
        });
        draftRef.current = draft;
        const unsubscribe = draft.subscribe((state) => {
          filesRef.current = state.files;
          setFiles(state.files);
          setSaved(state.saved);
          setSaveError(state.error);
        });
        const leave = beforeNavigate(() => draft.flush());
        const unload = onUnloadFlush(
          () =>
            draft.beacon((files, version) => {
              navigator.sendBeacon(
                savedUrl(itemUrl(itemKey, review) + '/save'),
                new Blob([JSON.stringify(saveBody(files, version, review ? t.reviewCycle : false))], {
                  type: 'application/json',
                }),
              );
            }),
          () => !draft.state().saved,
        );
        dispose = () => {
          leave();
          unload();
          unsubscribe();
          void draft.flush().catch(() => {}); // Covers a non-router unmount; the local draft remains on failure.
          draft.dispose();
        };
        setTask(t);
        setHints(t.hints);
        if (t.preview) setBottomTab('preview');
        const focus = t.focus.filter((f) => f in t.files);
        const first = focus[0] ?? Object.keys(t.files).find((p) => !t.readonly.includes(p)) ?? Object.keys(t.files)[0];
        const scope = itemUrl(itemKey, review) + (t.reviewCycle ?? '');
        setRecordKey(scope);
        const prior = recall<Edits | null>('place-' + scope, null);
        const tabs = Array.isArray(prior?.tabs)
          ? prior.tabs.filter((p) => typeof p === 'string' && Object.hasOwn(t.files, p))
          : [];
        places.current = prior?.offsets ?? {};
        setActive(prior?.active && tabs.includes(prior.active) ? prior.active : tabs[0] || first);
        setOpenTabs(tabs.length ? tabs : focus.length ? focus : first ? [first] : []);
        draft.start();
      },
      (error) => {
        if (!cancelled) setActionError(error.message);
      },
    );
    return () => {
      cancelled = true;
      dispose();
    };
  }, [itemKey, review, revision]);

  const changeFiles = (next: Files) => draftRef.current?.edit(next);
  // CodeMirror reconfigures when either basicSetup or onChange changes
  // identity. Keep both stable during edits, and bind each view to its file.
  const editActive = useCallback(
    (value: string) => draftRef.current?.edit({ ...filesRef.current, [active]: value }),
    [active],
  );

  useEffect(() => {
    if (!recordKey || !active) return;
    const save = () => {
      remember('place-' + recordKey, { active, tabs: openTabs, offsets: places.current });
    };
    save();
    const current = tabStrip.current?.querySelector<HTMLElement>('.file-tab.active');
    const tabs = tabStrip.current;
    if (current && tabs && current.offsetLeft + current.offsetWidth > tabs.scrollLeft + tabs.clientWidth)
      tabs.scrollLeft = current.offsetLeft + current.offsetWidth - tabs.clientWidth;
    else if (current && tabs && current.offsetLeft < tabs.scrollLeft) tabs.scrollLeft = current.offsetLeft;
    window.addEventListener('pagehide', save);
    return () => {
      save();
      window.removeEventListener('pagehide', save);
    };
  }, [active, openTabs, recordKey]);
  const pendingJump = useRef<CompileError | null>(null);
  const placeJump = useCallback((view: EditorView, e: CompileError) => {
    if (!e.line) return;
    const line = view.state.doc.line(Math.max(1, Math.min(e.line, view.state.doc.lines)));
    view.dispatch({
      selection: { anchor: Math.min(line.to, line.from + Math.max(0, e.column || 0)) },
      effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
    });
    view.focus();
  }, []);
  const restorePosition = useCallback(
    (view: EditorView) => {
      if (pendingJump.current?.file === active) {
        placeJump(view, pendingJump.current);
        pendingJump.current = null;
        return;
      }
      const point = places.current[active];
      if (!point || !Number.isFinite(point.cursor)) return;
      view.dispatch({ selection: { anchor: Math.max(0, Math.min(point.cursor, view.state.doc.length)) } });
      view.scrollDOM.scrollTop = point.scroll || 0;
    },
    [active, placeJump],
  );

  useEffect(() => {
    if (!formatNote) return;
    const t = setTimeout(() => setFormatNote(null), formatNote.ok ? 1500 : 5000);
    return () => clearTimeout(t);
  }, [formatNote]);

  /** Prettier-format the open file (no-op for read-only or unsupported files). */
  const formatActive = useCallback(async (quiet = false) => {
    const path = activeRef.current;
    const view = cmRef.current?.view;
    if (!view || !path || readonlyRef.current.has(path) || !canFormat(path)) return;
    const r = await formatView(view, path);
    if (!r.ok) setFormatNote({ ok: false, text: `Couldn't format: ${r.error}` });
    else if (!quiet || r.changed) setFormatNote({ ok: true, text: r.changed ? 'formatted' : 'already formatted' });
  }, []);

  // Stable per file: a new array each render would make CodeMirror reconfigure (and reparse) constantly.
  const extensions = useMemo(
    () => [
      ...editorExtensions(active, () => void formatActive()),
      ...(wrap ? [EditorView.lineWrapping] : []),
      EditorView.updateListener.of(({ view, selectionSet, docChanged, viewportChanged }) => {
        if (selectionSet || docChanged || viewportChanged)
          places.current[active] = { cursor: view.state.selection.main.head, scroll: view.scrollDOM.scrollTop };
      }),
      EditorView.domEventHandlers({
        scroll: (_, view) => {
          places.current[active] = { cursor: view.state.selection.main.head, scroll: view.scrollDOM.scrollTop };
        },
      }),
    ],
    [active, formatActive, wrap],
  );

  const saveNow = useCallback(async () => {
    await formatActive(true);
    const view = cmRef.current?.view;
    const path = activeRef.current;
    // Read the editor directly: state from the format's onChange hasn't re-rendered into filesRef yet.
    const files =
      view && path && !readonlyRef.current.has(path)
        ? { ...filesRef.current, [path]: view.state.doc.toString() }
        : filesRef.current;
    draftRef.current?.edit(files);
    await draftRef.current?.flush().catch(() => {});
  }, [formatActive, itemKey]);
  const focus = useMemo(() => new Set(task?.focus ?? []), [task]);

  const markers = useMemo(() => findMarkers(files, task?.focus ?? [], readonly), [files, task, readonly]);
  useTutorView({
    key: itemKey,
    flush: () => draftRef.current?.flush(),
    read: () => {
      if (!task || task.locked || review || !active) return;
      const state = cmRef.current?.view?.state;
      const range = state?.selection.main;
      const line = state && range ? state.doc.lineAt(range.from).number : undefined;
      const end = state && range && !range.empty ? state.doc.lineAt(range.to - 1).number : undefined;
      const panel = results.current?.getClientRects().length ? bottomTab : undefined;
      const frame =
        panel === 'replay'
          ? results.current?.querySelector<HTMLInputElement>('.playback input[type=range]')?.valueAsNumber
          : undefined;
      return {
        file: active,
        line,
        end,
        panel,
        frame,
        example: (brief || !!briefWindow.child) && leftTab === 'brief' && exampleOpen,
      };
    },
  });

  const openFile = useCallback((p: string) => {
    setTree(false);
    setMode('code');
    panelHeight((h) => (h === 'max' ? 'normal' : h));
    setOpenTabs((tabs) => (tabs.includes(p) ? tabs : [...tabs, p]));
    setActive(p);
  }, []);
  const closeTab = (p: string) => {
    if (openTabs.length < 2) return;
    const next = openTabs.filter((t) => t !== p);
    setOpenTabs(next);
    if (active === p) setActive(next[next.length - 1]);
  };

  const jumpTo = useCallback(
    (e: CompileError) => {
      if (!(e.file in filesRef.current)) return;
      pendingJump.current = e;
      openFile(e.file);
      // A new tab consumes the request when its EditorView mounts. For an
      // existing tab, wait for the mobile Code pane to become visible.
      if (activeRef.current === e.file)
        requestAnimationFrame(() => {
          const view = cmRef.current?.view;
          if (!view || pendingJump.current !== e || activeRef.current !== e.file) return;
          pendingJump.current = null;
          placeJump(view, e);
        });
    },
    [openFile, placeJump],
  );

  const { record } = versions;
  const play = useCallback(
    async (against?: { files: Files; label: string }) => {
      if (!task || task.locked || busy) return;
      setBusy('run');
      setActionError(null);
      setPair(null);
      show(task.preview ? 'preview' : 'console');
      try {
        await draftRef.current?.flush();
        const current = filesRef.current;
        setRanFiles(current);
        const cycle = review ? task.reviewCycle : false;
        if (task.preview) {
          setPreviewUrl(null);
          setPreviewErrors(null);
          const r = await api.preview(itemKey, current, cycle);
          if (r.ok) setPreviewUrl(r.url);
          else setPreviewErrors(r.compileErrors ?? []);
          record(r.ok ? 'Preview' : 'Build error', current);
        } else {
          setRunOut(null);
          // Independent databases, identical public entry file. Neither run submits or saves alternate code.
          const alternate = against && (await api.run(itemKey, against.files, cycle, true));
          const out = await api.run(itemKey, current, cycle);
          setRunOut(out);
          if (out.trace?.board) panelHeight((h) => (h === 'max' ? h : 'tall'));
          record(verdict(out), current);
          if (against && alternate) setPair({ label: against.label, out: alternate });
          if (out.ok && out.trace?.steps.some((step) => step.layer !== 'console') && (!alternate || alternate.ok))
            show('replay');
        }
        select('');
      } catch (e) {
        setActionError((e as Error).message);
      } finally {
        setBusy(null);
      }
    },
    [task, busy, itemKey, review, record, show],
  );
  const run = useCallback(() => play(), [play]);

  const submit = useCallback(async () => {
    if (!task || task.locked || busy) return;
    setBusy('submit');
    setActionError(null);
    show('tests');
    setTestOut(null);
    try {
      await draftRef.current?.flush();
      const current = filesRef.current;
      setTestedFiles(current);
      const out = await api.submit(itemKey, current, review ? task.reviewCycle : false);
      record(verdict(out), current, out);
      select('');
      setTestOut(out);
      setTask((t) =>
        t
          ? {
              ...t,
              reviewOutcome: out.reviewOutcome,
              attempts: out.attempts ?? t.attempts,
              solutionAvailable: !!out.solutionAvailable,
              status: out.ok ? 'passed' : t.status,
            }
          : t,
      );
      if (out.firstPass && !review) {
        setCelebrate(true);
        setMilestone(milestones[itemKey] ?? null);
      }
      if (out.ok) void refresh();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }, [task, busy, itemKey, review, refresh, record, show]);

  useEffect(() => {
    if (!task || task.locked) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        (e.target as HTMLElement)?.closest?.('dialog, .mentor-host, .gqltry, input, textarea, select')
      )
        return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        if (e.shiftKey) void submit();
        else void run();
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        void saveNow();
      }
    };
    // CodeMirror binds Mod-Enter to insertBlankLine. Reserve the workbench
    // shortcuts before they reach the editor, while leaving text inputs alone.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [run, submit, saveNow, task]);

  if (!task)
    return actionError ? (
      <div className="callout caution" role="alert">
        {actionError}
      </div>
    ) : null;
  const ctx = find(itemKey);
  const { next } = neighbors(itemKey);

  if (task.locked) {
    const before = task.prerequisite;
    const project = before?.project === 'relaydesk' ? 'Relaydesk' : 'Taskforge';
    return (
      <section className="locked-screen card">
        <span className="lock-label">
          <LockKeyhole size={15} /> {project} · {say('Module', 'Модуль')} {ctx?.mod.number}
        </span>
        <h2>{task.title}</h2>
        <p>
          {say(
            'This step uses the code you build earlier in ' + project + '.',
            'Энэ алхамд ' + project + ' төслийн өмнөх алхмуудад бичсэн кодоо ашиглана.',
          )}
        </p>
        {before && (
          <a className="next-build" href={courseUrl('/learn/' + before.key)} onClick={onLinkClick}>
            <span>
              {say('Pick up here', 'Эндээс үргэлжлүүлээрэй')} ·{' '}
              {say(
                before.count === 1 ? '1 earlier step left' : before.count + ' earlier steps left',
                'Өмнөх ' + before.count + ' алхам үлдсэн',
              )}
            </span>
            <strong>{before.title}</strong>
            <ArrowRight size={20} />
          </a>
        )}
        {actionError && <p role="alert">{actionError}</p>}
        <details>
          <summary>{say('Already know this material?', 'Энэ сэдвийг мэдэх үү?')}</summary>
          <p>
            {say(
              'You can explore every project step. Missing starter files come from the reference project.',
              'Төслийн бүх алхмыг нээж болно. Дутуу файлуудыг жишиг төслөөс авна.',
            )}
          </p>
          <button
            className="btn"
            onClick={async () => {
              if (!confirm(say('Unlock all steps in both projects?', 'Хоёр төслийн бүх алхмыг нээх үү?'))) return;
              try {
                await api.settings({ unlockAll: true });
                await refresh();
                setActionError(null);
                reloadTask((n) => n + 1);
              } catch (error) {
                setActionError(String(error));
              }
            }}
          >
            {say('Unlock all steps', 'Бүх алхмыг нээх')}
          </button>
        </details>
      </section>
    );
  }

  const fileList = Object.keys(files);
  const isRO = readonly.has(active);
  const stale =
    bottomTab === 'versions'
      ? false
      : bottomTab === 'tests'
        ? testedFiles && !sameFiles(testedFiles, files)
        : ranFiles && !sameFiles(ranFiles, files);
  const showTests = bottomTab === 'tests';
  const go = (file: string, line: number) => {
    window.focus();
    jumpTo({ file, line, column: 0, text: '' });
  };
  const pin = () => {
    const id = record(
      'Pinned',
      files,
      testedFiles && sameFiles(testedFiles, files) ? (testOut ?? undefined) : undefined,
      true,
    );
    select(id);
    show('versions');
  };
  const reset = async () => {
    if (
      !active ||
      isRO ||
      !confirm('Reset ' + active + ' to its starting code? Your current version will be pinned first.')
    )
      return;
    try {
      const old = filesRef.current[active];
      const r = await api.reset(itemKey, active, review ? task.reviewCycle : false);
      if (old !== filesRef.current[active]) {
        setActionError('The file changed. Reset again if you still want to replace it.');
        return;
      }
      record('Before reset', filesRef.current, undefined, true);
      changeFiles({ ...filesRef.current, [r.path]: r.content });
    } catch (e) {
      setActionError((e as Error).message);
    }
  };
  const editorAsk = () => {
    const state = cmRef.current?.view?.state;
    const area = state?.selection.main;
    const location = state && area ? ' at line ' + state.doc.lineAt(area.from).number : '';
    const excerpt =
      state && area && !area.empty ? '\n\n' + state.sliceDoc(area.from, Math.min(area.to, area.from + 1300)) : '';
    askMentor(
      itemKey,
      'I am looking at ' +
        active +
        location +
        '. Help me trace what this does, then ask me to predict the next step.' +
        excerpt,
    );
  };
  const resultMode = !!outputWindow.child || height !== 'min';
  const choose = (tab: BottomTab) => show(tab);

  return (
    <div
      className={
        'task bench ' +
        (!brief || briefWindow.child ? 'no-brief ' : '') +
        (outputWindow.child ? 'external-output' : 'output-' + height)
      }
      data-mode={mode}
      ref={taskRef}
      style={{ '--left-w': leftW ? leftW + 'px' : undefined } as React.CSSProperties}
    >
      <div className="bench-switch">
        <button aria-pressed={mode === 'brief'} onClick={() => showBrief(leftTab)}>
          <BookOpen size={15} />
          {say('Brief', 'Даалгавар')}
        </button>
        <button aria-pressed={mode === 'code'} onClick={() => setMode('code')}>
          <CodeXml size={15} />
          {say('Code', 'Код')}
        </button>
        <button aria-pressed={mode === 'results'} onClick={() => show(bottomTab)}>
          <Terminal size={15} />
          {say('Results', 'Үр дүн')}
        </button>
      </div>
      {celebrate && <Celebrate onDone={() => setCelebrate(false)} />}
      {milestone && <Milestone milestone={milestone} next={next} onClose={closeMilestone} />}
      <div className="brief-space">
        <PaneWindow pane={briefWindow} className="brief-host">
          <section className="task-left">
            <PopupNotice pane={briefWindow} />
            <div className="task-head">
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className={'badge ' + task.kind}>{KIND_LABEL[task.kind as keyof typeof KIND_LABEL]}</span>
                {task.status === 'passed' && <span className="badge passed">✓ passed</span>}
                <span className="brief-number" title={ctx?.mod.title}>
                  Module {ctx?.mod.number}
                </span>
                <div className="brief-tools">
                  <PopButton pane={briefWindow} />
                  {!briefWindow.child && (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Hide brief"
                      onClick={() => {
                        setBrief(false);
                        setMode('code');
                      }}
                    >
                      <PanelLeftClose size={16} />
                    </button>
                  )}
                </div>
              </div>
              <h1>{task.title}</h1>
              {review && (
                <div className="callout note">
                  <b>Review workspace</b>
                  <p>
                    This starts from the starter files. Your original solution and course progress stay separate. Only a
                    graded submission records recall; opening this page earns no credit.
                  </p>
                  <p>
                    {task.reviewOutcome === 'right'
                      ? 'Recall passed. Your next review is scheduled.'
                      : task.reviewOutcome === 'wrong'
                        ? 'This recall needs practice. Keep working here; a fresh review will return in three days.'
                        : 'Try from memory first. Hints and the reference are available if you need to relearn.'}
                  </p>
                  <a href={courseUrl('/')} onClick={onLinkClick}>
                    Back to the course
                  </a>
                </div>
              )}
              {!review && ctx && (
                <p className="task-after">{afterThis(curriculum?.modules ?? [], ctx.mod, task.key)}</p>
              )}
            </div>
            <div className="tabs">
              <button className={'tab' + (leftTab === 'brief' ? ' active' : '')} onClick={() => setLeftTab('brief')}>
                Brief
              </button>
              <button className={'tab' + (leftTab === 'hints' ? ' active' : '')} onClick={() => setLeftTab('hints')}>
                Hints{' '}
                <span className="count">
                  {hints.length}/{task.hintCount}
                </span>
              </button>
              <button
                className={'tab' + (leftTab === 'solution' ? ' active' : '')}
                onClick={() => setLeftTab('solution')}
              >
                Solution {!task.solutionAvailable && <LockKeyhole size={12} />}
              </button>
            </div>
            <div className="task-scroll" key={leftTab}>
              {leftTab === 'brief' && (
                <>
                  <div className="brief-files">
                    {task.focus
                      .filter((p) => Object.hasOwn(files, p))
                      .map((p) => (
                        <button key={p} type="button" title={p} aria-pressed={active === p} onClick={() => openFile(p)}>
                          <FileText size={13} />
                          {fileLabel(p, task.focus)}
                        </button>
                      ))}
                    {!review && task.example && (
                      <button
                        type="button"
                        className="practice-toggle"
                        aria-expanded={exampleOpen}
                        title={task.example.title}
                        onClick={() => showExample(!exampleOpen)}
                      >
                        <PanelsTopLeft size={14} />
                        {say('See example', 'Жишээ үзэх')}
                        {exampleOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                    )}
                  </div>
                  {task.example && exampleOpen && !review && (
                    <aside className="practice-example" aria-label={task.example.title}>
                      <p>{task.example.question}</p>
                      <Markdown authored text={task.example.source} />
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            window.focus();
                            void navigate('/learn/' + task.example!.key, { example: task.example!.number });
                          }}
                        >
                          {say('Open in lesson', 'Хичээл дотор нээх')} <ExternalLink size={13} />
                        </button>
                        <button type="button" onClick={() => showExample(false)}>
                          {say('Close', 'Хаах')}
                        </button>
                      </div>
                    </aside>
                  )}
                  <Markdown authored text={task.instructions} />
                  {!review && task.status === 'passed' && next && (
                    <div className="callout tip" style={{ marginTop: 20 }}>
                      <div className="callout-title">Done</div>
                      <p>
                        Nice work.{' '}
                        <a href={courseUrl(`/learn/${next.key}`)} onClick={onLinkClick}>
                          Next: {next.title} →
                        </a>
                      </p>
                    </div>
                  )}
                </>
              )}
              {leftTab === 'hints' && (
                <div>
                  {task.needs.length > 0 && (
                    <div className="callout note">
                      <div className="callout-title">Stuck?</div>
                      <p>
                        {task.needs.length > 1 ? 'These lessons cover it: ' : 'This lesson covers it: '}
                        {task.needs.map((lesson, i) => (
                          <span key={lesson.key}>
                            {i > 0 && ' and '}
                            <a href={courseUrl(`/learn/${lesson.key}`)} onClick={onLinkClick}>
                              {lesson.title}
                            </a>
                          </span>
                        ))}
                        . Your code stays here while you read.
                      </p>
                    </div>
                  )}
                  <p style={{ color: 'var(--text-dim)', fontSize: 14 }}>
                    Hints go from a gentle nudge to nearly-there. Take one at a time — struggling a little is where the
                    learning happens.
                  </p>
                  {hints.map((h, i) => (
                    <div className="hint-card" key={i}>
                      <div className="n">Hint {i + 1}</div>
                      <Markdown authored text={h} />
                    </div>
                  ))}
                  {hints.length < task.hintCount ? (
                    <button
                      className="btn"
                      onClick={async () => setHints((await api.hint(itemKey, review ? task.reviewCycle : false)).hints)}
                    >
                      Show hint {hints.length + 1} of {task.hintCount}
                    </button>
                  ) : (
                    <div className="empty">No more hints.</div>
                  )}
                </div>
              )}
              {leftTab === 'solution' && (
                <div>
                  {!task.solutionAvailable ? (
                    <p style={{ color: 'var(--text-dim)' }}>
                      The reference solution unlocks after you pass, or after 3 submitted attempts ({task.attempts}/3 so
                      far). Try the hints first.
                    </p>
                  ) : !solution ? (
                    <>
                      <p style={{ color: 'var(--text-dim)' }}>
                        {task.status === 'passed'
                          ? 'Compare your approach with the reference. Different is fine — tests passing means it works.'
                          : 'Looking now is OK — but try to rebuild it yourself afterwards without peeking.'}
                      </p>
                      <button
                        className="btn"
                        onClick={async () =>
                          setSolution((await api.solution(itemKey, review ? task.reviewCycle : false)).files)
                        }
                      >
                        Reveal solution
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="btn small"
                        onClick={() => {
                          select('reference');
                          show('versions');
                        }}
                      >
                        Compare with your code
                      </button>
                      {Object.entries(solution).map(([p, c]) => (
                        <div className="solution-file" key={p}>
                          <CodeBlock code={c} title={p} lang={p.split('.').pop()} />
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        </PaneWindow>
      </div>

      <Splitter
        axis="x"
        label="Resize brief and editor"
        onDrag={(x) => setLeftW(x - taskRef.current!.getBoundingClientRect().left)}
        onReset={() => setLeftW(null)}
      />

      <section
        className="task-right"
        ref={rightRef}
        style={{ '--bottom-h': bottomH ? `${bottomH}px` : undefined } as React.CSSProperties}
      >
        <ToolShelf
          busy={busy}
          preview={task.preview}
          run={run}
          submit={submit}
          format={() => void formatActive()}
          reset={reset}
          versions={() => show('versions')}
          pin={pin}
          ask={review ? undefined : editorAsk}
          wrap={wrap}
          toggleWrap={() => setWrap(!wrap)}
          status={saveError ? 'error' : saved ? 'saved' : 'saving'}
          note={formatNote}
          next={!review && task.status === 'passed' && next ? () => void navigate('/learn/' + next.key) : undefined}
          active={active}
          readonly={isRO}
          brief={() => {
            if (briefWindow.child) briefWindow.child.focus();
            else if (brief) {
              setBrief(false);
              setMode('code');
            } else showBrief(leftTab);
          }}
          hasBrief={brief && !briefWindow.child}
          retry={() => void draftRef.current?.flush().catch(() => {})}
          files={tree}
          toggleFiles={() => {
            setMode('code');
            panelHeight((h) => (h === 'max' ? 'normal' : h));
            setTree((v) => !v);
          }}
          fileCount={fileList.length}
          lessonTitle={task.title}
        />
        {(saveError || actionError) && (
          <div className="bench-error" role="alert">
            {saveError || actionError}
            {!saveError && (
              <button className="icon-btn" onClick={() => setActionError(null)} aria-label="Dismiss error">
                <X size={15} />
              </button>
            )}
          </div>
        )}
        <div className="editor-area">
          {tree && (
            <div className="file-pop" ref={filePop}>
              <FileTree files={fileList} active={active} readonly={readonly} focus={focus} onOpen={openFile} />
            </div>
          )}
          <div className="editor-pane">
            <div className="editor-files">
              <div className="file-tabs" ref={tabStrip}>
                {openTabs.map((p) => (
                  <div key={p} className={'file-tab' + (p === active ? ' active' : '')}>
                    <button
                      type="button"
                      className="tab-name"
                      title={p}
                      aria-pressed={p === active}
                      onClick={() => openFile(p)}
                    >
                      {readonly.has(p) && <LockKeyhole size={12} />}
                      {fileLabel(p, openTabs)}
                    </button>
                    {openTabs.length > 1 && (
                      <button type="button" className="x" title={'Close ' + p} onClick={() => closeTab(p)}>
                        <X size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {markers.length > 0 && (
                <label
                  className="jump-markers"
                  title={say('Jump to a TODO in the focus files', 'Гол файлын TODO мөр рүү очих')}
                >
                  <span>TODO · {markers.length}</span>
                  <ChevronDown size={13} />
                  <select
                    aria-label={say('Jump to a TODO', 'TODO мөр рүү очих')}
                    value=""
                    onChange={(event) => {
                      const marker = markers[Number(event.target.value)];
                      if (marker) go(marker.file, marker.line);
                    }}
                  >
                    <option disabled value="">
                      {say('TODO markers in focus files', 'Гол файлуудын TODO тэмдэглэгээ')}
                    </option>
                    {markers.map(({ file, line, description }, i) => (
                      <option key={file + ':' + line} value={i}>
                        {fileLabel(file, task.focus)} · {line} —{' '}
                        {description.length > 68 ? description.slice(0, 65) + '…' : description}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="cm-host">
              {isRO && <span className="ro-banner">read-only · provided</span>}
              {active && (
                <CodeMirror
                  key={active}
                  ref={cmRef}
                  onCreateEditor={restorePosition}
                  value={files[active] ?? ''}
                  height="100%"
                  theme={dark ? oneDark : 'light'}
                  extensions={extensions}
                  editable={!isRO}
                  readOnly={isRO}
                  onChange={editActive}
                  basicSetup={editorSetup}
                  indentWithTab={false}
                />
              )}
            </div>
          </div>
        </div>
        <Splitter
          axis="y"
          label="Resize output panel"
          onDrag={(y) => {
            setMode('results');
            panelHeight('normal');
            setBottomH(rightRef.current!.getBoundingClientRect().bottom - y);
          }}
          onReset={() => {
            setBottomH(null);
            panelHeight('normal');
          }}
        />
        {outputWindow.child && (
          <div className="outside-panel">
            <button className="icon-btn" onClick={() => outputWindow.child?.focus()}>
              <ExternalLink size={15} /> Results in another window
            </button>
            <PopButton pane={outputWindow} />
          </div>
        )}
        <div className="output-space">
          <PaneWindow pane={outputWindow} className="output-host">
            <div className="bottom-panel">
              <PopupNotice pane={outputWindow} />
              <div className="tabs">
                <div className="result-tabs">
                  {task.preview ? (
                    <button
                      className={'tab' + (bottomTab === 'preview' ? ' active' : '')}
                      onClick={() => choose('preview')}
                    >
                      <MonitorPlay size={14} /> Preview
                    </button>
                  ) : (
                    <button
                      className={'tab' + (bottomTab === 'console' ? ' active' : '')}
                      onClick={() => choose('console')}
                    >
                      <Terminal size={14} /> Console
                    </button>
                  )}
                  {runOut?.trace?.steps.length ? (
                    <button
                      className={'tab' + (bottomTab === 'replay' ? ' active' : '')}
                      onClick={() => choose('replay')}
                    >
                      <Route size={14} /> Replay
                    </button>
                  ) : null}
                  <button className={'tab' + (bottomTab === 'tests' ? ' active' : '')} onClick={() => choose('tests')}>
                    <ListChecks size={14} /> Tests
                    {testOut && testOut.results.length > 0 && (
                      <span className="count" style={{ color: testOut.ok ? 'var(--ok)' : 'var(--bad)' }}>
                        {testOut.results.filter((r) => r.passed).length}/{testOut.results.length}
                      </span>
                    )}
                  </button>
                  <button
                    className={'tab' + (bottomTab === 'versions' ? ' active' : '')}
                    onClick={() => choose('versions')}
                  >
                    <History size={14} /> Versions
                  </button>
                </div>
                <div className="panel-tools">
                  <button className="icon-btn output-pin" title="Pin current code" onClick={pin}>
                    <Pin size={15} />
                  </button>
                  <PopButton pane={outputWindow} />
                  {!outputWindow.child && (
                    <>
                      <button
                        className="icon-btn output-max"
                        title={height === 'max' ? 'Show editor' : 'Expand results'}
                        onClick={() => panelHeight((h) => (h === 'max' ? 'normal' : 'max'))}
                      >
                        {height === 'max' ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                      </button>
                      <button
                        className="icon-btn output-collapse"
                        title={resultMode ? 'Collapse results' : 'Show results'}
                        onClick={() => panelHeight((h) => (h === 'min' ? 'normal' : 'min'))}
                      >
                        {resultMode ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
                      </button>
                    </>
                  )}
                </div>
              </div>
              {stale && !busy && (
                <div className="stale-note" role="status">
                  Code changed since this {showTests ? 'submission' : 'run'}.
                  <button onClick={() => (showTests ? submit() : run())}>
                    {showTests ? 'Submit again' : 'Run again'}
                  </button>
                </div>
              )}
              <div ref={results} className={'bottom-scroll result-' + bottomTab}>
                {previewUrl && !previewErrors && (
                  <div className="preview-container" hidden={bottomTab !== 'preview'}>
                    <PreviewLab
                      key={previewUrl}
                      url={previewUrl}
                      owner={outputWindow.child}
                      observe={Object.values(files).some((source) => source.includes('@apollo/client'))}
                    />
                  </div>
                )}
                {busy &&
                ((showTests && busy === 'submit') || (!showTests && busy === 'run' && bottomTab !== 'versions')) ? (
                  <div className="working" role="status">
                    <span className="spinner" /> {busy === 'run' ? 'Running your playground…' : 'Checking your code…'}
                  </div>
                ) : (
                  <>
                    {bottomTab === 'console' && <ConsoleResults out={runOut} onJump={jumpTo} other={pair} />}
                    {bottomTab === 'replay' && runOut?.trace && (
                      <TraceReplay
                        trace={runOut.trace}
                        logs={runOut.logs}
                        previous={
                          pair?.out.trace
                            ? { label: pair.label, trace: pair.out.trace, logs: pair.out.logs }
                            : undefined
                        }
                        go={go}
                        itemKey={review ? undefined : itemKey}
                      />
                    )}
                    {bottomTab === 'tests' && (
                      <TestsPanel
                        out={testOut}
                        onJump={jumpTo}
                        transfer={hints.length > 0 || !!solution || task.solutionRevealed || tutorUsed}
                        itemKey={review ? undefined : itemKey}
                        onHints={() => showBrief('hints')}
                        onVersions={() => show('versions')}
                      />
                    )}
                    {bottomTab === 'versions' && (
                      <Versions
                        versions={versions}
                        files={files}
                        readonly={readonly}
                        tests={testedFiles && sameFiles(testedFiles, files) ? testOut : null}
                        selected={selected}
                        select={select}
                        pin={pin}
                        restore={(next) => {
                          record('Before restore', files, undefined, true);
                          changeFiles(next);
                          setMode('code');
                        }}
                        jump={go}
                        compare={task.preview ? undefined : (other, label) => void play({ files: other, label })}
                        solution={solution}
                        busy={!!busy}
                      />
                    )}
                    {bottomTab === 'preview' &&
                      (previewErrors ? (
                        <CompileErrors errors={previewErrors} onJump={jumpTo} />
                      ) : previewUrl ? null : (
                        <div className="empty">Run a preview to render your components against the Taskforge API.</div>
                      ))}
                  </>
                )}
              </div>
            </div>
          </PaneWindow>
        </div>
      </section>
    </div>
  );
}
