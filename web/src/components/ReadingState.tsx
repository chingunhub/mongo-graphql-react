import { createContext, useContext, useState, type ReactNode } from 'react';
import { recall, remember } from './Workbench';

// Only authored lessons have a reading scope. Due reviews, the tutor and code
// submissions never read a remembered classroom answer.
const Reading = createContext<string | null>(null);
export function ReadingScope({ name, children }: { name: string; children: ReactNode }) {
  return <Reading.Provider value={name}>{children}</Reading.Provider>;
}

export function useReadingValue<T>(kind: string, source: string, initial: T, validate: (next: T) => boolean) {
  const scope = useContext(Reading);
  const key = scope && kind + '-' + scope + '-' + source.slice(0, 65);
  const [value, set] = useState<T>(() => {
    if (!key) return initial;
    const saved = recall<{ source: string; value: T } | null>(key, null);
    return saved?.source === source && validate(saved.value) ? saved.value : initial;
  });
  const change = (v: T) => {
    set(v);
    if (key) remember(key, { source, value: v });
  };
  return [value, change, scope] as const;
}
