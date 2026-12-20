import { useState } from 'react';
import { ArrowRight, Check, CircleDashed, Database, RotateCcw, Ticket, Undo2, X } from 'lucide-react';
import { VizFrame } from './Stepper';
import { authors, batchCases, checkBatch, sellSeat, type AgentId } from './experimentModels';
import { Switches, Finding } from './ExperimentParts';
import { say } from '../components/Workbench';

export function BatchBench() {
  const [caseId, pick] = useState('0');
  const [assigned, set] = useState<string[]>([]);
  const [slot, choose] = useState(0);
  const [submitted, check] = useState(false);
  const scene = batchCases[Number(caseId)];
  const { rows, keys } = scene;
  const result = checkBatch(scene, assigned);
  const { status, problem, slots } = result;
  const done = submitted && status === 'correct';
  const reset = (next = caseId) => {
    pick(next);
    set([]);
    choose(0);
    check(false);
  };
  const assign = (source: string) => {
    const values = keys.map((_, i) => (i === slot ? source : assigned[i] || ''));
    // A retry may already have every slot filled. Keep moving through the
    // requested keys then too, so a fresh batch can be assembled in one pass.
    const next = values.findIndex((v, i) => !v && i > slot);
    const empty = values.findIndex((v) => !v);
    set(values);
    check(false);
    choose(next !== -1 ? next : empty !== -1 ? empty : (slot + 1) % keys.length);
  };
  const sources = rows.concat('null');
  const height = Math.max(sources.length, keys.length) * 56;
  return (
    <VizFrame title={say('Repair the batch', 'Batch-ийн дарааллыг засах')}>
      <div className="experiment batch-bench">
        <Switches
          label="Batch example"
          options={[
            ['0', say('Shuffled', 'Холилдсон')],
            ['1', say('Deleted user', 'Устсан хэрэглэгч')],
            ['2', say('Repeated key', 'Давхардсан key')],
          ]}
          value={caseId}
          onChange={reset}
        />
        <p className="xp-task">
          {caseId === '2' && (
            <b>
              {say('Cache is off, so the same key can appear twice. ', 'Cache унтарсан тул нэг key хоёр орж болно. ')}
            </b>
          )}
          {say(
            'Pick a row for each numbered slot. Use null where the author is missing.',
            'Дугаартай байр бүрт тохирох мөрийг сонго. Зохиогч олдохгүй бол null сонгоорой.',
          )}
        </p>
        <div className="wire-desk">
          <small>
            <Database size={14} /> {say('Rows from MongoDB', 'MongoDB-ийн мөрүүд')}
          </small>
          <span />
          <small>{say('Keys in request order', 'Хүсэлтийн key-үүд')}</small>
          <div className="desk-source">
            {sources.map((id) => (
              <button
                key={id}
                type="button"
                data-row={id}
                onClick={() => assign(id)}
                aria-label={authors[id] + ' → ' + say('slot ', 'байр ') + (slot + 1)}
              >
                {id === 'null' ? <CircleDashed size={15} /> : <code>{id}</code>}
                <b>{authors[id]}</b>
              </button>
            ))}
          </div>
          <svg
            className="desk-links"
            viewBox={'0 0 100 ' + height}
            preserveAspectRatio="none"
            aria-hidden="true"
            style={{ height }}
          >
            {slots.map(({ got, hit }, i) => {
              const r = sources.indexOf(got);
              if (r === -1) return null;
              const a = 28 + 56 * r,
                b = 28 + 56 * i;
              const d = 'M 0 ' + a + ' C 55 ' + a + ' 45 ' + b + ' 100 ' + b;
              return (
                <g key={i + got} className={submitted ? (hit ? 'pass' : 'fail') : slot === i ? 'chosen' : ''}>
                  <path d={d} className="outline-wire" />
                  <path d={d} className="wire" />
                  <circle cx="2" cy={a} r="3.7" />
                  <circle cx="98" cy={b} r="3.7" />
                </g>
              );
            })}
          </svg>
          <div className="desk-slots">
            {slots.map(({ got, hit, key }, i) => (
              <button
                key={i}
                type="button"
                onClick={() => choose(i)}
                aria-pressed={slot === i}
                className={submitted ? (hit ? 'pass' : 'fail') : ''}
              >
                <span>{i + 1}</span>
                <code>{key}</code>
                <ArrowRight size={13} />
                <b>{authors[got] ?? '…'}</b>
                {submitted && (hit ? <Check size={14} /> : <X size={14} />)}
              </button>
            ))}
          </div>
        </div>
        <div className="xp-tools">
          <button
            className="btn small"
            type="button"
            onClick={() => {
              set([...rows]);
              check(true);
              choose(0);
            }}
          >
            {say('Use raw rows', 'Шууд буцаах')}
          </button>
          <button className="icon-btn" title={say('Start over', 'Дахин эхлэх')} onClick={() => reset()}>
            <RotateCcw />
          </button>
          <button
            className="btn primary small"
            type="button"
            onClick={() => {
              if (done) reset(String((Number(caseId) + 1) % 3));
              else {
                check(true);
                if (problem >= 0) choose(problem);
              }
            }}
          >
            {done ? say('Next case', 'Дараах жишээ') : say('Check my batch', 'Шалгах')}
            <ArrowRight />
          </button>
        </div>
        <Finding tone={!submitted ? 'hint' : done ? 'good' : 'bad'}>
          {!submitted ? (
            say(
              'Try returning the rows exactly as they came back. Will DataLoader notice?',
              'Эхлээд мөрүүдийг ирсэн чигээр нь буцаагаад үз. DataLoader мэдэх болов уу?',
            )
          ) : status === 'length' ? (
            <>
              {keys.length} {say('keys,', 'key,')} {assigned.filter(Boolean).length}{' '}
              {say(
                'values. The batch rejects before any result is assigned. Give every key a slot.',
                'утга. DataLoader бүх batch-ийг буцаана. Key бүрт утга оноох хэрэгтэй.',
              )}
            </>
          ) : status === 'order' ? (
            <>
              {say('Length accepted. Slot ', 'Урт таарсан ч ')}
              {problem + 1}
              {say(' asked for ', '-р байр ')}
              <b>{keys[problem]}</b>
              {say(' and received ', '-г хүсээд ')}
              <b>{authors[assigned[problem]]}</b>.{' '}
              {say('The loader cannot detect the wrong identity.', 'Зохиогч зөрснийг loader өөрөө мэдэхгүй.')}
            </>
          ) : (
            say(
              'Every key kept its own place. Reordering the database rows can no longer change a byline.',
              'Бүх key зөв байрандаа байна. Мөрийн дараалал өөрчлөгдсөн ч зохиогч солигдохгүй.',
            )
          )}
        </Finding>
      </div>
    </VizFrame>
  );
}

