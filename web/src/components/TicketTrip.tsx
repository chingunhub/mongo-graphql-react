import { useEffect, useId, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { say } from './Workbench';

function Platform({ x, y, active }: { x: number; y: number; active: boolean }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'} strokeLinejoin="round">
      <path d="M-78 13 0-24 78 13 0 52Z" fill="#061c21" opacity=".55" transform="translate(0 5)" />
      <path d="M-78 0 0-39 78 0V13L0 52-78 13Z" fill="#0f3037" stroke="#69938c" />
      <path d="M0 39 78 0V13L0 52Z" fill="#0d252d" stroke="#507579" />
      <path
        d="M-78 0 0-39 78 0 0 39Z"
        fill={active ? '#286260' : '#234852'}
        stroke={active ? '#9bffd7' : '#78a9a8'}
        strokeWidth="1.4"
      />
      <path
        d="M-64 0 0-32 64 0 0 32Z"
        fill="none"
        stroke={active ? '#aaffdf' : '#82b1ac'}
        opacity=".5"
        strokeDasharray="3 5"
      />
      <path d="M8 42 29 32" stroke={active ? '#89ffd3' : '#487979'} strokeWidth="3" strokeLinecap="round" />
      <path d="M-69 10 -63 13m5 2.5 6 3" stroke={active ? '#ffc472' : '#759997'} strokeWidth="2.5" />
    </g>
  );
}

const pathOut =
  'M133 167 L194 136 Q204 131 214 136 L256 157 Q266 162 276 157 L334 128 Q344 123 354 128 L403 153 Q413 158 423 153 L483 123';
const pathBack =
  'M508 158 L431 197 Q420 203 410 198 L360 173 Q350 168 340 173 L280 203 Q270 208 260 203 L204 175 Q194 170 184 175 L144 195';
