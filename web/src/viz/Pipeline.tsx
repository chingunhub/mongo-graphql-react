import { useState, type CSSProperties } from 'react';
import { GitCompareArrows } from 'lucide-react';
import { say } from '../components/Workbench';
import { Stepper, useStepper, VizFrame, layerColor } from './Stepper';
import { InlineMd } from './InlineMd';

export interface PipelineSpec {
  title?: string;
  color?: string;
  input: { label?: string; docs: unknown[]; note?: string };
  stages: { label: string; code?: string; docs: unknown[]; note?: string }[];
}

function compact(v: unknown): string {
  if (v === null) return 'null';
  if (typeof v === 'string') return v.startsWith('$$') ? v.slice(2) : JSON.stringify(v);
  if (typeof v !== 'object') return String(v);
  if (Array.isArray(v)) return '[' + v.map(compact).join(', ') + ']';
  return (
    '{ ' +
    Object.entries(v as object)
      .map(([k, x]) => `${k}: ${compact(x)}`)
      .join(', ') +
    ' }'
  );
}

export function Pipeline({ spec }: { spec: PipelineSpec }) {
  const s = useStepper(spec.stages.length + 1);
  const color = layerColor(spec.color ?? 'mongo');
  const [compare, show] = useState(false);
  const [marked, mark] = useState<string | null>(null);
  const snapshots = [{ ...spec.input, code: undefined }, ...spec.stages];
  const current = snapshots[s.step];
  const pair = compare && s.step > 0;
  if (!snapshots.every((frame) => Array.isArray(frame.docs)))
    return (
      <div className="viz-error" role="alert">
        Missing example rows for {spec.title}.
      </div>
    );
  const renderRows = (index: number) => {
    const stage = snapshots[index];
    const opposite = snapshots[index === s.step ? index - 1 : index + 1];
    return (
      <section className="stage-rows">
        <div>
          <strong>{stage.label ?? say('Input', 'Оролт')}</strong>
          <span>
            {stage.docs.length} {say(stage.docs.length === 1 ? 'row' : 'rows', 'мөр')}
          </span>
        </div>
        {stage.docs.map((value, i) => {
          const code = compact(value);
          const other = pair && opposite.docs.some((d) => compact(d) === code);
          return (
            <button
              type="button"
              key={i}
              disabled={!pair}
              aria-pressed={pair ? marked === code : undefined}
              data-same={!!other}
              onClick={() => mark(marked === code ? null : code)}
            >
              <small>{i + 1}</small>
              <code>{code}</code>
            </button>
          );
        })}
        {stage.docs.length === 0 && <code>[]</code>}
      </section>
    );
  };
  return (
    <VizFrame title={spec.title} s={s}>
      <div className="data-pipeline" style={{ '--pipe': color } as CSSProperties}>
        <div className="pipeline-bar">
          {snapshots.map((stage, i) => (
            <button type="button" aria-current={s.step === i ? 'step' : undefined} onClick={() => s.set(i)} key={i}>
              {stage.label ?? say('Input', 'Оролт')} <small>{stage.docs.length}</small>
            </button>
          ))}
          <button
            className="pipe-compare"
            aria-pressed={pair}
            type="button"
            onClick={() => {
              if (!s.step) s.set(1);
              show(!pair);
              mark(null);
            }}
          >
            <GitCompareArrows size={14} />
            {say('Compare', 'Харьцуулах')}
          </button>
        </div>
        {current.code && <code className="pipeline-code">{current.code}</code>}
        <div className={'stage-pair' + (pair ? ' compare-stages' : '')} key={s.step}>
          {pair && renderRows(s.step - 1)}
          {renderRows(s.step)}
        </div>
        {pair && (
          <p>
            {say(
              'Select a row to highlight exact matches in both steps.',
              'Мөр сонгоход хоёр алхамд яг ижил мөрүүд тодорно.',
            )}
          </p>
        )}
      </div>
      <Stepper s={s} caption={current.note ? <InlineMd text={current.note} /> : null} />
    </VizFrame>
  );
}
