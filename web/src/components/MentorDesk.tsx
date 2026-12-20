import { lazy, useEffect, useState } from 'react';
import { GripHorizontal, PanelRightOpen, PanelRightClose, RotateCcw, X, Minus } from 'lucide-react';
import type { MentorItem } from './MentorPanel';
import { Feature } from './Feature';
import { Splitter, usePaneSize } from './Splitter';
import { PaneWindow, PopButton, PopupNotice, remember, say, useMovable, useNarrow, usePopout, usePreference } from './Workbench';
import { t } from '../i18n';

const MentorPanel = lazy(() => import('./MentorPanel').then((m) => ({ default: m.MentorPanel })));

type Prompt = { itemKey: string; text: string };
/** Prepare an editable question. Only Send makes a model request. */
export function askMentor(itemKey: string, text: string) {
  window.dispatchEvent(new CustomEvent<Prompt>('forge:question', { detail: { itemKey, text } }));
}

export function Welder({ active = false }: { active?: boolean }) {
  return (
    <svg className={'welder' + (active ? ' listening' : '')} aria-hidden="true" viewBox="0 0 64 64" fill="none">
      <g stroke="#152e34" strokeWidth="2.7" strokeLinejoin="round" strokeLinecap="round">
        <path d="M20 18 15 8" />
        <circle cx="14" cy="7" r="4" fill="#ffb051" />
        <rect x="4" y="29" width="56" height="16" rx="5" fill="#ee793b" />
        <path d="M10 28Q10 12 26 12H38Q54 12 54 28V43Q54 57 32 58Q10 57 10 43Z" fill="#ffa651" />
        <path d="M13 44Q18 52 32 52T51 44Q51 56 32 56T13 44" fill="#e86b2f" stroke="none" />
        <path d="M17 19Q24 14 37 16" stroke="#ffe8b3" />
        <rect x="13" y="23" width="38" height="23" rx="9" fill="#163236" />
        <path d="M17 31Q19 26 25 27H43" stroke="#39585c" strokeWidth="2" />
        <g className="welder-eyes" stroke="#80f0d6" strokeWidth="4.4">
          <path d="M24 32v6M40 32v6" />
        </g>
        <path d="M30 39q2 2 4 0" stroke="#baf9df" strokeWidth="1.6" />
        <path d="M27 51h10" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

export function useMentorDesk(item: MentorItem | null) {
  const [open, setOpen] = usePreference('mentor', false);
  const [hidden, minimize] = useState(false);
  const [floating, setFloating] = usePreference('floating', false);
  const [width, setWidth] = usePaneSize('mentor', { min: 335, max: 760 });
  const compact = useNarrow('(max-width: 1200px)');
  const mobile = useNarrow('(max-width: 620px)');
  const pane = usePopout('Mentor', 480, 760);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [live, setLive] = useState(false);
  const [callBar, mountCallBar] = useState<HTMLDivElement | null>(null);
  const avatar = useMovable('welder');
  const panel = useMovable('mentor-position');
  const visible = open && !hidden;
  const docked = visible && !pane.child && !floating && !compact;
  const close = () => {
    pane.dock();
    setOpen(false);
    minimize(false);
    setLive(false);
    setPrompt(null);
  };
  const toggle = () => {
    if (visible) {
      if (pane.child) pane.child.focus();
      else minimize(true);
    } else {
      setOpen(true);
      minimize(false);
    }
  };
  useEffect(() => {
    const prepare = (e: Event) => {
      const p = (e as CustomEvent<Prompt>).detail;
      if (item?.key !== p.itemKey) return;
      setOpen(true);
      minimize(false);
      setPrompt(p);
      pane.child?.focus();
    };
    window.addEventListener('forge:question', prepare);
    return () => window.removeEventListener('forge:question', prepare);
  }, [item?.key, pane.child, setOpen]);
  useEffect(() => {
    setPrompt(null);
  }, [item?.key]);
  useEffect(() => {
    // Never reopen a minimized conversation at the next launch.
    if (open && hidden) remember('mentor', false);
  }, [open, hidden]);
  const button = (
    <div className="mentor-launch">
      <div className="call-bar" ref={mountCallBar} />
      {avatar.style && (
        <button
          type="button"
          className="icon-btn"
          title={say('Return mentor to toolbar', 'Ментораа буцаах')}
          onClick={avatar.reset}
        >
          <RotateCcw size={15} />
        </button>
      )}
      <button
        ref={avatar.attach}
        type="button"
        className={
          'icon-btn mentor-btn' + (visible ? ' active' : '') + (avatar.style ? ' free' : '') + (live ? ' live' : '')
        }
        style={avatar.style}
        aria-pressed={visible}
        aria-label={t('mentor.button')}
        title={
          live
            ? visible
              ? say('Minimize · call stays live', 'Хураах · яриа үргэлжилнэ')
              : say('Return to live call', 'Яриа руу буцах')
            : t('mentor.buttonTitle') + say(' · Drag to move', ' · Чирж зөөнө')
        }
        onPointerDown={avatar.drag}
        onClick={(e) => {
          if (e.detail && avatar.moved.current) return;
          toggle();
        }}
      >
        <Welder active={live} />
        <span>{live ? say('Live', 'Яриа') : t('mentor.button')}</span>
      </button>
    </div>
  );
  const tools = (
    <div className="mentor-window-bar">
      {!docked && !pane.child && !mobile && (
        <div className="window-grip" onPointerDown={panel.drag} onDoubleClick={panel.reset} title="Drag to move">
          <GripHorizontal size={17} />
        </div>
      )}
      <Welder active={live} />
      <strong>{t('mentor.title')}</strong>
      <div className="spacer" />
      {!compact && !pane.child && (
        <button
          type="button"
          className="icon-btn"
          onClick={() => {
            setFloating(!floating);
            panel.reset();
          }}
          title={docked ? say('Float over workspace', 'Хөвөгч цонх') : say('Dock on right', 'Баруун талд байрлуулах')}
        >
          {docked ? <PanelRightOpen size={17} /> : <PanelRightClose size={17} />}
        </button>
      )}
      <PopButton pane={pane} />
      {!pane.child && (
        <button
          type="button"
          className="icon-btn"
          title={
            live
              ? say('Minimize · call stays live', 'Хураах · яриа үргэлжилнэ')
              : say('Minimize mentor', 'Менторыг хураах')
          }
          onClick={() => minimize(true)}
        >
          <Minus size={18} />
        </button>
      )}
      <button
        type="button"
        className="icon-btn"
        title={live ? say('Close and end call', 'Дуудлагыг дуусгаад хаах') : t('mentor.close')}
        aria-label={t('mentor.close')}
        onClick={close}
      >
        <X size={17} />
      </button>
    </div>
  );
  const body = (
    <>
      {docked && (
        <Splitter
          axis="x"
          className="mentor-splitter"
          label="Resize mentor"
          onDrag={(x) => setWidth(innerWidth - x)}
          onReset={() => setWidth(null)}
        />
      )}
      <div
        className={'mentor-holder ' + (docked ? 'docked' : 'floating')}
        ref={panel.attach}
        style={docked || mobile ? undefined : panel.style}
        hidden={!visible || !!pane.child}
      >
        {open && (
          <PaneWindow pane={pane} className="mentor-host">
            {tools}
            <PopupNotice pane={pane} />
            <Feature name={say('the mentor', 'Ментор')}>
              <MentorPanel
                item={item}
                prompt={prompt}
                onLive={setLive}
                onPrepared={() => setPrompt(null)}
                minimized={hidden ? callBar : null}
                restore={() => minimize(false)}
              />
            </Feature>
          </PaneWindow>
        )}
      </div>
    </>
  );
  return { button, body, docked, width, visible: visible && !pane.child, close };
}
