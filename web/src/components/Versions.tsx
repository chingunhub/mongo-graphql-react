import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, GitCompare, Pin, RotateCcw, Trash2 } from 'lucide-react';
import type { Files, RunOutput } from '../api';
import {
  checkDelta,
  editable,
  lineDiff,
  overlay,
  sameFiles,
  updateVersions,
  versionStore,
  type Snapshot,
} from '../logbook';
import { say } from './Workbench';

export function useVersions(key: string | null, readonly: Set<string>) {
  const [records, setRecords] = useState<Snapshot[]>([]);
  const [temporary, setTemporary] = useState(false);
  const copy = useRef<Snapshot[]>([]);
  const generation = useRef(0);
  const update = useCallback(
    (change?: (a: Snapshot[]) => Snapshot[]) => {
      if (!key) return;
      const request = ++generation.current;
      if (change) {
        copy.current = change(copy.current);
        setRecords(copy.current);
      }
      if (temporary) return;
      versionStore(key, change).then(
        (next) => {
          if (generation.current !== request) return;
          copy.current = next;
          setRecords(next);
        },
        () => setTemporary(true),
      );
    },
    [key, temporary],
  );
  useEffect(() => {
    update();
  }, [update]);
  const record = useCallback(
    (label: string, files: Files, out?: RunOutput, pinned = false) => {
      const snapshot: Snapshot = {
        id: crypto.randomUUID(),
        at: Date.now(),
        label,
        pinned,
        files: editable(files, readonly),
        checks: out?.results.map(({ name, passed }) => ({ name, passed })),
      };
      update((a) => updateVersions(a, snapshot));
      return snapshot.id;
    },
    [readonly, update],
  );
  const remove = (id: string) => update((a) => a.filter((v) => v.id !== id));
  return { records, record, remove, temporary };
}

function FileChanges({
  path,
  old,
  current,
  jump,
}: {
  path: string;
  old: string;
  current: string;
  jump: (path: string, line: number) => void;
}) {
  const diff = useMemo(() => lineDiff(old, current), [old, current]);
  const [all, expand] = useState(false);
  const added = diff.filter((d) => !d.before).length;
  const removed = diff.filter((d) => !d.after).length;
  const show = (i: number) => all || diff.slice(Math.max(i - 2, 0), i + 3).some((d) => !d.before || !d.after);
  return (
    <details open className="file-diff">
      <summary>
        {path} <span className="added">+{added}</span> <span className="removed">−{removed}</span>
      </summary>
      <div className="patch-lines">
        {diff.map((d, i) =>
          show(i) ? (
            <button
              key={i}
              type="button"
              disabled={!d.after}
              title={d.after ? 'Open line ' + d.after : 'Removed from current file'}
              onClick={() => d.after && jump(path, d.after)}
              className={!d.before ? 'new-line' : !d.after ? 'old-line' : ''}
            >
              <span>{d.before}</span>
              <span>{d.after}</span>
              <b>{!d.before ? '+' : !d.after ? '−' : ' '}</b>
              <code>{d.text}</code>
            </button>
          ) : !i || show(i - 1) ? (
            <button className="gap-line" key={i} onClick={() => expand(true)}>
              ··· Show unchanged lines
            </button>
          ) : null,
        )}
      </div>
    </details>
  );
}

export function Versions({
  versions,
  files,
  readonly,
  tests,
  selected,
  select,
  pin,
  restore,
  jump,
  compare,
  solution,
  busy,
}: {
  versions: ReturnType<typeof useVersions>;
  files: Files;
  readonly: Set<string>;
  tests: RunOutput | null;
  selected: string;
  select: (s: string) => void;
  pin: () => void;
  restore: (files: Files) => void;
  jump: (path: string, line: number) => void;
  compare?: (other: Files, label: string) => void;
  solution: Files | null;
  busy: boolean;
}) {
  const { records, remove } = versions;
  const ref = solution && selected === 'reference';
  const base =
    records.find((v) => v.id === selected) ??
    records.find((v) => !sameFiles(v.files, editable(files, readonly))) ??
    records[0];
  const previous = ref ? solution : base?.files;
  const paths = previous
    ? Object.keys(previous).filter((p) => !readonly.has(p) && p in files && previous[p] !== files[p])
    : [];
  const delta = ref ? null : checkDelta(base?.checks, tests);
  const date = (v: Snapshot) =>
    new Date(v.at).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  return (
    <div className="history">
      <div className="history-bar">
        <button type="button" className="btn small" onClick={pin}>
          <Pin size={14} />
          {say('Pin current code', 'Одоогийн кодыг тогтоох')}
        </button>
        {previous && (
          <>
            <select
              aria-label="Compare with"
              value={ref ? 'reference' : base?.id}
              onChange={(e) => select(e.target.value)}
            >
              {records.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.pinned ? '◆ ' : ''}
                  {v.label} · {date(v)}
                </option>
              ))}
              {solution && <option value="reference">Revealed solution</option>}
            </select>
            <ArrowRight size={14} /> {say('Your code', 'Чиний код')}
            {!ref && (
              <button
                type="button"
                className="icon-btn"
                title="Remove version"
                onClick={() => {
                  if (confirm('Remove this version from this browser? Your working files stay as they are.')) {
                    remove(base.id);
                    select('');
                  }
                }}
              >
                <Trash2 size={15} />
              </button>
            )}
          </>
        )}
      </div>
      <p className="history-note">
        {versions.temporary
          ? say(
              'Browser storage is unavailable. Versions will last until you leave this task.',
              'Хөтөч хадгалах боломжгүй байна. Энэ дасгалаас гарахад хувилбарууд арилна.',
            )
          : say(
              'This browser keeps five recent versions per exercise. Pins stay until you remove them.',
              'Энэ хөтөч дасгал бүрийн сүүлийн таван хувилбарыг хадгална. Тогтоосон хувилбаруудыг өөрөө устгана.',
            )}
      </p>
      {delta?.map((r, i) => (
        <div className={r.passed ? 'added' : 'removed'} key={i}>
          {r.passed ? 'Now passing' : 'Now failing'} · {r.name}
        </div>
      ))}
      {previous && !paths.length && (
        <p className="empty">{say('These files match your current code.', 'Код адил байна.')}</p>
      )}
      {previous && paths.length > 0 && (
        <>
          <div className="history-bar">
            {compare && (
              <button
                type="button"
                disabled={busy}
                className="btn small primary"
                title="Run both versions in separate sandboxes with your current playground"
                onClick={() => compare(overlay(files, previous, readonly, true), ref ? 'Reference' : base.label)}
              >
                <GitCompare size={15} /> Compare runs
              </button>
            )}
            {!ref && (
              <button
                type="button"
                disabled={busy}
                className="btn small"
                onClick={() => {
                  if (
                    confirm(
                      'Restore ' + paths.length + ' changed file(s)? A copy of your current code will be pinned first.',
                    )
                  )
                    restore(overlay(files, previous, readonly));
                }}
              >
                <RotateCcw size={14} /> Restore version
              </button>
            )}
            {compare && <small>Both runs use your current playground.</small>}
          </div>
          {paths.map((p) => (
            <FileChanges key={p} path={p} old={previous[p]} current={files[p]} jump={jump} />
          ))}
        </>
      )}
    </div>
  );
}
