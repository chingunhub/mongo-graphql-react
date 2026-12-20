import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AppWindow, PanelTopOpen } from 'lucide-react';
import { currentLanguage } from '../i18n';
import { savedKey } from '../profile';

export const say = (en: string, mn: string) => (currentLanguage() === 'mn' ? mn : en);

export function recall<T>(key: string, fallback: T): T {
  try {
    const s = localStorage.getItem(savedKey('forge-studio-' + key));
    return s === null ? fallback : (JSON.parse(s) as T);
  } catch {
    return fallback;
  }
}

export function remember(key: string, value: unknown) {
  try {
    localStorage.setItem(savedKey('forge-studio-' + key), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function usePreference<T>(key: string, initial: T) {
  const [value, change] = useState<T>(() => recall(key, initial));
  const set = useCallback(
    (next: T) => {
      remember(key, next);
      change(next);
    },
    [key],
  );
  return [value, set] as const;
}

export function useNarrow(query: string) {
  const [matches, update] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const onChange = () => update(m.matches);
    onChange();
    m.addEventListener('change', onChange);
    return () => m.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

// Move one live React tree between windows. Recreating the subtree on every move
// would discard a draft, an in-flight run or the microphone connection.
export function usePopout(title: string, width = 610, height = 760) {
  const [child, setChild] = useState<Window | null>(null);
  const [blocked, setBlocked] = useState(false);
  const pop = useCallback(() => {
    if (child && !child.closed) {
      child.focus();
      return;
    }
    const popup = window.open(
      '',
      '_blank',
      'popup=yes,width=' + width + ',height=' + height + ',resizable=yes,scrollbars=yes',
    );
    if (!popup) {
      setBlocked(true);
      return;
    }
    const doc = popup.document;
    doc.title = title + ' · Forge Academy';
    doc.body.className = 'forge-popup';
    const base = doc.createElement('base');
    base.href = location.origin + '/';
    doc.head.appendChild(base);
    const copied = new Map<Node, Node>();
    const sync = () => {
      doc.documentElement.lang = document.documentElement.lang;
      doc.documentElement.dataset.theme = document.documentElement.dataset.theme ?? '';
      for (const [node, copy] of copied) {
        if (!node.isConnected) {
          copy.parentNode?.removeChild(copy);
          copied.delete(node);
        }
      }
      document.head.querySelectorAll('style,link[rel="stylesheet"],link[rel="icon"]').forEach((node) => {
        if (copied.has(node)) return;
        const copy = node.cloneNode(true);
        doc.head.appendChild(copy);
        copied.set(node, copy);
      });
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.head, { childList: true });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'data-theme'] });
    const close = () => {
      if (!popup.closed) popup.close();
    };
    window.addEventListener('pagehide', close);
    popup.addEventListener(
      'pagehide',
      () => {
        observer.disconnect();
        window.removeEventListener('pagehide', close);
        setChild((current) => (current === popup ? null : current));
      },
      { once: true },
    );
    setChild(popup);
    setBlocked(false);
    popup.focus();
  }, [child, title, width, height]);
  const dock = useCallback(() => {
    if (child && !child.closed) child.close();
    setChild(null);
    setBlocked(false);
  }, [child]);
  useEffect(
    () => () => {
      if (child && !child.closed) child.close();
    },
    [child],
  );
  return { child, pop, dock, blocked, title };
}
export type Popout = ReturnType<typeof usePopout>;

export function PaneWindow({
  pane,
  children,
  className = '',
}: {
  pane: Popout;
  children: ReactNode;
  className?: string;
}) {
  const [host] = useState(() => document.createElement('div'));
  const mount = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    host.className = 'window-host ' + className;
    const parent = pane.child && !pane.child.closed ? pane.child.document.body : mount.current;
    parent?.appendChild(host);
    return () => host.remove();
  }, [host, pane.child, className]);
  return (
    <>
      <div className="window-slot" ref={mount} hidden={!!pane.child} />
      {createPortal(children, host)}
    </>
  );
}

export function PopButton({ pane }: { pane: Popout }) {
  const title = pane.child ? say('Bring back', 'Буцаах') : say('Open in another window', 'Тусдаа цонхонд нээх');
  return (
    <button
      type="button"
      className="icon-btn pop-button"
      title={title}
      aria-label={title + ' · ' + pane.title}
      onClick={pane.child ? pane.dock : pane.pop}
    >
      {pane.child ? <PanelTopOpen size={17} /> : <AppWindow size={17} />}
    </button>
  );
}

export function PopupNotice({ pane }: { pane: Popout }) {
  return pane.blocked ? (
    <div className="popup-notice" role="alert">
      {say('Allow pop-ups for Forge, then try again.', 'Forge-д нэмэлт цонх нээхийг зөвшөөрөөд дахин оролдоорой.')}
      <button className="icon-btn" aria-label="Dismiss" onClick={pane.dock}>
        ×
      </button>
    </div>
  ) : null;
}

type Point = { x: number; y: number };
const clamp = (n: number, max: number) => Math.max(6, Math.min(n, max - 6));
export function useMovable(name: string) {
  const [at, setAt] = useState<Point | null>(() => recall<Point | null>(name, null));
  const atRef = useRef(at);
  const [dragging, setDragging] = useState(false);
  const moved = useRef(false);
  const el = useRef<HTMLElement | null>(null);
  const attach = useCallback((node: HTMLElement | null) => {
    el.current = node;
  }, []);
  const place = useCallback((p: Point) => {
    const rect = el.current?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const next = { x: clamp(p.x, innerWidth - rect.width), y: clamp(p.y, innerHeight - rect.height) };
    atRef.current = next;
    setAt(next);
  }, []);
  useLayoutEffect(() => {
    const fit = () => {
      if (atRef.current) place(atRef.current);
    };
    const observer = new ResizeObserver(fit);
    if (el.current) observer.observe(el.current);
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('resize', fit);
      observer.disconnect();
    };
  }, [place]);
  const reset = () => {
    setAt(null);
    atRef.current = null;
    remember(name, null);
  };
  const drag = (event: React.PointerEvent<HTMLElement>) => {
    const handle = event.currentTarget;
    const rect = el.current?.getBoundingClientRect();
    if (!rect || event.button !== 0 || !event.isPrimary) return;
    moved.current = false;
    const { clientX, clientY, pointerId } = event;
    handle.setPointerCapture(pointerId);
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - clientX,
        dy = e.clientY - clientY;
      if (!moved.current && Math.hypot(dx, dy) < 5) return;
      moved.current = true;
      setDragging(true);
      place({ x: rect.left + dx, y: rect.top + dy });
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('lostpointercapture', end);
      if (moved.current) remember(name, atRef.current);
      setDragging(false);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('lostpointercapture', end);
  };
  return { attach, drag, moved, dragging, reset, style: at ? { left: at.x, top: at.y } : undefined };
}
