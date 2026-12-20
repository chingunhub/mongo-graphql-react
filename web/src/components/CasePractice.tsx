import { lazy, Suspense, useState } from 'react';
import { Clock3, ScanLine } from 'lucide-react';
import { recall, say } from './Workbench';
import { dueCase, type CaseBook } from '../cases/model';
import type { ModuleSummary } from '../api';

const CaseDialog = lazy(() => import('./CaseDialog'));
export const practiceKey = 'investigations-1';

export function CasePractice({
  number,
  variant = 'normal',
  onDone,
}: {
  number: number;
  variant?: 'normal' | 'retry' | 'transfer' | 'path';
  onDone?: () => void;
}) {
  const [opened, open] = useState(false);
  const caption =
    variant === 'transfer'
      ? say('Try a new case on your own', 'Өөр жишээг бие дааж турших')
      : variant === 'retry'
        ? say('Try the next case', 'Дараах жишээг турших')
        : say('Find the first mistake', 'Эхний алдааг олох');
  return (
    <>
      <button type="button" className={'case-trigger ' + variant} onClick={() => open(true)} aria-haspopup="dialog">
        <ScanLine size={16} />
        {caption}
        <small>
          <Clock3 size={12} />
          {say('2 min', '2 мин')}
        </small>
      </button>
      {opened && (
        <Suspense fallback={<span role="status" className="spinner" />}>
          <CaseDialog
            number={number}
            close={(answered) => {
              open(false);
              if (answered) onDone?.();
            }}
          />
        </Suspense>
      )}
    </>
  );
}

export function RecallCase({ modules }: { modules: ModuleSummary[] }) {
  const [done, close] = useState(false);
  const number = dueCase(
    recall<CaseBook>(practiceKey, {}) ?? {},
    modules.map((m) => m.number),
  );
  const mod = modules.find((m) => m.number === number);
  if (!mod || done) return null;
  return (
    <aside className="recall-case">
      <div>
        <span>{say('Another example', 'Өөр жишээ')}</span>
        <strong>{mod.title}</strong>
      </div>
      <CasePractice number={mod.number} variant="retry" onDone={() => close(true)} />
    </aside>
  );
}
