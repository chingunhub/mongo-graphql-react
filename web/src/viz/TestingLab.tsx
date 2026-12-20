import { useCallback, useEffect, useRef, useState } from 'react';
import { within } from '@testing-library/dom';
import { ArrowRight, Check, CircleAlert, Play, RotateCcw } from 'lucide-react';
import { Finding, Switches } from './ExperimentParts';
import { VizFrame } from './Stepper';

type Fixture = 'filled' | 'empty' | 'failed';
type Method = 'getByRole' | 'queryByRole' | 'findByRole';
type Target = 'listitem' | 'alert';
type Result = 'node' | 'null' | 'error' | 'timeout';
type Run = { phase: 'idle' | 'pending' | 'loaded'; result?: Result; found?: string };
const replyAt = 480;
const deadline = 1150;

/** Use the installed Testing Library against the exact DOM shown on the left.
 * The query is scoped to the example, so other examples cannot satisfy it. */
export function TestingLab() {
  const [fixture, show] = useState<Fixture>('filled');
  const [method, choose] = useState<Method>('getByRole');
  const [role, aim] = useState<Target>('listitem');
  const [status, update] = useState<Run>({ phase: 'idle' });
  const panel = useRef<HTMLDivElement>(null);
  const id = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const reset = useCallback(() => {
    id.current++;
    clearTimeout(timer.current);
    update({ phase: 'idle' });
  }, []);
  useEffect(
    () => () => {
      id.current++;
      clearTimeout(timer.current);
    },
    [],
  );
  const loaded = status.phase === 'loaded';
  const waiting = status.phase === 'pending' || (loaded && !status.result);
  function run() {
    if (!panel.current || waiting) return;
    const attempt = ++id.current;
    update({ phase: 'pending' });
    timer.current = window.setTimeout(() => {
      if (id.current === attempt) update((prev) => ({ ...prev, phase: 'loaded' }));
    }, replyAt);
  }
  // Wait for React to commit the new loading state before querying on replays.
  useEffect(() => {
    if (status.phase !== 'pending' || !panel.current) return;
    const attempt = id.current;
    const ui = within(panel.current);
    function report(result: Result, node?: HTMLElement) {
      if (id.current !== attempt) return;
      const found = node?.textContent ?? '';
      update((old) => ({ ...old, result, found }));
    }
    if (method === 'findByRole') {
      void ui.findByRole(role, {}, { timeout: deadline }).then(
        (node) => report('node', node),
        () => report('timeout'),
      );
    } else {
      try {
        const node = ui[method](role);
        if (node) report('node', node);
        else report('null');
      } catch {
        report('error');
      }
    }
  }, [status.phase, method, role]);

  const { result } = status;
  const arrives = (fixture === 'filled' && role === 'listitem') || (fixture === 'failed' && role === 'alert');
  const advice =
    result === 'node'
      ? 'The query retried after the DOM changed. It found “' + status.found + '”.'
      : result === 'timeout'
        ? fixture === 'empty'
          ? 'An empty list never renders a row. Check the empty message instead.'
          : 'No matching role appeared before timeout. Inspect the rendered panel and choose the role it actually exposes.'
        : result === 'error'
          ? arrives
            ? 'getByRole threw while the screen was loading. Try findByRole with the same response.'
            : 'getByRole threw immediately. Check the response and the role you requested.'
          : result === 'null'
            ? arrives
              ? 'It returned null at the first render. An absence check would pass even though the element appears later.'
              : 'null only describes that first render. Wait for loading to end before asserting absence.'
            : waiting
              ? 'findByRole is waiting for the requested role.'
              : 'Will the query find a row if the response takes half a second?';
  return (
    <VizFrame title="Test a real DOM · Testing Library">
      <div className="experiment test-lab">
        <div className="xp-options">
          <Switches<Fixture>
            label="Server response"
            options={[
              ['filled', 'One issue'],
              ['empty', 'Empty'],
              ['failed', 'Error'],
            ]}
            value={fixture}
            onChange={(v) => {
              reset();
              show(v);
            }}
          />
          <Switches<Target>
            label="Look for a role"
            options={[
              ['listitem', 'listitem'],
              ['alert', 'alert'],
            ]}
            value={role}
            onChange={(v) => {
              reset();
              aim(v);
            }}
          />
        </div>
        <div className="xp-options">
          <Switches<Method>
            label="Testing Library query"
            value={method}
            options={[
              ['getByRole', 'getByRole'],
              ['queryByRole', 'queryByRole'],
              ['findByRole', 'findByRole'],
            ]}
            onChange={(v) => {
              reset();
              choose(v);
            }}
          />
        </div>
        <div className="query-sample">
          {method === 'findByRole' ? 'await ' : ''}screen.{method}('{role}')
        </div>
        <div className="test-race">
          <div>
            <span className="xp-kicker">Rendered panel</span>
            <div className="test-screen" ref={panel}>
              {!loaded ? (
                <span>{waiting && <span className="spinner" />} Loading issues…</span>
              ) : fixture === 'filled' ? (
                <ul>
                  <li>
                    <b>TF-12</b> Map export
                  </li>
                </ul>
              ) : fixture === 'failed' ? (
                <div role="alert">
                  <CircleAlert size={16} /> Couldn’t load issues.
                </div>
              ) : (
                <span>No issues match.</span>
              )}
            </div>
          </div>
          <ArrowRight size={18} />
          <div>
            <span className="xp-kicker">Test result</span>
            <div className={'test-return ' + (result ?? '')}>
              {result === 'node' ? (
                <>
                  <Check size={16} />
                  <code>&lt;{role === 'alert' ? 'div' : 'li'}&gt;</code> found
                </>
              ) : result === 'null' ? (
                <code>null</code>
              ) : result === 'error' ? (
                'Threw immediately'
              ) : result === 'timeout' ? (
                'Timed out'
              ) : waiting ? (
                'Waiting…'
              ) : (
                'Ready to run'
              )}
            </div>
          </div>
        </div>
        <div className="test-rail">
          <span className={status.phase !== 'idle' ? 'lit' : ''}>1 · First render</span>
          <span className={loaded ? 'lit' : ''}>2 · Response</span>
          <span className={result === 'timeout' ? 'late' : ''}>3 · Timeout</span>
        </div>
        <div className="xp-tools">
          <button type="button" className="icon-btn" title="Reset example" onClick={reset}>
            <RotateCcw size={15} />
          </button>
          <button type="button" className="btn primary small" onClick={run} disabled={waiting}>
            <Play size={14} />
            Run test
          </button>
        </div>
        <Finding tone={result === 'node' ? 'good' : result === 'error' || result === 'timeout' ? 'bad' : 'hint'}>
          {advice}
        </Finding>
      </div>
    </VizFrame>
  );
}
