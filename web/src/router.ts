import { startTransition, useEffect, useState } from 'react';
import type { ReadingTarget } from './study';
import { courseUrl } from './profile';

const listeners = new Set<() => void>();
const guards = new Set<() => Promise<void>>();
let currentPath = location.pathname;
let navigating = 0;
// A search selection can arrive before the lesson fetch, or while it is already
// open. Keep the destination only until the reader is ready. Never put notes in URLs.
let destination: ReadingTarget | undefined;
let reader: { path: string; jump: (target: ReadingTarget) => void } | undefined;
function deliver() {
  if (destination && reader?.path === currentPath) {
    const target = destination;
    destination = undefined;
    reader.jump(target);
  }
}
export function onReaderReady(key: string, jump: (target: ReadingTarget) => void) {
  const active = { path: '/learn/' + key, jump };
  reader = active;
  deliver();
  return () => {
    if (reader === active) reader = undefined;
  };
}
export function beforeNavigate(flush: () => Promise<void>) {
  guards.add(flush);
  return () => {
    guards.delete(flush);
  };
}
export async function flushEditors() {
  await Promise.all([...guards].map((flush) => flush()));
}

export async function navigate(to: string, target?: ReadingTarget) {
  const url = new URL(to, location.href);
  if (url.origin !== location.origin) return;
  if (url.pathname === currentPath) {
    if (target) {
      destination = target;
      deliver();
    }
    return;
  }
  const request = ++navigating;
  try {
    await flushEditors();
  } catch {
    return;
  } // The editor keeps the draft and shows its save error.
  if (request !== navigating) return;
  history.pushState(null, '', courseUrl(to));
  destination = target;
  currentPath = url.pathname;
  listeners.forEach((l) => l());
}

window.addEventListener('popstate', async () => {
  const request = ++navigating;
  const target = location.pathname;
  try {
    await flushEditors();
  } catch {
    if (request === navigating) history.pushState(null, '', courseUrl(currentPath));
    return;
  }
  if (request !== navigating) return;
  currentPath = target;
  destination = undefined;
  listeners.forEach((l) => l());
});

export function usePath() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const l = () => startTransition(() => setPath(location.pathname));
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return path;
}

/** Intercept clicks on same-origin links so navigation stays client-side. */
export function onLinkClick(e: React.MouseEvent<HTMLAnchorElement>) {
  const href = e.currentTarget.getAttribute('href');
  if (!href || !href.startsWith('/') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  if (/^\/(preview|launch|reference|mine)\//.test(href)) return;
  e.preventDefault();
  navigate(href);
}
