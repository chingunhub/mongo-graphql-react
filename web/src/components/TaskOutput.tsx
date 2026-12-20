import { useEffect, useState } from 'react';
import { Check, CircleHelp, CircleX, ChevronDown, ChevronRight, ArrowRight } from 'lucide-react';
import type { CompileError, RunOutput } from '../api';
import { askMentor } from './MentorDesk';
import { say } from './Workbench';
import { CasePractice } from './CasePractice';
import { FirstBoard } from './FirstBoard';

export function CompileErrors({ errors, onJump }: { errors: CompileError[]; onJump: (e: CompileError) => void }) {
  return (
    <div>
      <div className="result-banner fail">
        ✗ Your code didn't compile <span className="sub">fix this first — nothing ran</span>
      </div>
      {errors.map((e, i) => (
        <div className="compile-error" key={i}>
          <a className="where" href="#" onClick={(ev) => (ev.preventDefault(), onJump(e))}>
            {e.file}
            {e.line ? `:${e.line}:${e.column}` : ''}
          </a>{' '}
          {e.text}
          {e.lineText && <div style={{ color: 'var(--text-dim)', marginTop: 4 }}>{e.lineText.trim()}</div>}
          {e.file === '(hidden tests)' && /No matching export|could not resolve|not exported/i.test(e.text) && (
            <div style={{ marginTop: 6, color: 'var(--text-dim)', fontFamily: 'var(--font)' }}>
              The tests import something your files don't export yet. Check names and <code>export</code>s against the
              brief.
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Crash({ out }: { out: RunOutput }) {
  if (!out.crashed) return null;
  const titles: Record<string, string> = {
    load: 'Your code threw while loading',
    timeout: 'Timed out',
    setup: 'Setup failed',
  };
  return (
    <div className="compile-error">
      <span className="where">{titles[out.crashed.phase] ?? 'Crashed'}</span>
      {'\n'}
      {out.crashed.message}
      {out.crashed.stack && <div style={{ color: 'var(--text-dim)', marginTop: 4 }}>{out.crashed.stack}</div>}
    </div>
  );
}

function ConsolePanel({ out, onJump }: { out: RunOutput | null; onJump: (e: CompileError) => void }) {
  if (!out) return <div className="empty">Run the playground to see what your code prints.</div>;
  if (out.compileErrors) return <CompileErrors errors={out.compileErrors} onJump={onJump} />;
  return (
    <div>
      {out.trace?.board && <FirstBoard picture={out.trace.board} />}
      <Crash out={out} />
      {out.logs.length === 0 && !out.crashed && <div className="empty">(no output) · ran in {out.ms}ms</div>}
      {out.logs.map((l, i) => (
        <div key={i} className={'console-line ' + l.level}>
          {l.test && <span className="tag">[{l.test}]</span>}
          {l.text}
        </div>
      ))}
    </div>
  );
}

export function ConsoleResults({
  out,
  onJump,
  other,
}: {
  out: RunOutput | null;
  onJump: (e: CompileError) => void;
  other?: { out: RunOutput; label: string } | null;
}) {
  if (!other || !out) return <ConsolePanel out={out} onJump={onJump} />;
  const a = other.out.logs,
    b = out.logs;
  const first = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => i).find(
    (i) => a[i]?.text !== b[i]?.text || a[i]?.level !== b[i]?.level,
  );
  return (
    <>
      <div className="compare-summary">
        {other.out.compileErrors || out.compileErrors || other.out.crashed || out.crashed
          ? 'Check each run for errors'
          : first === undefined
            ? 'Console output matches'
            : 'First different console entry · ' + (first + 1)}
        <small>Generated IDs and timings may differ between runs.</small>
      </div>
      <div className="compare-consoles">
        <div>
          <strong>{other.label}</strong>
          <ConsolePanel out={other.out} onJump={onJump} />
        </div>
        <div>
          <strong>Your code</strong>
          <ConsolePanel out={out} onJump={onJump} />
        </div>
      </div>
    </>
  );
}

export function TestsPanel({
  out,
  onJump,
  itemKey,
  onHints,
  onVersions,
  transfer,
}: {
  transfer?: boolean;
  out: RunOutput | null;
  onJump: (e: CompileError) => void;
  itemKey?: string;
  onHints: () => void;
  onVersions: () => void;
}) {
  const first = out?.results.findIndex((r) => !r.passed) ?? -1;
  const [expanded, setExpanded] = useState(first);
  useEffect(() => setExpanded(first), [out, first]);
  if (!out)
    return (
      <div className="empty">
        {say('Submit to check your code against the hidden tests.', 'Нууц тестээр шалгахын тулд Submit дарна уу.')}
      </div>
    );
  if (out.compileErrors) return <CompileErrors errors={out.compileErrors} onJump={onJump} />;
  const passed = out.results.filter((r) => r.passed).length;
  const firstError = out.results[first];
  return (
    <div className="checks">
      {out.results.length > 0 && (
        <div className={'result-banner ' + (out.ok ? 'pass' : 'fail')}>
          {out.ok ? <Check size={18} /> : null}
          <strong>
            {passed}/{out.results.length} {say('passing', 'тэнцсэн')}
          </strong>
          <div className="check-meter" aria-label="Checks">
            {out.results.map((r, i) => (
              <button
                type="button"
                key={i}
                title={r.name}
                aria-label={r.name}
                disabled={r.passed}
                className={r.passed ? 'pass' : expanded === i ? 'current' : 'fail'}
                onClick={() => setExpanded(i)}
              />
            ))}
          </div>
          <span className="sub">{out.ms} ms</span>
        </div>
      )}
      <Crash out={out} />
      {out.ok && itemKey && (
        <CasePractice number={Number(itemKey.slice(1, 3))} variant={transfer ? 'transfer' : 'normal'} />
      )}
      {firstError && (
        <div className="check-next">
          <span>
            {say('First failing check', 'Эхний алдаа')} · {first + 1}
          </span>
          <button type="button" onClick={onHints}>
            {say('Open hints', 'Санамж')}
          </button>
          {itemKey && (
            <button
              type="button"
              onClick={() =>
                askMentor(
                  itemKey,
                  'The first failing check is “' +
                    firstError.name +
                    '”. Help me choose one small thing to inspect. Please leave the fix to me.',
                )
              }
            >
              <CircleHelp size={14} /> {say('Ask mentor', 'Ментороос асуух')}
            </button>
          )}
        </div>
      )}
      {out.results
        .map((r, i) => ({ r, i }))
        .sort((a, b) => Number(a.r.passed) - Number(b.r.passed))
        .map(({ r, i }) => (
          <div key={i} className={'test-row ' + (r.passed ? 'pass' : 'fail')}>
            <button
              type="button"
              className="test-row-head"
              disabled={r.passed}
              aria-expanded={!r.passed && expanded === i}
              onClick={() => setExpanded(expanded === i ? -1 : i)}
            >
              <span className="mark">{r.passed ? <Check size={15} /> : <CircleX size={15} />}</span>
              <span>{r.name}</span>
              <span className="ms">{r.ms}ms</span>
              {r.passed ? null : expanded === i ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {!r.passed && expanded === i && (
              <div className="test-detail">
                {r.message && <pre>{r.message}</pre>}
                {r.hint && (
                  <div className="hint">
                    <b>Try this</b> · {r.hint}
                  </div>
                )}
                {r.stack && (
                  <details>
                    <summary>Stack trace</summary>
                    <pre>{r.stack}</pre>
                  </details>
                )}
              </div>
            )}
          </div>
        ))}
      {out.logs.length > 0 && (
        <details>
          <summary>Console during checks ({out.logs.length})</summary>
          {out.logs.map((l, i) => (
            <div key={i} className={'console-line ' + l.level}>
              {l.test && <span className="tag">[{l.test}]</span>}
              {l.text}
            </div>
          ))}
        </details>
      )}
      <button className="btn small" onClick={onVersions}>
        Compare code versions <ArrowRight size={14} />
      </button>
    </div>
  );
}
