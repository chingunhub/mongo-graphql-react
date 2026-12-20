import { lazy, useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock3,
  Download,
  Layers,
  Map,
  Network,
  Plus,
  Waypoints,
} from 'lucide-react';
import type { CurriculumData, ModuleSummary } from '../api';
import { useCurriculum } from '../curriculum';
import { currentLanguage, t } from '../i18n';
import { onLinkClick } from '../router';
import { courseUrl, savedUrl } from '../profile';
import { bookmarkKey, suggested, type Bookmark } from '../study';
import { KindIcon, isDone, Ring } from './Sidebar';
import { stageProgress } from './moduleProgress';
import { ForgeMap } from './ForgeMap';
import { Feature } from './Feature';
import { ReviewWarmup } from './ReviewWarmup';
import { TicketTrip } from './TicketTrip';
import { CasePractice, RecallCase } from './CasePractice';
import { recall, say } from './Workbench';

const StackMap = lazy(() => import('../viz/StackMap').then((m) => ({ default: m.StackMap })));

function PathRow({
  mod,
  current,
  expanded,
  toggle,
}: {
  mod: ModuleSummary;
  current?: string;
  expanded: boolean;
  toggle: () => void;
}) {
  const items = mod.items,
    done = items.filter(isDone).length;
  return (
    <div className={'path-row' + (expanded ? ' expanded' : '')}>
      <button className="path-module" onClick={toggle} aria-expanded={expanded}>
        <span className="path-index">{String(mod.number).padStart(2, '0')}</span>
        <span className="path-copy">
          <strong>{mod.title}</strong>
          {expanded && <small>{mod.summary}</small>}
        </span>
        <span className="path-count">
          {done}/{items.length}
        </span>
        {done === items.length ? (
          <Check size={17} />
        ) : (
          <Ring value={done / items.length} color="var(--action)" size={16} />
        )}
        <ChevronDown className="path-chevron" size={16} />
      </button>
      {expanded && (
        <div className="path-items">
          {items.map((item) => (
            <a
              key={item.key}
              className={current === item.key ? 'recommended' : ''}
              href={courseUrl('/learn/' + item.key)}
              onClick={onLinkClick}
            >
              <KindIcon item={item} />
              <span>{item.title}</span>
              <small>
                {item.minutes
                  ? item.minutes + ' ' + say('min', 'мин')
                  : item.kind === 'bughunt'
                    ? say('Bug hunt', 'Алдаа хайх')
                    : item.kind === 'forge'
                      ? say('Project', 'Төсөл')
                      : say('Drill', 'Дасгал')}
              </small>
              <ArrowRight size={15} />
            </a>
          ))}
          <CasePractice number={mod.number} variant="path" />
        </div>
      )}
    </div>
  );
}

function CoursePath({ data }: { data: CurriculumData }) {
  const { current, module } = suggested(data);
  const progress = stageProgress(data.modules);
  const [number, change] = useState(module?.stage ?? 1);
  const [expanded, expand] = useState(module?.id);
  const stage = progress.find((p) => p.stage.number === number) ?? progress[0];
  const rows = data.modules.filter((m) => m.stage === number);
  const project = number === 3 ? 'relaydesk' : 'taskforge';
  return (
    <section className="course-path">
      <div className="path-top">
        <h2>{say('Your path', 'Суралцах зам')}</h2>
        <a href={courseUrl('/' + project)} onClick={onLinkClick}>
          {number === 3 ? 'Relaydesk' : 'Taskforge'} <ArrowUpRight size={15} />
        </a>
      </div>
      <div className="stage-select">
        {progress.map((p) => (
          <button
            key={p.stage.number}
            aria-pressed={p === stage}
            onClick={() => {
              change(p.stage.number);
              expand(data.modules.find((m) => m.items.includes(p.open!))?.id);
            }}
          >
            <span className="stage-id">0{p.stage.number}</span>
            <strong>{t(('stage.' + p.stage.number) as 'stage.1' | 'stage.2' | 'stage.3')}</strong>
            <small>
              {p.done} / {p.total}
            </small>
            <span className="stage-fill" style={{ width: (100 * p.done) / p.total + '%' }} />
          </button>
        ))}
      </div>
      <div className="path-context">
        <span>
          {
            [
              say(
                'Build a GraphQL API, starting with the documents it stores.',
                'Хадгалах баримтаас эхлээд GraphQL API бүтээнэ.',
              ),
              say(
                'Connect React to your API. Keep the cache and the screen in sync.',
                'React-аа API-тай холбож, кэш болон дэлгэцээ уялдуулна.',
              ),
              say(
                'Run a support desk across services. Pick a problem you want to investigate.',
                'Олон сервис бүхий систем дээр ажиллана. Судлах асуудлаа сонгоорой.',
              ),
            ][number - 1]
          }
        </span>
        <details>
          <summary>{say('Stage guide', 'Түвшний тухай')}</summary>
          <p>{t(('stage.' + number + '.intro') as 'stage.1.intro' | 'stage.2.intro' | 'stage.3.intro')}</p>
        </details>
      </div>
      <div className="path-list">
        {rows.map((mod) => (
          <PathRow
            key={mod.id}
            mod={mod}
            current={current?.key}
            expanded={expanded === mod.id}
            toggle={() => expand(mod.id === expanded ? undefined : mod.id)}
          />
        ))}
      </div>
    </section>
  );
}

