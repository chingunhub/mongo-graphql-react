import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CodeXml,
  ListTree,
  Pause,
  Play,
  RotateCcw,
  Route,
  X,
} from 'lucide-react';
import type { RunTrace, TraceBatch, TraceStep } from '../../../shared/trace';
import {
  batchProblem,
  changedSlot,
  firstChange,
  joinSlots,
  mainStep,
  mentorQuestion,
  stepSummary,
} from '../traceLogic';
import { say } from './Workbench';
import { askMentor } from './MentorDesk';

type Go = (file: string, line: number) => void;

function Wiring({ batch, news }: { batch: TraceBatch; news: boolean }) {
  const slots = joinSlots(batch, news);
  const [slot, choose] = useState(slots.find((s) => s.matches === false)?.index ?? 0);
  const [guess, setGuess] = useState<string | null>(null);
  const here = slots[slot] ?? slots[0];
  if (!here) return <p>No keys in this batch.</p>;
  const rows = Math.max(slots.length, batch.rows.length);
  const height = 38 * rows;
  const byCount = batch.values;
  const first = slots.find((s) => s.matches === false);
  const fail = batch.count !== undefined && batch.size !== batch.count;
  const predicted = !!guess;
  const showCheck = news && !!first && !!batch.rows.length && !byCount && first.expected !== 'null';
  return (
    <div className="wiring">
      <div className="wire-overview">
        <span>
          {batch.size} {batch.size === 1 ? 'key' : 'keys'}
        </span>
        <ArrowRight size={13} />
        <span>{batch.rows.length} observed rows</span>
        <ArrowRight size={13} />
        <b className={fail ? 'mismatch' : undefined}>{batch.count ?? 'No'} results</b>
        <span className="wire-finding">
          {fail
            ? 'Length mismatch'
            : first
              ? 'First mismatch · slot ' + (first.index + 1)
              : news && slots.every((s) => s.matches)
                ? 'All visible slots match'
                : 'In request order'}
        </span>
      </div>
      <div className="wire-scroll">
        <div className="wire-labels">
          <span>Database rows</span>
          <span>{byCount ? 'Requested key → count' : 'Requested → received'}</span>
        </div>
        <div className="wire-grid">
          <div className="wire-column">
            {batch.rows.map((row, i) => {
              const to = slots.find((s) => s.from === i);
              return (
                <button
                  type="button"
                  key={i}
                  className={i === here.from ? 'picked' : ''}
                  disabled={!to}
                  title={row.label + (to ? ' · Slot ' + (to.index + 1) : '')}
                  onClick={() => to && choose(to.index)}
                >
                  <small>{i + 1}</small>
                  <span>{row.label}</span>
                  {row.count !== undefined && <b>{row.count}</b>}
                </button>
              );
            })}
            {!batch.rows.length && <small>No rows observed</small>}
          </div>
          <svg
            className="batch-wires"
            aria-hidden="true"
            viewBox={'0 0 100 ' + height}
            preserveAspectRatio="none"
            style={{ height }}
          >
            {[...slots.filter((s) => s !== here), here].map((s) => {
              if (s.from < 0) return null;
              const y1 = 19 + s.from * 38,
                y2 = 19 + s.index * 38;
              const d = 'M 0 ' + y1 + ' C 48 ' + y1 + ', 52 ' + y2 + ', 100 ' + y2;
              return (
                <g key={s.index} className={(s === here ? 'picked ' : '') + (s.matches === false ? 'bad' : '')}>
                  <path className="bridge" d={d} />
                  <path d={d} />
                  {s === here && <path className="packet" d={d} pathLength="100" />}
                </g>
              );
            })}
          </svg>
          <div className="wire-column targets">
            {slots.map((s) => (
              <button
                key={s.index}
                type="button"
                className={(s === here ? 'picked ' : '') + (s.matches === false ? 'bad' : '')}
                aria-pressed={s === here}
                onClick={() => choose(s.index)}
              >
                <small>{s.index + 1}</small>
                <span>{s.want.label}</span>
                <ArrowRight size={12} />
                <strong>{s.got?.label ?? 'missing'}</strong>
                {s.matches === undefined ? null : s.matches ? <Check size={14} /> : <X size={14} />}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="wire-truth" aria-live="polite">
        <strong>
          {here.want.owner && !byCount ? here.want.owner + ' · ' : ''}Slot {here.index + 1}
        </strong>
        {here.matches !== undefined && news ? (
          <span>
            Expected <b>{here.expected}</b> · Received{' '}
            <b className={here.matches ? 'added' : 'removed'}>{here.got?.label ?? 'no result'}</b>
          </span>
        ) : (
          <span>
            Requested {here.want.label} · Received {here.got?.label ?? 'no result'}
          </span>
        )}
        {byCount && <small>The line follows the requested key. Numbers can repeat.</small>}
      </div>
      {showCheck && (
        <details className="wire-challenge">
          <summary>Try a prediction</summary>
          <p>If the database reverses its rows, which name should still occupy slot {first.index + 1}?</p>
          {batch.rows.map((r, i) => (
            <button
              className="btn small"
              type="button"
              key={i}
              aria-pressed={guess === r.key}
              onClick={() => setGuess(r.key)}
            >
              {r.label}
            </button>
          ))}
          {predicted && (
            <p role="status">
              {guess === first.want.key
                ? 'Exactly. A key keeps its slot even when the database changes the row order.'
                : 'Read the requested key again. Which row carries that identity?'}
            </p>
          )}
        </details>
      )}
      {batch.requested.length < batch.size && <p>Showing the first {batch.requested.length} keys.</p>}
    </div>
  );
}

const labels = {
  query: 'MongoDB',
  document: 'Document',
  batch: 'Loader',
  request: 'GraphQL',
  resolver: 'Resolver',
  console: 'Output',
  cache: 'Cache',
  service: 'Service',
};

function Details({
  step,
  trace,
  go,
  itemKey,
  output,
  old,
}: {
  step: TraceStep;
  trace: RunTrace;
  go: Go;
  itemKey?: string;
  output?: string;
  old: boolean;
}) {
  return (
    <div className="event-view">
      <div className="event-heading">
        <span className={'event-layer ' + step.layer}>{labels[step.layer]}</span>
        <strong>{step.title}</strong>
        {step.source && (
          <button
            type="button"
            className="code-link"
            title={old ? 'Open this line in your current file' : 'Jump to source'}
            onClick={() => go(step.source!.file, step.source!.line)}
          >
            <CodeXml size={14} />
            {old && 'Now · '}
            {step.source.file.split('/').pop()}:{step.source.line}
          </button>
        )}
        {itemKey && (
          <button
            type="button"
            className="icon-btn"
            title="Ask about this step"
            onClick={() => askMentor(itemKey, mentorQuestion(step, trace))}
          >
            <CircleHelp size={16} />
            <span>Ask</span>
          </button>
        )}
      </div>
      {step.batch ? (
        <Wiring batch={step.batch} key={step.id} news={trace.example === 'newsroom'} />
      ) : output !== undefined ? (
        <pre className="trace-console">{output}</pre>
      ) : (
        <>
          <div className="event-route">
            <div>
              <small>{step.layer === 'resolver' ? 'Response path' : 'Input'}</small>
              <b>{step.detail || step.title}</b>
            </div>
            <ArrowRight size={20} />
            <div className={step.state}>
              <small>{step.state === 'error' ? 'Failed' : 'Output'}</small>
              <b>{step.result ?? step.state}</b>
            </div>
          </div>
          {!!step.fields?.length && (
            <div className="trace-fields">
              <span>Before</span>
              {step.fields.map((f, i) => (
                <code key={i}>{f}</code>
              ))}
            </div>
          )}
          {!!step.after?.length && (
            <div className="trace-fields">
              <span>After</span>
              {step.after.map((f, i) => (
                <code key={i} className={step.fields?.includes(f) ? '' : 'added'}>
                  {f}
                </code>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

type Logs = readonly { text: string }[];
export function TraceReplay({
  trace,
  logs,
  previous,
  itemKey,
  go,
}: {
  trace: RunTrace;
  logs: Logs;
  previous?: { trace: RunTrace; label: string; logs: Logs };
  itemKey?: string;
  go: Go;
}) {
  const [old, setOld] = useState(false);
  const viewing = old && previous ? previous.trace : trace;
  const change = useMemo(
    () => previous && firstChange(previous.trace, trace, previous.logs, logs),
    [previous?.trace, trace, previous?.logs, logs],
  );
  const diff = changedSlot(change?.prev, change?.next);
  const start = (change?.next ?? mainStep(trace))?.id ?? 1;
  const [selected, set] = useState(start);
  const [list, setList] = useState(false);
  const [playing, play] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const steps = viewing.steps;
  const current = steps[selected - 1] ?? steps.at(-1);
  const consoleLines = old && previous ? previous.logs : logs;
  const layers = [...new Set(steps.map((s) => s.layer))];
  const batches = steps.filter((s) => s.batch);
  const requests = steps.filter((s) => s.layer === 'request');
  const news = viewing.example === 'newsroom';
  const show = (n: number) => {
    set(Math.min(steps.length, Math.max(1, n)));
    play(false);
  };
  useEffect(() => {
    if (!playing) return;
    if (selected >= steps.length) {
      play(false);
      return;
    }
    const timer = setTimeout(() => set((v) => v + 1), 1350);
    return () => clearTimeout(timer);
  }, [playing, selected, steps.length]);
  useEffect(() => {
    const el = scroll.current?.querySelector<HTMLElement>('[aria-current="step"]');
    if (el && scroll.current) scroll.current.scrollTop = el.offsetTop - scroll.current.clientHeight / 2;
  }, [current, list]);
  if (!current) return <div className="empty">No steps were recorded. Open the console for output.</div>;
  const queryCount = steps.filter((s) => s.layer === 'query' && s.request === current.request).length;
  const groups = batches.filter((s) => s.request === current.request);
  const jumpRequest = (id: number) => {
    const req = steps.filter((s) => s.request === id);
    const focus = req.find((s) => batchProblem(s, news)) ?? req.find((s) => s.batch) ?? req[0];
    if (focus) show(focus.id);
  };
  return (
    <div className="replay">
      {previous && (
        <div className="replay-compare">
          <button
            type="button"
            aria-pressed={old}
            onClick={() => {
              setOld(true);
              show(current.id);
            }}
          >
            {previous.label}
          </button>
          <button
            type="button"
            aria-pressed={!old}
            onClick={() => {
              setOld(false);
              show(current.id);
            }}
          >
            Your code
          </button>
          {change ? (
            <button
              type="button"
              onClick={() => show(change.index + 1)}
              title={stepSummary(change.prev) + ' → ' + stepSummary(change.next)}
            >
              {diff ? (
                <>
                  Slot {diff.slot} · {diff.from} → {diff.to}
                </>
              ) : (
                'First change · step ' + (change.index + 1)
              )}
            </button>
          ) : (
            <small>Same recorded steps</small>
          )}
        </div>
      )}
      <div className="playback">
        <button
          type="button"
          className="icon-btn"
          title="Show all steps"
          aria-pressed={list}
          onClick={() => setList(!list)}
        >
          <ListTree size={16} />
        </button>
        <button type="button" className="icon-btn" title="From start" onClick={() => show(1)}>
          <RotateCcw size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title="Previous step"
          disabled={current.id <= 1}
          onClick={() => show(current.id - 1)}
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title={playing ? 'Pause replay' : 'Play replay'}
          onClick={() => {
            if (!playing && current.id === steps.length) set(1);
            play(!playing);
          }}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <button
          type="button"
          className="icon-btn"
          title="Next step"
          disabled={current.id >= steps.length}
          onClick={() => show(current.id + 1)}
        >
          <ChevronRight size={16} />
        </button>
        <input
          type="range"
          aria-label="Replay step"
          min={1}
          max={steps.length}
          value={current.id}
          onChange={(e) => show(Number(e.target.value))}
        />
        <span>
          {current.id} / {steps.length}
          {viewing.trimmed ? '+' : ''}
        </span>
        <button
          type="button"
          className="icon-btn"
          title="Return to key event"
          onClick={() => show(mainStep(viewing).id)}
        >
          <Route size={16} />
        </button>
      </div>
      {!!requests.length && (
        <div className="request-picker">
          <select
            aria-label="Request"
            value={current.request ?? ''}
            onChange={(e) => (e.target.value ? jumpRequest(Number(e.target.value)) : show(1))}
          >
            {!current.request && <option value="">Outside request</option>}
            {requests.map((s) => (
              <option key={s.id} value={s.request}>
                {s.request} · {s.label ?? s.detail}
              </option>
            ))}
          </select>
          {!!groups.length && (
            <select
              aria-label="Loader batch"
              value={current.batch ? current.id : ''}
              onChange={(e) => show(Number(e.target.value))}
            >
              {!current.batch && (
                <option value="" disabled>
                  Choose batch
                </option>
              )}
              {groups.map((s, i) => (
                <option key={s.id} value={s.id}>
                  {i + 1} · {s.title}
                  {batchProblem(s, news) ? ' ×' : ''}
                </option>
              ))}
            </select>
          )}
          {current.request && queryCount > 0 && (
            <span>
              {queryCount} {queryCount === 1 ? 'query' : 'queries'}
              {news ? ' · goal 3' : ''}
            </span>
          )}
        </div>
      )}
      {layers.length > 1 && !current.batch && (
        <div className="trace-layers" aria-label="Jump to the next matching event">
          {layers.map((l) => {
            const matches = steps.filter((s) => s.layer === l);
            return (
              <button
                type="button"
                key={l}
                className={l}
                aria-pressed={current.layer === l}
                title={'Next · ' + labels[l]}
                onClick={() => show((matches.find((s) => s.id > current.id) ?? matches[0]).id)}
              >
                {labels[l]} <b>{matches.length}</b>
              </button>
            );
          })}
        </div>
      )}
      <div className={'replay-stage' + (list ? ' with-list' : '')}>
        {list && (
          <div ref={scroll} className="event-list">
            {steps.map((s) => (
              <button
                key={s.id}
                aria-current={current.id === s.id ? 'step' : undefined}
                className={s.state === 'error' || batchProblem(s, news) ? 'mismatch' : ''}
                onClick={() => show(s.id)}
              >
                <small>{s.id}</small>
                {s.title}
              </button>
            ))}
          </div>
        )}
        <Details
          key={(old ? 'old' : 'now') + current.id}
          step={current}
          trace={viewing}
          go={go}
          itemKey={old ? undefined : itemKey}
          old={old}
          output={current.logIndex === undefined ? undefined : consoleLines[current.logIndex]?.text}
        />
      </div>
      <p className="trace-note">
        {say(
          'Recorded from your playground in start order. Select a step to inspect its result.',
          'Таны ажиллуулсан кодын алхмуудыг эхэлсэн дарааллаар харуулав.',
        )}
        {viewing.trimmed && ' Recording limit reached.'}
      </p>
    </div>
  );
}
