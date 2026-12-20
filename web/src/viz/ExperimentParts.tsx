import type { ReactNode } from 'react';
import { CheckCircle2, CircleAlert, Lightbulb } from 'lucide-react';

export function Switches<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (option: T) => void;
}) {
  return (
    <div className="xp-choices" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" onClick={() => onChange(id)} aria-pressed={id === value}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function Finding({ tone = 'hint', children }: { tone?: 'good' | 'bad' | 'hint'; children: ReactNode }) {
  const Icon = tone === 'good' ? CheckCircle2 : tone === 'bad' ? CircleAlert : Lightbulb;
  return (
    <div className={'xp-finding ' + tone} role="status">
      <Icon size={18} />
      <div>{children}</div>
    </div>
  );
}