/** A deliberately small simulation of the project's updateIssue mutation. */
export function TicketTrip() {
  const [index, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const uid = useId().replaceAll(':', '');
  const paint = (s: string) => 'url(#' + uid + s + ')';
  const descriptions = [
    say(
      'You click Done on TF-12. Which part of the app saves it?',
      'TF-12-г Дууссан болгоход аппын аль хэсэг хадгалах вэ?',
    ),
    say(
      'React hands the issue ID and the new status to Apollo Client.',
      'React нь ажлын ID болон шинэ төлөвийг Apollo Client-д өгнө.',
    ),
    say(
      'The updateIssue resolver checks permission and asks Mongoose to write.',
      'updateIssue resolver эрхийг шалгаад Mongoose-оор бичүүлнэ.',
    ),
    say(
      'MongoDB stores DONE. The screen is still waiting for confirmation.',
      'MongoDB-д DONE хадгалагдлаа. Дэлгэц баталгаажуулалт хүлээж байна.',
    ),
    say(
      'GraphQL returns the updated ID and status the client asked for.',
      'GraphQL хүссэн ID болон шинэ төлөвийг буцаана.',
    ),
    say(
      'Apollo updates the cached issue. React shows Done.',
      'Apollo кэш дэх ажлыг шинэчилж React Дууссан гэж харуулна.',
    ),
  ];
  const last = descriptions.length - 1;
  useEffect(() => {
    if (!running) return;
    if (index >= last) {
      setRunning(false);
      return;
    }
    const timer = setTimeout(() => setStep((i) => i + 1), 2800);
    return () => clearTimeout(timer);
  }, [index, running, last]);
  const seek = (n: number) => {
    setRunning(false);
    setStep(n);
  };
  const done = index === last;
  const play = () => {
    if (running) {
      setRunning(false);
      return;
    }
    if (done || index === 0) setStep(1);
    setRunning(true);
  };
  const zone = index === 3 ? 2 : [2, 4].includes(index) ? 1 : 0;
  return (
    <section className="ticket-trip" aria-label={say('Follow a ticket', 'Нэг ажлын замнал')}>
      <div className="trip-top">
        <span>{say('Inside Taskforge', 'Taskforge дотор')}</span>
        <button type="button" className="trip-action" onClick={play}>
          {running ? <Pause size={14} /> : done ? <RotateCcw size={14} /> : <Play size={14} />}
          {running
            ? say('Pause', 'Түр зогсох')
            : done
              ? say('Replay', 'Дахин үзэх')
              : index === 0
                ? say('Resolve TF-12', 'TF-12-г дуусгах')
                : say('Play', 'Үргэлжлүүлэх')}
        </button>
      </div>
      <svg viewBox="0 0 620 270" className="trip-system" aria-hidden="true">
        <defs>
          <pattern id={uid + 'grid'} width="52" height="26" patternUnits="userSpaceOnUse">
            <path d="M0 0 52 26M0 26 52 0" fill="none" stroke="#8ed9cb" strokeWidth=".6" opacity=".16" />
            <circle cx="26" cy="13" r="1.4" fill="#83cac1" opacity=".33" />
          </pattern>
          <linearGradient id={uid + 'barrel'}>
            <stop stopColor="#307672" />
            <stop offset=".36" stopColor="#51b6a1" />
            <stop offset=".53" stopColor="#459d93" />
            <stop offset="1" stopColor="#1b575e" />
          </linearGradient>
          <linearGradient id={uid + 'screen'} x2=".7" y2="1">
            <stop stopColor="#feffea" />
            <stop offset="1" stopColor="#e6eee2" />
          </linearGradient>
          <linearGradient id={uid + 'prism'} x1=".35" y1="0" x2=".64" y2="1">
            <stop stopColor="#ffcb84" />
            <stop offset="1" stopColor="#f17639" />
          </linearGradient>
          <radialGradient id={uid + 'light'}>
            <stop stopColor="#63eac0" stopOpacity=".28" />
            <stop offset="1" stopColor="#63eac0" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect y="19" width="620" height="232" fill={paint('grid')} />
        <ellipse cx={[117, 310, 506][zone]} cy="124" rx="147" ry="139" fill={paint('light')} className="trip-halo" />
        <g fill="none" strokeWidth="2" strokeLinecap="round">
          <path
            d="M0 184 119 124 238 64 295 92 468 6M373 263 519 190 640 249M484 36 620 104M7 79 64 107 115 82 168 109"
            stroke="#487674"
            strokeDasharray="4 6"
          />
          <path d={pathOut} stroke="#78c8b9" strokeWidth="3" />
          <path d={pathBack} stroke="#508687" strokeWidth="3" />
          <path
            d={pathOut}
            pathLength={100}
            stroke="#ffa35b"
            strokeWidth="4"
            strokeDasharray="100"
            strokeDashoffset={index === 0 ? 100 : index === 1 ? 88 : index === 2 ? 48 : 0}
            className="trip-route"
          />
          <path
            d={pathBack}
            pathLength={100}
            stroke="#95ecc1"
            strokeWidth="4"
            strokeDasharray="100"
            strokeDashoffset={index < 4 ? 100 : index === 4 ? 50 : 0}
            className="trip-route"
          />
        </g>
        <Platform x={115} y={156} active={zone === 0} />
        <Platform x={310} y={146} active={zone === 1} />
        <Platform x={506} y={140} active={zone === 2} />
        <g transform="translate(44 44)" strokeLinejoin="round" strokeLinecap="round">
          <path d="M55 81V102L30 115 70 135 111 115 82 101V81" fill="#6ca69f" stroke="#b0d8c6" strokeWidth="2" />
          <path d="M30 115V120L70 141 111 120V115L70 135Z" fill="#183337" stroke="#629794" />
          <path d="M67 100 80 95 81 112 67 119Z" fill="#2a565c" />
          <g transform="matrix(1 .29 0 1 9 -23)">
            <rect x="8" y="-5" width="131" height="95" rx="9" fill="#51837c" stroke="#b3d9c5" strokeWidth="1.5" />
            <rect width="132" height="94" rx="8" fill="#1d353b" stroke="#a6d7cc" strokeWidth="2" />
            <rect x="6" y="7" width="120" height="74" rx="4" fill={paint('screen')} />
            <path d="M6 11Q6 7 10 7H122Q126 7 126 11V20H6Z" fill="#c4d8cb" />
            {[13, 20, 27].map((x, i) => (
              <circle key={x} cx={x} cy="13" r="2" fill={['#e87845', '#dcaa48', '#459e86'][i]} />
            ))}
            <g fill="#193e40">
              <text x="15" y="40" fontWeight="800" fontSize="15">
                TF-12
              </text>
              <path d="M15 48H90M15 54H64" stroke="#9cb3a8" strokeWidth="3" />
              <rect x="15" y="62" width="56" height="14" rx="4" fill={done ? '#9de8c9' : '#ffbd7c'} />
              <text fontSize="10.5" fontWeight="800" x="21" y="72.5">
                {done ? 'DONE' : index ? 'SAVING' : 'OPEN'}
              </text>
            </g>
            {done ? (
              <path d="m94 58 7 7 14-17" stroke="#158368" strokeWidth="5" fill="none" />
            ) : (
              <path
                d="m94 50 6 24 5-7 11 6 3-5-11-6 8-5Z"
                fill="#ff8346"
                stroke="#193937"
                strokeWidth="1.8"
                className="trip-cursor"
              />
            )}
            <circle cx="66" cy="87" r="2" fill="#98f4c9" />
          </g>
        </g>
        <g transform="translate(310 84)">
          <ellipse cy="61" rx="36" ry="12" fill="#0c282c" opacity=".75" />
          <ellipse cy="60" rx="25" ry="7" stroke="#ffb161" strokeWidth="2" fill="none" />
          <g
            className={zone === 1 ? 'trip-bob' : undefined}
            fill={paint('prism')}
            stroke="#ffb767"
            strokeLinejoin="round"
          >
            <path d="M0-51 43-26V24L0 49-43 24V-26Z" fill="#773d31" strokeWidth="3" />
            <path d="M0-51 43-26V24L0 49-43 24V-26Z" transform="translate(-6 -3)" strokeWidth="3" />
            <path d="M-6-54-49 21H37ZM-49-29 37-29-6 46Z" fill="none" stroke="#88401e" strokeWidth="2.7" />
            {[
              [-6, -54],
              [37, -29],
              [37, 21],
              [-6, 46],
              [-49, 21],
              [-49, -29],
            ].map(([x, y]) => (
              <circle key={x + '-' + y} cx={x} cy={y} r="5.8" fill="#ffe7a8" stroke="#ae572c" strokeWidth="2" />
            ))}
          </g>
        </g>
        <g transform="translate(506 65)" strokeWidth="1.7" stroke="#adf2d9">
          {[50, 25, 0].map((y) => (
            <g key={y} transform={'translate(0 ' + y + ')'}>
              <path d="M-45 0V22 A45 17 0 0 0 45 22V0" fill={paint('barrel')} />
              <ellipse rx="45" ry="17" fill="#66c6ae" />
              <path d="M-36 16V28m5-10v13" stroke="#8be0bd" />
              <circle cx="28" cy="23" r="2.4" stroke="none" fill={index >= 3 ? '#b7ffd3' : '#ffbe67'} />
            </g>
          ))}
          <ellipse rx="33" ry="11" fill="#50ab9b" stroke="#489787" />
          <path
            d="M-13-2-4 4 12-6"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={index >= 3 ? 1 : 0}
          />
        </g>
        <g fontSize="14" fontWeight="650" textAnchor="middle">
          {['React + Apollo', 'GraphQL', 'MongoDB'].map((name, i) => (
            <g key={name} transform={'translate(' + [115, 310, 506][i] + ' 236)'}>
              <path d="M0 -23v10" stroke={i === zone ? '#ffc078' : '#548884'} strokeWidth="1.5" />
              <text fill={zone === i ? '#ffc179' : '#b3d4cd'} y="5">
                {name}
              </text>
            </g>
          ))}
        </g>
      </svg>
      <div className="trip-caption">
        <button type="button" disabled={index === 0} onClick={() => seek(index - 1)} aria-label="Previous stop">
          <ChevronLeft size={18} />
        </button>
        <p aria-live="polite">{descriptions[index]}</p>
        <button type="button" disabled={done} onClick={() => seek(index + 1)} aria-label="Next stop">
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="trip-track">
        {descriptions.map((text, i) => (
          <button
            type="button"
            key={i}
            title={text}
            aria-label={'Step ' + (i + 1)}
            aria-current={i === index ? 'step' : undefined}
            className={i <= index ? 'visited' : ''}
            onClick={() => seek(i)}
          />
        ))}
      </div>
    </section>
  );
}
