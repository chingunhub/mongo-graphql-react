import { lazy, startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import { api, type CurriculumData, type ItemSummary, type ModuleSummary } from './api';
import { flushEditors, usePath, onLinkClick } from './router';
import { Sidebar } from './components/Sidebar';
import { Home } from './components/Home';
import { Feature } from './components/Feature';
import WindowCheck from './components/WindowCheck';
import { UpdateNotice } from './components/UpdateNotice';
import { stageProgress } from './components/moduleProgress';
import { useReferenceStatus } from './components/useReference';
import { allowUnload } from './unloadGuard';
import { setLanguage, t } from './i18n';
import { Splitter, usePaneSize } from './components/Splitter';
import type { MentorItem } from './components/MentorPanel';
import { useMentorDesk } from './components/MentorDesk';
import { say, useNarrow } from './components/Workbench';
import { Finder } from './components/Finder';
import { ProfileButton, Profiles } from './components/Profiles';
import { courseUrl, enterProfile, pinProfile, profileId, profileWarning } from './profile';
import { ORIGINAL } from '../../shared/profiles';
import { PanelLeft, Search, Sun, Moon, SunMoon, Activity, RotateCcw, Power, Gauge } from 'lucide-react';

import { CurriculumContext, type CurriculumState } from './curriculum';
export { CurriculumContext } from './curriculum';

// The desktop always starts at Home. Only parse the workbench, lesson
// renderers or project explorers when the learner opens that screen.
const LessonView = lazy(() => import('./components/LessonView').then((m) => ({ default: m.LessonView })));
const TaskView = lazy(() => import('./components/TaskView').then((m) => ({ default: m.TaskView })));
const TaskforgePage = lazy(() => import('./components/TaskforgePage').then((m) => ({ default: m.TaskforgePage })));
const RelaydeskPage = lazy(() => import('./components/RelaydeskPage').then((m) => ({ default: m.RelaydeskPage })));

function useTheme() {
  const [theme, setTheme] = useState<string>(() => {
    try {
      return localStorage.getItem('forge-theme') ?? 'auto';
    } catch {
      return 'auto';
    }
  });
  useEffect(() => {
    if (theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('forge-theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);
  const next = () => setTheme((t) => (t === 'auto' ? 'dark' : t === 'dark' ? 'light' : 'auto'));
  return { theme, next };
}

export function App() {
  const [checking, checkWindow] = useState(false);
  const [data, setData] = useState<CurriculumData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const path = usePath();
  const onTask = /^\/(?:learn|review)\/m\d\d\/(?!l\d)/.test(path);
  const [collapsedPref, setCollapsed] = useState<boolean | null>(null);
  const [searching, setSearching] = useState(false);
  const [profiles, showProfiles] = useState<'list' | 'new' | null>(null);
  const { theme, next: nextTheme } = useTheme();
  const [sidebarW, setSidebarW] = usePaneSize('sidebar', { min: 245, max: 430 });
  const narrow = useNarrow('(max-width: 1160px)');
  const laptop = useNarrow('(max-width: 1530px)');
  useEffect(() => {
    setCollapsed(null);
    document.querySelector('.main')?.scrollTo(0, 0);
  }, [path]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !e.altKey &&
        !e.shiftKey &&
        !document.querySelector('dialog[open]') &&
        !e.isComposing &&
        !(e.target as HTMLElement)?.closest?.('input,textarea,select,dialog,.mentor-host')
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) setSearching(true);
      }
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) {
        if (document.querySelector('.shell.mobile-open')) setCollapsed(true);
        document.querySelectorAll('details.menu[open]').forEach((el) => el.removeAttribute('open'));
      }
    };
    window.addEventListener('keydown', keys, true);
    return () => window.removeEventListener('keydown', keys, true);
  }, []);
  const ref = useReferenceStatus();

  const refresh = useCallback(async () => {
    try {
      const next = await api.curriculum();
      if ((next.profile?.id ?? ORIGINAL) !== profileId) throw Error('This save profile is unavailable.');
      pinProfile();
      setLanguage(next.settings.language ?? 'en');
      startTransition(() => {
        setData(next);
        setError(null);
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const ctx = useMemo<CurriculumState>(() => {
    const flat: { mod: ModuleSummary; item: ItemSummary }[] = [];
    for (const mod of data?.modules ?? []) for (const item of mod.items) flat.push({ mod, item });
    return {
      data,
      refresh,
      find: (key) => {
        const index = flat.findIndex((f) => f.item.key === key);
        return index === -1 ? null : { ...flat[index], index };
      },
      neighbors: (key) => {
        const i = flat.findIndex((f) => f.item.key === key);
        return { prev: flat[i - 1]?.item, next: flat[i + 1]?.item };
      },
    };
  }, [data, refresh]);

  // Students work toward the stage they're in, not a share of the whole course.
  const progress = stageProgress(data?.modules ?? []);
  const module = path.match(/^\/(?:learn|review)\/(m\d\d)\//)?.[1];
  const projectStage = path.startsWith('/relaydesk')
    ? 3
    : path.startsWith('/taskforge')
      ? progress[0].done < progress[0].total
        ? 1
        : 2
      : undefined;
  const activeStage = projectStage ?? data?.modules.find((mod) => mod.id === module)?.stage;
  const { stage, done, total } =
    progress.find((p) => p.stage.number === activeStage) ??
    progress.find((p) => p.done < p.total) ??
    progress[progress.length - 1];

  let page: React.ReactNode = null;
  const m = path.match(/^\/learn\/(m\d\d)\/([^/]+)/);
  const openItem = m && data ? ctx.find(`${m[1]}/${m[2]}`) : undefined;
  let mentorItem: MentorItem | null = null;
  if (openItem && !openItem.item.locked) {
    const { mod, item } = openItem;
    // Forge steps share one thread per project; the server uses the same rule.
    const project = item.kind !== 'lesson' && item.workspace ? item.workspace : null;
    mentorItem = {
      key: item.key,
      kind: item.kind === 'lesson' ? 'lesson' : 'task',
      title: item.title,
      label:
        project && item.step !== undefined
          ? t('mentor.labelStep', {
              project: project[0].toUpperCase() + project.slice(1),
              n: item.step + 1,
              title: item.title,
            })
          : t('mentor.labelModule', { n: mod.number, title: item.title }),
      scope: project ? `project-${project}` : item.key,
    };
  }
  const mentor = useMentorDesk(mentorItem);
  const drawer = narrow || (laptop && (onTask || mentor.docked)) || (onTask && mentor.docked);
  const collapsed = collapsedPref ?? (drawer || !m || onTask);
  const overlay = drawer && !collapsed;
  const reviewMatch = path.match(/^\/review\/(m\d\d)\/([^/]+)$/);
  if (reviewMatch)
    page = (
      <TaskView
        key={'review:' + reviewMatch[1] + '/' + reviewMatch[2]}
        itemKey={reviewMatch[1] + '/' + reviewMatch[2]}
        review
      />
    );
  else if (path === '/' || path === '') page = <Home startFresh={() => showProfiles('new')} />;
  else if (path.startsWith('/taskforge')) page = <TaskforgePage />;
  else if (path.startsWith('/relaydesk')) page = <RelaydeskPage />;
  else if (m) {
    const key = `${m[1]}/${m[2]}`;
    const found = ctx.find(key);
    if (!data) page = null;
    else if (!found) page = <div className="locked-screen">Not found.</div>;
    else if (found.item.kind === 'lesson') page = <LessonView key={key} itemKey={key} />;
    else page = <TaskView key={key} itemKey={key} />;
  }

  return (
    <CurriculumContext.Provider value={ctx}>
      <div
        className={
          'shell studio' +
          (onTask ? ' coding' : '') +
          (collapsed ? ' collapsed' : '') +
          (overlay ? ' mobile-open' : '') +
          (mentor.docked ? ' has-desk' : '')
        }
        style={
          {
            '--sidebar-w': sidebarW ? `${sidebarW}px` : undefined,
            '--mentor-w': mentor.width ? `${mentor.width}px` : undefined,
          } as React.CSSProperties
        }
      >
        <header className="topbar">
          <button
            className="icon-btn"
            title={say('Toggle sidebar', 'Хөтөлбөрийг нээх')}
            aria-expanded={!collapsed}
            aria-controls="course-list"
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeft size={19} />
          </button>
          <a href={courseUrl('/')} className="brand" onClick={onLinkClick}>
            <img src="/forge.svg" alt="" />
            <span>
              Forge<span className="brand-tail"> Academy</span>
            </span>
          </a>
          <button
            type="button"
            className="icon-btn find-trigger"
            title={say('Search the course', 'Хөтөлбөрөөс хайх')}
            onClick={() => setSearching(true)}
          >
            <Search size={16} />
            <span>{say('Search', 'Хайх')}</span>
            <kbd>{/Mac/i.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
          </button>
          <div className="spacer" />
          <UpdateNotice />
          <a
            href={courseUrl('/taskforge')}
            className="icon-btn"
            onClick={onLinkClick}
            aria-current={path === '/taskforge' ? 'page' : undefined}
            title="Your capstone project"
          >
            Taskforge
          </a>
          <a
            href={courseUrl('/relaydesk')}
            className="icon-btn"
            onClick={onLinkClick}
            aria-current={path === '/relaydesk' ? 'page' : undefined}
            title="Your connected systems project"
          >
            Relaydesk
          </a>
          <details className="menu">
            <summary className="icon-btn" aria-label="App tools" title={`App tools · Reference API ${ref.status}`}>
              <Activity size={16} />
              <span className={'status-dot ' + ref.status} />
              <span className="api-label">API</span>
            </summary>
            <div className="menu-pop card">
              <p>
                The reference Taskforge API powers live examples and previews for all profiles. Status: <b>{ref.status}</b>.
              </p>
              <button
                className="btn small"
                disabled={checking}
                onClick={(e) => {
                  e.currentTarget.closest('details')!.open = false;
                  checkWindow(true);
                }}
              >
                <Gauge size={14} /> Check scrolling
              </button>
              <button
                className="btn small"
                onClick={async () => {
                  try {
                    await flushEditors();
                  } catch {
                    return; // The editor will show its save error.
                  }
                  await api.restartReference();
                  allowUnload();
                  location.reload();
                }}
              >
                <RotateCcw size={14} /> Reset demo data
              </button>
              <button
                className="btn small"
                onClick={async () => {
                  const warning = profileWarning();
                  const message = 'Save and stop Forge Academy for all open windows? You can reopen it from the desktop icon.';
                  if (!confirm(warning ? warning + '\n\n' + message : message)) return;
                  try {
                    await flushEditors();
                  } catch {
                    return;
                  }
                  const response = await fetch('/api/shutdown', { method: 'POST' }).catch(() => null);
                  if (!response?.ok) {
                    setError('Forge Academy could not stop safely. Check your save and try again.');
                    return;
                  }
                  allowUnload();
                  window.dispatchEvent(new Event('forge:stopped'));
                }}
              >
                <Power size={14} /> Stop Forge Academy
              </button>
              {navigator.platform.startsWith('Mac') && <p>Press ⌘W to close just this tab or window.</p>}
            </div>
          </details>
          {data && (
            <div
              className="progress-pill"
              title={`Stage ${stage.number}, ${stage.name}: ${done} of ${total} items done`}
            >
              Stage {stage.number}
              <div className="progress-bar">
                <div style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
              </div>
              {done}/{total}
            </div>
          )}
          <ProfileButton open={() => showProfiles('list')} />
          {mentor.button}
          <button
            className="icon-btn theme-button"
            onClick={nextTheme}
            title={'Theme: ' + theme + ' · auto → dark → light'}
          >
            {theme === 'auto' ? <SunMoon size={18} /> : theme === 'dark' ? <Moon size={17} /> : <Sun size={18} />}
          </button>
        </header>
        {overlay && (
          <button
            type="button"
            className="sidebar-shade"
            aria-label="Close course list"
            onClick={() => setCollapsed(true)}
          />
        )}
        <Sidebar path={path} visible={!collapsed} />
        {searching && <Finder close={() => setSearching(false)} />}
        {profiles && <Profiles create={profiles === 'new'} close={() => showProfiles(null)} />}
        <Splitter
          className="sidebar-splitter"
          axis="x"
          label="Resize sidebar"
          onDrag={(x) => setSidebarW(x)}
          onReset={() => setSidebarW(null)}
        />
        <main className="main">
          {error && (
            <div className="locked-screen">
              <h2>{profileId !== ORIGINAL && !data ? 'Could not open this profile' : 'Can’t load Forge Academy'}</h2>
              <p>{error}</p>
              {profileId !== ORIGINAL && !data && (
                <button type="button" className="btn primary" onClick={() => enterProfile(ORIGINAL)}>Open original profile</button>
              )}
            </div>
          )}
          {data?.progressRecovery && (
            <div className="callout caution" role="status">
              {data.progressRecovery}
            </div>
          )}
          <Feature name={say('this page', 'энэ хуудас')} path={path}>
            {data && page}
          </Feature>
        </main>
        {mentor.body}
        {checking && (
          <WindowCheck
            dismiss={() => {
              checkWindow(false);
              document.querySelector<HTMLElement>('[aria-label="App tools"]')?.focus();
            }}
          />
        )}
      </div>
    </CurriculumContext.Provider>
  );
}