export function Home({ startFresh }: { startFresh: () => void }) {
  const { data, refresh } = useCurriculum();
  const [map, changeMap] = useState<'stack' | 'project' | null>(null);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  if (!data) return null;
  const { current, recent, module, finished } = suggested(data);
  const fresh = !recent && !data.modules.some((m) => m.items.some(isDone));
  const bookmark =
    current && current.kind === 'lesson'
      ? recall<Bookmark | null>(bookmarkKey(current.key, currentLanguage()), null)
      : null;
  return (
    <div className="study-home">
      <div className="home-intro">
        <section className="welcome">
          <div className="kicker">
            <span className="hot-dot" />
            {fresh
              ? say('Taskforge · Stage 1', 'Taskforge · 1-р түвшин')
              : finished
                ? say('Course complete', 'Курс дууссан')
                : say('Module ', 'Модуль ') + (module?.number ?? '') + ' · ' + (module?.part ?? '')}
          </div>
          <h1 className={!fresh && (current?.title.length ?? 0) > 32 ? 'long' : ''}>
            {fresh
              ? say('Build an issue tracker.', 'Ажлын бүртгэлийн систем бүтээе.')
              : finished
                ? say('You built the whole stack.', 'Бүх давхаргаа бүтээлээ.')
                : current?.title}
          </h1>
          <p>
            {fresh
              ? say(
                  'Follow one ticket from React to MongoDB. Then write the code that makes the trip possible.',
                  'Нэг ажлыг React-аас MongoDB хүртэл дагаад дараа нь тэр замыг кодоор бүтээнэ.',
                )
              : finished
                ? t('home.stagesNote')
                : bookmark
                  ? bookmark.heading
                  : (current?.summary ?? module?.summary)}
          </p>
          {current && (
            <div className="resume-row">
              <a className="btn primary" onClick={onLinkClick} href={courseUrl('/learn/' + current.key)}>
                {fresh
                  ? say('Start learning', 'Эхлэх')
                  : finished
                    ? say('Revisit', 'Давтах')
                    : say('Continue', 'Үргэлжлүүлэх')}{' '}
                <ArrowRight size={18} />
              </a>
              <button type="button" className="icon-btn start-fresh" aria-haspopup="dialog" onClick={startFresh}>
                <Plus size={17} />{say('Start fresh','Шинээр эхлэх')}
              </button>
              {current.minutes && (
                <span>
                  <Clock3 size={15} />
                  {bookmark?.minutes ?? current.minutes} {say('min', 'мин')}
                  {bookmark && (
                    <span>
                      {' '}
                      · {say('Part', 'Хэсэг')} {bookmark.step + 1}/{bookmark.total}
                    </span>
                  )}
                </span>
              )}
            </div>
          )}
          {fresh && (
            <div className="resume-fine">
              {say('First up', 'Эхлээд')} · {current?.title}
            </div>
          )}
          {!fresh && recent && recent.key !== current?.key && !recent.locked && (
            <a className="resume-fine" href={courseUrl('/learn/' + recent.key)} onClick={onLinkClick}>
              {t('home.back', { title: recent.title })}
            </a>
          )}
        </section>
        <TicketTrip />
      </div>
      <ReviewWarmup />
      <RecallCase modules={data.modules} />
      <CoursePath key={current?.key} data={data} />
      <section className="home-tools">
        <h2>{say('Explore the projects', 'Төслүүдтэй танилцах')}</h2>
        <div className="tool-links">
          <button onClick={() => changeMap(map === 'stack' ? null : 'stack')} aria-expanded={map === 'stack'}>
            <Waypoints size={19} />
            {t('home.stack')}
            <ChevronDown size={15} />
          </button>
          <button onClick={() => changeMap(map === 'project' ? null : 'project')} aria-expanded={map === 'project'}>
            <Layers size={19} />
            {t('home.build')}
            <ChevronDown size={15} />
          </button>
          <a href={courseUrl('/relaydesk')} onClick={onLinkClick}>
            <Network size={18} />
            Relaydesk <ArrowUpRight size={15} />
          </a>
        </div>
        {map === 'stack' && (
          <div className="map-reader">
            <p>{t('home.stackNote')}</p>
            <Feature name={say('the stack map', 'бүтцийн зураг')}>
              <StackMap />
            </Feature>
          </div>
        )}
        {map === 'project' && (
          <div className="map-reader">
            <p>{t('home.buildNote')}</p>
            <ForgeMap />
            <a href={courseUrl('/taskforge')} onClick={onLinkClick}>
              <Map size={15} /> {t('home.openProject')}
            </a>
          </div>
        )}
      </section>
      <div className="progress-export">
        <a className="btn" href={savedUrl('/api/progress/export')} download>
          <Download size={16} />
          {t('progress.export')}
        </a>
        <p className="section-sub">{t('progress.exportNote')}</p>
      </div>
    </div>
  );
}
