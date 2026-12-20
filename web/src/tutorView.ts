import { useLayoutEffect } from 'react';

type Location =
  | { part: number; example?: number; frame?: number }
  | { file: string; line?: number; end?: number; panel?: string; frame?: number; example?: boolean };
type Source = { key: string; read: () => Location | undefined; flush?: () => Promise<void> | undefined };

// Read on demand, even when the tutor is in a separate window. A mounted
// reader or editor publishes coordinates only, never DOM text or private notes.
let current: Source | undefined;
export function useTutorView(source: Source) {
  useLayoutEffect(() => {
    current = source;
    return () => {
      if (current === source) current = undefined;
    };
  }, [source]);
}

export function tutorView(key: string) {
  return current?.key === key ? current.read() : undefined;
}

export async function prepareTutorView(key: string) {
  const source = current;
  if (!source || source.key !== key) return;
  const view = source.read();
  await source.flush?.();
  return view;
}

export function lessonView(container: HTMLElement | null, index: number): Location {
  if (!container) return { part: index };
  const bounds = container.getBoundingClientRect();
  const examples = [...container.querySelectorAll<HTMLElement>('.reading-part:not([hidden]) .lesson-example')];
  // In full-lesson mode a walkthrough may already fill the screen before
  // the next heading reaches the bookmark line.
  const showing =
    examples.find((node) => node.querySelector('dialog[open]')) ??
    examples.find((node) => {
      const rect = node.getBoundingClientRect();
      const middle = bounds.top + bounds.height * 0.48;
      return rect.top < middle && rect.bottom > middle;
    });
  const section = showing?.closest<HTMLElement>('[data-part]');
  if (!section || !showing) return { part: index };
  const frame = showing.querySelector<HTMLInputElement>('.stepper input[type=range]')?.valueAsNumber;
  return {
    part: Number(section.dataset.part),
    example: [...section.querySelectorAll('.lesson-example')].indexOf(showing),
    frame,
  };
}
