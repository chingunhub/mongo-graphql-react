import { useState } from 'react';
import { Box, Check, CircleAlert, RefreshCw, RotateCcw, Send, UserRound } from 'lucide-react';
import { Finding, Switches } from './ExperimentParts';
import { VizFrame } from './Stepper';
import { audience, incidents, inspect, type Action, type Area, type Tenant } from './incidentSamples';

export function TraceDesk() {
  const [index, setIndex] = useState('0');
  const [actions, setActions] = useState<Action[]>([]);
  const [row, select] = useState<number | null>(null);
  const current = incidents[Number(index)];
  const { spans, pending, receipt, visible, finding, complete } = inspect(current, actions);
  const duration = spans.at(-1)!.start + spans.at(-1)!.duration;
  const focus = row ?? spans.findIndex((s) => s.fault);
  const active = focus < 0 ? spans.length - 1 : focus;
  function perform(action: Action) {
    setActions([...actions, action]);
    select(spans.length);
  }
  function load(next: string) {
    setIndex(next);
    setActions([]);
    select(null);
  }
  return (
    <VizFrame title="Restore a missing activity">
      <div className="experiment trace-desk">
        <div className="query-tools">
          <Switches
            label="Customer report"
            options={incidents.map((v, i) => [String(i), v.request] as const)}
            value={index}
            onChange={load}
          />
          <small>Sample trace · {current.event}</small>
          <button type="button" className="icon-btn" onClick={() => load(index)}>
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
        <div className="trace-chart">
          <div>
            <b>Service</b>
            <span>
              0 ms<small>{duration} ms</small>
            </span>
            <b>Result</b>
          </div>
          {spans.map((s, i) => (
            <button
              key={index + '-' + i}
              type="button"
              onClick={() => select(i)}
              aria-pressed={active === i}
              className={(s.fault ? 'fault' : '') + (i >= spans.length - actions.length ? ' new' : '')}
            >
              <b>{s.component}</b>
              <span className="span-track">
                <i style={{ left: (s.start * 100) / duration + '%', width: (s.duration * 100) / duration + '%' }} />
              </span>
              <span>{s.summary}</span>
            </button>
          ))}
        </div>
        <div className="span-detail">
          <b>
            {spans[active].component} · {spans[active].duration} ms
          </b>{' '}
          {spans[active].detail}
        </div>
        <div className="trace-counts">
          {(
            [
              ['Pending', pending],
              ['Receipts', receipt],
              ['In browser', visible],
            ] as const
          ).map(([name, present]) => (
            <div key={name}>
              <span>{name}</span>
              <b key={Number(present)}>{Number(present)}</b>
            </div>
          ))}
        </div>
        <div className="trace-ops">
          <button
            type="button"
            className="btn small"
            disabled={complete || actions.at(-1) === 'dispatch'}
            onClick={() => perform('dispatch')}
          >
            <Box size={15} />
            Dispatch pending
          </button>
          <button
            type="button"
            className="btn small"
            disabled={complete || actions.at(-1) === 'refresh'}
            onClick={() => perform('refresh')}
          >
            <RefreshCw size={15} />
            Refresh inbox
          </button>
          {complete && (
            <button
              type="button"
              className="btn small primary"
              onClick={() => load(String((Number(index) + 1) % incidents.length))}
            >
              Next report
            </button>
          )}
        </div>
        <Finding tone={complete ? 'good' : 'hint'}>
          {complete ? 'One visible activity, one receipt and nothing pending. The system agrees again.' : finding}
        </Finding>
      </div>
    </VizFrame>
  );
}

type Sale = { tenant: Tenant; area: Area; scope: 'region' | 'both' };
export function AudienceLab() {
  const [event, setEvent] = useState<Sale>({ tenant: 'North', area: 'East', scope: 'region' });
  const [history, setHistory] = useState<Sale[]>([]);
  const prior = history.at(-1);
  const deliveries = history.map((s) => audience(s.tenant, s.area, s.scope));
  const now = deliveries.at(-1) ?? audience(event.tenant, event.area, event.scope);
  const leaks = now.filter((l) => l.leaked);
  const sent = event === prior;
  const change = (fields: Partial<Sale>) => setEvent({ ...event, ...fields });
  return (
    <VizFrame title="Who gets the next sale?">
      <div className="experiment audience-lab">
        <div className="query-tools">
          <Switches<Tenant>
            label="Sale tenant"
            options={[
              ['North', 'North'],
              ['South', 'South'],
            ]}
            value={event.tenant}
            onChange={(tenant) => change({ tenant })}
          />
          <Switches<Area>
            label="Sale region"
            options={[
              ['East', 'East'],
              ['West', 'West'],
            ]}
            value={event.area}
            onChange={(area) => change({ area })}
          />
          <Switches<Sale['scope']>
            label="Delivery filter"
            options={[
              ['region', 'Region only'],
              ['both', 'Tenant + region'],
            ]}
            value={event.scope}
            onChange={(scope) => change({ scope })}
          />
        </div>
        <code className="query-line">
          {event.scope === 'both' && 'sale.subdomain === context.subdomain && '}(!region || sale.region === region)
        </code>
        <div className="trace-ops">
          <button type="button" className="btn primary small" onClick={() => setHistory([...history, event])}>
            <Send size={14} />
            Publish · {event.tenant} / {event.area}
          </button>
          <button type="button" className="icon-btn" onClick={() => setHistory([])} disabled={!history.length}>
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
        <div className="sale-listeners">
          {now.map((person, i) => {
            const count = deliveries.filter((d) => d[i].delivered).length;
            const last = sent && person.delivered;
            const Icon = last ? (person.leaked ? CircleAlert : Check) : UserRound;
            return (
              <div className={last ? (person.leaked ? 'leaked' : 'received') : ''} key={person.name}>
                <div className="listener">
                  <Icon size={16} />
                  <strong>{person.name}</strong>
                  <b key={count} aria-label={count + ' received'}>
                    {count}
                  </b>
                </div>
                <div>
                  {person.tenant} / {person.area ?? 'All regions'}
                </div>
                <small>{sent ? person.why : 'Listening'}</small>
                <div className="sale-history" aria-hidden="true">
                  {deliveries.slice(-12).map((round, k) => (
                    <i
                      key={history.length - k}
                      className={round[i].leaked ? 'wrong' : round[i].delivered ? 'right' : ''}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <Finding tone={!sent ? 'hint' : leaks.length ? 'bad' : 'good'}>
          {!sent
            ? 'Predict which listeners should receive this event. Publish to check. The counters keep the previous deliveries.'
            : leaks.length
              ? leaks.map((l) => l.name).join(' and ') +
                ' received a sale from another tenant. Check the server context and publish again.'
              : event.scope === 'region'
                ? 'Only the intended listeners received this sale. Try North / East with the same filter.'
                : now
                    .filter((l) => l.delivered)
                    .map((l) => l.name)
                    .join(' and ') +
                  ' received the event. The tenant came from the session and the preferred region came from the listener.'}
        </Finding>
      </div>
    </VizFrame>
  );
}
