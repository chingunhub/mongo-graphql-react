import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Route,
  Search,
  X,
} from 'lucide-react';
import type { JourneyFrame, ProjectLayer, ProjectPiece } from '../../../shared/relaydesk';
import { useCurriculum } from '../curriculum';
import { onLinkClick } from '../router';
import { courseUrl } from '../profile';
import { CodeBlock } from './CodeBlock';
import { ProjectMachine } from './ProjectMachine';
import { say, usePreference } from './Workbench';

const stopLabels: Record<string, string> = {
  context: 'Context',
  app: 'Login form',
  permissions: 'Permission',
  pagination: 'Page query',
  repository: 'Repository',
  identity: 'Identity',
  session: 'Session',
  inbox: 'Inbox',
  operations: 'Operations',
  intake: 'Ticket',
  receipt: 'Receipt',
  transport: 'Queue',
  dispatch: 'Dispatch',
  apollo: 'Apollo',
  card: 'Issue card',
  status: 'Status',
  resolvers: 'Resolver',
  loaders: 'DataLoader',
};

export function ProjectMap({
  name,
  workspace,
  layers,
  journeys,
  framesFor,
  firstPiece,
  openFile,
}: {
  name: string;
  workspace: string;
  layers: ProjectLayer[];
  journeys: { id: string; label: string }[];
  framesFor: (id: string) => JourneyFrame[];
  firstPiece: string;
  openFile: (path: string) => void;
}) {
  const { data } = useCurriculum();
  const items = (data?.modules ?? []).flatMap((m) => m.items);
  const next = items.find((i) => i.workspace === workspace && i.status !== 'passed')?.key;
  const pieces = layers.flatMap((l) => l.pieces);
  const [saved, rememberStop] = usePreference('route-' + workspace, { id: journeys[0].id, step: 0 });
  const journey = journeys.find((j) => j.id === saved?.id) ?? journeys[0];
  const frames = framesFor(journey.id);
  const index = Number.isInteger(saved?.step) && frames[saved.step] ? saved.step : 0;
  const frame = frames[index];
  const current = pieces.find((p) => p.id === frame.at)!;
  const done = index === frames.length - 1;
  const [playing, setPlaying] = useState(false);
  const rail = useRef<HTMLOListElement>(null);
  const [selected, setSelected] = usePreference('part-' + workspace, firstPiece);
  const [filter, setFilter] = useState('');
  const term = filter.trim().toLowerCase();
  const byName = (p: ProjectPiece) => [p.file, p.label].some((t) => t.toLowerCase().includes(term));
  const matches = (p: ProjectPiece) => byName(p) || p.why.toLowerCase().includes(term);
  const found = pieces.filter(matches);
  const piece = found.find((p) => p.id === selected) ?? found.find(byName) ?? found[0];
  const layer = layers.find((l) => l.pieces.includes(piece));
  const advance = (step: number) => {
    setPlaying(false);
    rememberStop({ id: journey.id, step });
  };
  useEffect(() => {
    if (!playing) return;
    if (done) {
      setPlaying(false);
      return;
    }
    // Longer descriptions and queries get enough time to be read.
    const duration = 3200 + frame.detail.length * 25 + frame.payload.length * 14;
    const timer = window.setTimeout(() => rememberStop({ id: journey.id, step: index + 1 }), duration);
    const pause = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener('visibilitychange', pause);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [playing, done, index, frame.detail, frame.payload, journey.id, rememberStop]);
  useLayoutEffect(() => {
    const strip = rail.current;
    if (!strip) return;
    const center = () => {
      const target = strip.children[index] as HTMLElement;
      if (target) strip.scrollLeft = target.offsetLeft + (target.offsetWidth - strip.clientWidth) / 2;
    };
    center();
    const resize = new ResizeObserver(center);
    resize.observe(strip);
    return () => resize.disconnect();
  }, [index, journey.id]);
  function role(p: ProjectPiece) {
    if (p.role !== 'build') return p.role === 'provided' ? say('Supplied', 'Бэлэн') : say('Tooling', 'Хэрэгсэл');
    if (items.find((i) => i.key === p.step)?.status === 'passed') return say('Built', 'Хийсэн');
    return p.step === next ? say('Next build', 'Дараагийн алхам') : say('You build', 'Та хийнэ');
  }
  const links = (part: ProjectPiece) => {
    const target = part.step ?? part.lesson,
      item = items.find((i) => i.key === target);
    return (
      <div className="part-links">
        <button onClick={() => openFile(part.file)} title={say('Open responsible file', 'Хариуцсан файлыг нээх')}>
          <FileCode2 size={15} />
          <code>{part.file}</code>
        </button>
        {target && (
          <a href={courseUrl('/learn/' + target)} onClick={onLinkClick} title={item?.title}>
            {part.step
              ? item?.status === 'passed'
                ? say('Review step', 'Алхмыг давтах')
                : say('Open step', 'Алхмыг нээх')
              : say('Read lesson', 'Хичээл унших')}{' '}
            <ArrowUpRight size={14} />
          </a>
        )}
      </div>
    );
  };
  return (
    <>
      <section className="journey-model" aria-label={name + ' request walkthrough'}>
        <div className="journey-head">
          <h2>
            <Route size={19} />
            {say('Follow a request', 'Хүсэлтийг дагах')}
          </h2>
          <select
            aria-label="Journey"
            value={journey.id}
            onChange={(e) => {
              setPlaying(false);
              rememberStop({ id: e.target.value, step: 0 });
            }}
          >
            {journeys.map((j) => (
              <option key={j.id} value={j.id}>
                {j.label}
              </option>
            ))}
          </select>
        </div>
        <ol className="system-stops" ref={rail} key={journey.id}>
          {frames.map((f, i) => {
            const p = pieces.find((x) => x.id === f.at)!;
            const label =
              f.at === 'subgraphs'
                ? frames[i - 1]?.at === 'subgraphs'
                  ? 'Contacts'
                  : 'Tickets'
                : (stopLabels[p.id] ?? p.label);
            return (
              <li className={i === index ? 'present' : i < index ? 'past' : ''} key={i}>
                <button
                  aria-label={'Step ' + (i + 1) + ': ' + f.title}
                  title={f.title}
                  aria-current={i === index ? 'step' : undefined}
                  onClick={() => advance(i)}
                >
                  <ProjectMachine id={f.at} />
                  <span>
                    {i < index ? <Check size={12} strokeWidth={3} /> : i + 1} {label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="route-controls">
          <button
            className="icon-btn"
            title={say('Reset trace', 'Эхнээс дахих')}
            disabled={!playing && !index}
            onClick={() => advance(0)}
          >
            <RotateCcw size={15} />
          </button>
          <button
            className="icon-btn"
            aria-label={say('Previous step', 'Өмнөх алхам')}
            disabled={!index}
            onClick={() => advance(index - 1)}
          >
            <ChevronLeft size={19} />
          </button>
          <span>
            {index + 1} / {frames.length}
          </span>
          <button
            className="icon-btn"
            aria-label={say('Next step', 'Дараах алхам')}
            disabled={done}
            onClick={() => advance(index + 1)}
          >
            <ChevronRight size={19} />
          </button>
          <button
            className="btn small primary"
            onClick={() => {
              if (done) rememberStop({ id: journey.id, step: 0 });
              setPlaying(!playing);
            }}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? say('Pause', 'Түр зогсох') : done ? say('Replay', 'Дахих') : say('Play', 'Үзэх')}
          </button>
          <small>{say('Example · use Run for live data', 'Жишээ · Бодит өгөгдлийг Ажиллуулах хэсгээс үзнэ')}</small>
        </div>
        <div className="journey-details" aria-live={playing ? 'off' : 'polite'}>
          <div>
            <h3>{frame.title}</h3>
            <p>{frame.detail}</p>
            {frame.intent && (
              <div className="delivery-status">
                <span>
                  Intent <b>{frame.intent}</b>
                </span>
                <span>
                  Activity receipts <b>{frame.activities}</b>
                </span>
              </div>
            )}
          </div>
          <CodeBlock
            code={frame.payload}
            lang={/^(query|mutation) /.test(frame.payload) ? 'graphql' : 'text'}
            showLang={false}
          />
        </div>
        {links(current)}
      </section>
      <section className="parts-shelf" aria-label={name + ' architecture'}>
        <div className="parts-head">
          <h2>
            <Layers size={18} />
            {say('Explore the parts', 'Бүрэлдэхүүнүүд')}
            <small>{found.length}</small>
          </h2>
          <label>
            <Search size={15} />
            <input
              type="text"
              value={filter}
              placeholder={say('Find a file or concept', 'Файл эсвэл ойлголт хайх')}
              onChange={(e) => setFilter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setFilter('');
              }}
            />
            {filter && (
              <button aria-label="Clear search" onClick={() => setFilter('')}>
                <X size={14} />
              </button>
            )}
          </label>
        </div>
        {found.length ? (
          <>
            <div className="part-layers">
              {layers.map((l) => {
                const first = l.pieces.find(matches);
                return (
                  <button
                    key={l.name}
                    disabled={!first}
                    aria-pressed={layer === l}
                    onClick={() => first && setSelected(first.id)}
                  >
                    {l.name}
                  </button>
                );
              })}
            </div>
            <div className="part-catalog">
              <div>
                {layer?.pieces.filter(matches).map((p) => (
                  <button key={p.id} aria-pressed={piece === p} onClick={() => setSelected(p.id)}>
                    {p.label}
                    <ChevronRight size={15} />
                  </button>
                ))}
              </div>
              <div className="part-about" aria-live="polite">
                <small>{role(piece)}</small>
                <h3>{piece.label}</h3>
                <p>{piece.why}</p>
                {links(piece)}
              </div>
            </div>
          </>
        ) : (
          <p>
            {say(
              'No matching parts. Try a filename or a shorter term.',
              'Тохирох зүйл алга. Файлын нэр эсвэл богино үг оруулаарай.',
            )}
          </p>
        )}
      </section>
    </>
  );
}