const who = ['A', 'B'] as const;
export function SeatRace() {
  const [guard, change] = useState<'read' | 'write'>('read');
  const [turns, place] = useState<AgentId[]>([]);
  const state = sellSeat(turns, guard === 'write');
  const other = sellSeat(turns, guard !== 'write');
  const over = state.receipts.length > 1;
  const both = who.every((id) => state.visitors[id] === 'ready');
  const message = { idle: 'Waiting', ready: 'Saw available', confirmed: 'Confirmed', denied: 'Sold out' };
  return (
    <VizFrame title="You control the timing">
      <div className="experiment sale">
        <Switches
          label="Condition timing"
          options={[
            ['read', 'Check on read'],
            ['write', 'Check again on write'],
          ]}
          value={guard}
          onChange={change}
        />
        <p className="xp-task">
          One seat left. Let both customers read before either one writes. Then switch the check to replay your exact
          timing.
        </p>
        <div className="box-office">
          {who.map((id) => {
            const value = state.visitors[id];
            return (
              <div key={id} className={'cashier cashier-' + id + ' ' + value}>
                <span className="xp-kicker">Request {id}</span>
                <strong>{message[value]}</strong>
                <button
                  type="button"
                  disabled={!state.canAct(id)}
                  className="btn"
                  onClick={() => place([...turns, id])}
                >
                  {state.canAct(id) ? (
                    (value === 'idle' ? 'Read ' : 'Write ') + id
                  ) : value === 'confirmed' ? (
                    <>
                      <Ticket /> A12
                    </>
                  ) : (
                    'No ticket'
                  )}
                </button>
              </div>
            );
          })}
          <div className={'auditorium ' + (over ? 'over' : state.owner ? 'sold' : '')}>
            <span>ROW A</span>
            <svg
              viewBox="0 0 122 49"
              role="img"
              aria-label={'Seat A12 ' + (state.owner ? 'sold to ' + state.owner : 'available')}
            >
              {[0, 1, 2].map((n) => (
                <g
                  key={n}
                  className={n === 1 ? 'seat primary-seat' : 'seat'}
                  transform={'translate(' + (n * 41 + 2) + ',4)'}
                >
                  <path d="M3 27v9h30v-9M8 36v4m20-4v4" stroke="currentColor" strokeWidth="3" fill="none" />
                  <rect x="3" y="0" width="30" height="27" rx="7" fill="currentColor" />
                  <rect
                    x="0"
                    y="22"
                    width="36"
                    height="10"
                    rx="4"
                    fill="currentColor"
                    stroke="var(--bg-elev)"
                    strokeWidth="1.4"
                  />
                  <text x="18" y="15" fontSize="11" fontWeight="800" textAnchor="middle" fill="var(--bg-elev)">
                    {11 + n}
                  </text>
                </g>
              ))}
            </svg>
            <b>{state.owner ? 'Held by ' + state.owner : 'Available'}</b>
          </div>
        </div>
        <div className="race-timeline" aria-label="Schedule">
          {[0, 1, 2, 3].map((i) => {
            const turn = state.log[i];
            return (
              <div key={i} className={turn ? 'turn-' + turn.id : ''}>
                <span>0{i + 1}</span>
                {turn ? (
                  <>
                    <b>
                      {turn.id} · {turn.action}
                    </b>
                    <small>{message[turn.result]}</small>
                  </>
                ) : (
                  <small>…</small>
                )}
              </div>
            );
          })}
        </div>
        <div className="xp-tools">
          <button type="button" className="btn small" onClick={() => place(['A', 'B', 'A', 'B'])}>
            Run both together
          </button>
          <button
            type="button"
            disabled={!turns.length}
            className="icon-btn"
            title="Undo last turn"
            onClick={() => place(turns.slice(0, -1))}
          >
            <Undo2 />
          </button>
          <button type="button" className="icon-btn" title="Reset race" onClick={() => place([])}>
            <RotateCcw />
          </button>
        </div>
        <Finding tone={over ? 'bad' : state.done ? 'good' : 'hint'}>
          {over ? (
            <>
              <b>Two confirmations for A12.</b> Both readers saw an empty seat. The second write replaced the first
              reservation.
            </>
          ) : state.done ? (
            <>
              <b>One confirmation.</b>{' '}
              {other.receipts.length !== state.receipts.length
                ? 'The second write matched zero available seats. Switch back to see both customers get tickets.'
                : 'The second reader saw a sale. Try overlapping the reads to find out whether that guarantee lasts.'}
            </>
          ) : both ? (
            <>
              <b>Both customers saw “available”.</b> Who gets a ticket if B writes first?
            </>
          ) : (
            <>
              <b>{guard === 'read' ? 'updateOne({ _id })' : 'updateOne({ _id, status: "available" })'}</b> ·{' '}
              {state.receipts.length} confirmed
            </>
          )}
        </Finding>
      </div>
    </VizFrame>
  );
}
