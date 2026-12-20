import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Expand, Pause, Play, RotateCcw, X } from 'lucide-react';
import { say } from '../components/Workbench';

export function useStepper(count: number, initial = 0) {
  const [step, setStep] = useState(initial);
  const [playing, setPlaying] = useState(false);
  const [pace, setPace] = useState(1);
  useEffect(() => {
    if (!playing) return;
    if (step >= count - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep((s) => Math.min(count - 1, s + 1)), 3100 / pace);
    const pause = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener('visibilitychange', pause);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [playing, step, count, pace]);
  const set = (n: number) => {
    setPlaying(false);
    setStep(Math.max(0, Math.min(count - 1, n)));
  };
  return {
    step,
    count,
    playing,
    set,
    pace,
    setPace,
    next: () => set(step + 1),
    prev: () => set(step - 1),
    toggle: () => {
      if (step >= count - 1) setStep(0);
      setPlaying((p) => !p);
    },
  };
}

export type StepperState = ReturnType<typeof useStepper>;

export function Stepper({ s, caption }: { s: StepperState; caption: ReactNode }) {
  const play = s.playing
    ? say('Pause', 'Зогсоох')
    : s.step === s.count - 1
      ? say('Replay', 'Дахин үзэх')
      : say('Play', 'Эхлэх');
  return (
    <div className="stepper">
      <div className="stepper-controls">
        <button
          className="icon-btn"
          onClick={s.prev}
          disabled={s.step === 0}
          title={say('Previous step (←)', 'Өмнөх (←)')}
        >
          <ChevronLeft size={18} />
        </button>
        <button className="icon-btn play-scene" onClick={s.toggle} title={play} aria-label={play}>
          {s.playing ? <Pause size={15} /> : s.step === s.count - 1 ? <RotateCcw size={15} /> : <Play size={15} />}
        </button>
        <button
          className="icon-btn"
          onClick={s.next}
          disabled={s.step >= s.count - 1}
          title={say('Next step (→)', 'Дараах (→)')}
        >
          <ChevronRight size={18} />
        </button>
        <input
          type="range"
          aria-label={say('Step', 'Алхам')}
          min="1"
          max={s.count}
          value={s.step + 1}
          onChange={(e) => s.set(Number(e.target.value) - 1)}
        />
        <span className="count">
          {s.step + 1} / {s.count}
        </span>
        <select
          aria-label={say('Playback speed', 'Хурд')}
          value={s.pace}
          onChange={(e) => s.setPace(Number(e.target.value))}
        >
          {[0.5, 1, 1.5, 2].map((n) => (
            <option key={n} value={n}>
              {n}×
            </option>
          ))}
        </select>
      </div>
      {caption && (
        <div className="caption" aria-live={s.playing ? 'off' : 'polite'}>
          {caption}
        </div>
      )}
    </div>
  );
}

const noUpdates = () => () => {};
/** Move the same live tree when we zoom. This also keeps pending DOM queries,
 * text edits and child component state intact while the example is enlarged. */
export function VizFrame({ title, s, children }: { title?: string; s?: StepperState; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const cradle = useRef<HTMLDivElement>(null);
  const expand = useRef<HTMLButtonElement>(null);
  const [host] = useState(() => (typeof document === 'undefined' ? null : document.createElement('div')));
  const inline = useSyncExternalStore(
    noUpdates,
    () => false,
    () => true,
  );
  const [big, enlarge] = useState(false);
  const [scale, zoom] = useState(1);
  const label = title ?? say('Interactive example', 'Дасгал');
  useLayoutEffect(() => {
    const slot = cradle.current,
      el = dialog.current;
    if (!host || !el || !slot) return;
    if (big) {
      el.append(host);
      el.showModal();
      expand.current?.focus({ preventScroll: true });
    } else {
      slot.append(host);
      if (slot.style.height) {
        slot.style.height = '';
        expand.current?.focus({ preventScroll: true });
      }
    }
    return () => {
      if (el.open) el.close();
      host.remove();
    };
  }, [big, host]);
  const resize = () => {
    if (!big && box.current && cradle.current) cradle.current.style.height = box.current.offsetHeight + 'px';
    enlarge(!big);
    zoom(1);
  };
  useEffect(() => {
    if (!s?.playing || big || !box.current?.closest('[hidden]')) return;
    s.set(s.step);
  });
  const inner = (
    <div
      className="viz"
      ref={box}
      role="group"
      aria-label={label}
      tabIndex={s ? 0 : undefined}
      onKeyDown={(e) => {
        if (
          !s ||
          e.altKey ||
          e.metaKey ||
          e.ctrlKey ||
          (e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')
        )
          return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          s.next();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          s.prev();
        }
      }}
    >
      <div className="viz-header">
        <div className="viz-title">{label}</div>
        {big && (
          <select title="Zoom" aria-label="Diagram zoom" value={scale} onChange={(e) => zoom(Number(e.target.value))}>
            {[1, 1.25, 1.5, 2].map((n) => (
              <option key={n} value={n}>
                {n * 100}%
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          className="icon-btn"
          ref={expand}
          title={big ? say('Back to lesson', 'Хичээл рүү буцах') : say('Expand diagram', 'Томруулах')}
          onClick={resize}
        >
          {big ? <X size={17} /> : <Expand size={15} />}
        </button>
      </div>
      <div className="viz-body" style={big && scale > 1 ? { width: scale * 100 + '%' } : undefined}>
        {children}
      </div>
    </div>
  );
  if (inline || !host) return inner;
  return (
    <>
      <div ref={cradle} className="viz-slot" />
      <dialog
        ref={dialog}
        className="viz-dialog"
        aria-label={label}
        onCancel={(e) => {
          e.preventDefault();
          resize();
        }}
        onClick={(e) => {
          if (e.target === dialog.current) resize();
        }}
      />
      {createPortal(inner, host)}
    </>
  );
}

export const LAYER: Record<string, string> = {
  react: 'var(--react)',
  client: 'var(--react)',
  gql: 'var(--gql)',
  graphql: 'var(--gql)',
  server: 'var(--gql)',
  mongo: 'var(--mongo)',
  db: 'var(--mongo)',
  mongoose: 'var(--mongo)',
  forge: 'var(--forge)',
  neutral: 'var(--text-faint)',
  bad: 'var(--bad)',
  ok: 'var(--ok)',
};
export const layerColor = (c?: string) => (c ? (LAYER[c] ?? c) : 'var(--text-faint)');
