import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Database, Eye, GitCompare, Radio } from 'lucide-react';
import type { CacheChange } from '../../../shared/cache-trace';
import { say } from './Workbench';

function isCacheChange(value: unknown): value is CacheChange {
  if (!value || typeof value !== 'object') return false;
  const event = value as CacheChange;
  return (
    [event.client, event.index, event.records].every(Number.isInteger) &&
    Array.isArray(event.changes) &&
    event.changes.length <= 100 &&
    event.changes.every(
      (change) =>
        change &&
        typeof change.field === 'string' &&
        typeof change.record === 'string' &&
        [change.before, change.after].every((v) => v === undefined || typeof v === 'string'),
    )
  );
}

export function PreviewLab({ url, owner, observe }: { url: string; owner: Window | null; observe: boolean }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [events, update] = useState<CacheChange[]>([]);
  const [watch, show] = useState(false);
  const [at, select] = useState<'latest' | string>('latest');
  const [record, filter] = useState('');
  const [response, report] = useState<{
    operationName: string;
    fields: string[];
    failed: boolean;
    changed: boolean;
  } | null>(null);
  const key = (e: CacheChange) => e.client + '-' + e.index;
  const current = events.find((e) => key(e) === at) ?? events.at(-1);
  const records = new Set(current?.changes.map((c) => c.record));
  const selected = records.has(record) ? record : '';
  useEffect(() => {
    if (!observe) return;
    const parent = owner ?? window;
    const accept = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== ref.current?.contentWindow) return;
      if (e.data?.type === 'forge:mutation') {
        const { operationName, fields, failed, changed } = e.data;
        if (typeof operationName === 'string' && Array.isArray(fields) && fields.every((f) => typeof f === 'string'))
          report({ operationName, fields, failed: !!failed, changed: !!changed });
        return;
      }
      if (e.data?.type !== 'forge:cache') return;
      const change = e.data.change;
      if (isCacheChange(change)) update((old) => [...old.slice(-31), change]);
    };
    parent.addEventListener('message', accept);
    return () => parent.removeEventListener('message', accept);
  }, [owner, observe]);
  return (
    <div className={'preview-lab' + (watch ? ' cache-open' : '')}>
      {observe && (
        <div className="cache-toolbar">
          <button type="button" aria-pressed={!watch} onClick={() => show(false)}>
            <Eye size={15} /> {say('App', 'Апп')}
          </button>
          <button type="button" aria-pressed={watch} onClick={() => show(true)}>
            <Database size={14} /> {say('Apollo cache', 'Apollo кэш')} <small>{events.length}</small>
          </button>
          {watch && (
            <span>
              <Radio size={14} /> {say('Watching', 'Ажиглаж байна')}
            </span>
          )}
        </div>
      )}
      <div className="preview-and-cache">
        <iframe className="preview-frame" ref={ref} src={url} title="Preview" />
        {watch && (
          <div className="cache-inspector">
            {response && (
              <div role="status" className="mutation-observed">
                <strong>
                  {response.operationName} · {response.failed ? 'GraphQL error' : 'Response received'}
                </strong>
                {response.fields.length > 0 && <code>{response.fields.join(' · ')}</code>}
                <span>
                  {response.changed
                    ? 'A cache change was observed during the request.'
                    : 'No visible cache change at response time. Check which fields came back.'}
                </span>
              </div>
            )}
            {current ? (
              <>
                <div className="cache-tools">
                  <select
                    aria-label="Cache event"
                    value={current && at === key(current) ? at : 'latest'}
                    onChange={(e) => select(e.target.value)}
                  >
                    <option value="latest">{say('Latest', 'Сүүлчийн')}</option>
                    {events.map((e, i) => (
                      <option key={i} value={key(e)}>
                        Client {e.client} · #{e.index}
                      </option>
                    ))}
                  </select>
                  <select aria-label="Cache record" value={selected} onChange={(e) => filter(e.target.value)}>
                    <option value="">{say('All changes', 'Бүх өөрчлөлт')}</option>
                    {[...records].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div className="cache-info">
                  <GitCompare size={14} /> Client {current.client} · #{current.index} · {current.records} records
                </div>
                {current.changes
                  .filter((c) => !selected || selected === c.record)
                  .map((c, i) => (
                    <div className="cache-field" key={i}>
                      <strong>
                        {c.record} · {c.field}
                      </strong>
                      <span>
                        <code>{c.before ?? '—'}</code>
                        <ArrowRight size={13} />
                        <code className={c.after ? 'added' : 'removed'}>{c.after ?? 'removed'}</code>
                      </span>
                    </div>
                  ))}
                <p>
                  {current.limited && 'Partial snapshot. '}Shows field types, list sizes, statuses and counts. Record
                  numbers stay stable for this preview.
                </p>
              </>
            ) : (
              <p>
                {say(
                  'Waiting for the first cache change. Try loading a project in the app.',
                  'Кэш өөрчлөгдөхийг хүлээж байна. Апп дээр төсөл ачаалж үзээрэй.',
                )}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
