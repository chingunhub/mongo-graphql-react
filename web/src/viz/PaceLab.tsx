import { useState } from 'react';
import { Check, CalendarDays } from 'lucide-react';
import { useCurriculum } from '../curriculum';
import { say, usePreference } from '../components/Workbench';
import { isDone } from '../components/moduleProgress';
import { t } from '../i18n';
import { VizFrame } from './Stepper';
import { Switches } from './ExperimentParts';

// A plan is an estimate. It never changes the lesson locks or sets a deadline.
export function PaceLab() {
  const { data } = useCurriculum();
  const [stage, choose] = useState<'1' | '2' | '3'>('1');
  const [pace, change] = usePreference('pace', { days: 3, count: 2 });
  const { days, count } = pace ?? {};
  const sessions = Number.isInteger(days) && days >= 1 && days <= 7 ? days : 3;
  const perSession = Number.isInteger(count) && count >= 1 && count <= 9 ? count : 2;
  const items = (data?.modules ?? []).filter((m) => String(m.stage) === stage).flatMap((m) => m.items);
  const left = items.filter((item) => !isDone(item));
  const capacity = sessions * perSession;
  const weeks = Math.ceil(left.length / capacity);
  const key = ('stage.' + stage) as 'stage.1' | 'stage.2' | 'stage.3';
  return (
    <VizFrame title={say('Plan a week of practice', 'Долоо хоногийн төлөвлөгөө')}>
      <div className="experiment pace-lab">
        <Switches
          value={stage}
          options={[
            ['1', t('stage.1')],
            ['2', t('stage.2')],
            ['3', t('stage.3')],
          ]}
          onChange={choose}
          label={say('Stage', 'Шат')}
        />
        <div className="pace-sliders">
          <label>
            {say('Sessions a week', 'Долоо хоногт хичээллэх удаа')} <b>{sessions}</b>
            <input
              type="range"
              min={1}
              max={7}
              value={sessions}
              onChange={(e) => change({ days: +e.target.value, count: perSession })}
            />
          </label>
          <label>
            {say('Items per session', 'Нэг удаад үзэх зүйл')} <b>{perSession}</b>
            <input
              type="range"
              min={1}
              max={9}
              value={perSession}
              onChange={(e) => change({ days: sessions, count: +e.target.value })}
            />
          </label>
        </div>
        <div className="pace-week">
          <div>
            <CalendarDays size={17} />
            <b>{t(key)}</b>
            <span>
              {items.length - left.length} / {items.length} {say('done', 'дууссан')}
            </span>
          </div>
          <div className="pace-units" aria-hidden="true">
            {items.filter(isDone).map((i) => (
              <span key={i.key} className="complete" title={i.title}>
                <Check size={11} />
              </span>
            ))}
            {left.map((i, n) => (
              <span key={i.key} className={n < perSession ? 'now' : n < capacity ? 'soon' : ''} title={i.title} />
            ))}
          </div>
          <div className="pace-legend">
            <span>{say('Next sitting', 'Дараагийн удаа')}</span>
            <span>{say('Rest of week', 'Үлдсэн өдрүүд')}</span>
            <span>{say('Later', 'Дараа')}</span>
          </div>
        </div>
        <div className="pace-result" aria-live="polite">
          <strong>
            {!weeks
              ? say('Stage complete', 'Шатыг дуусгасан')
              : say('About ', 'Ойролцоогоор ') + weeks + say(weeks === 1 ? ' week' : ' weeks', ' долоо хоног')}
          </strong>
          {weeks > 0 && (
            <span>
              {left.length} {say('items left at', 'зүйл үлдлээ. Долоо хоногт')} {capacity} {say('per week', 'зүйл')}
            </span>
          )}
        </div>
        {!!weeks && (
          <div className="xp-task">
            {say(
              'One item can be a whole project step. For a short sitting, stop after one section. Your place is saved.',
              'Төслийн бүтэн алхам ч нэг зүйлд тооцогдоно. Зав багатай бол хичээлийн нэг хэсгийг үзээд зогсоорой. Үзсэн хэсгийг хадгална.',
            )}
          </div>
        )}
      </div>
    </VizFrame>
  );
}
