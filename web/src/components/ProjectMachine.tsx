// Each stop uses the same platform. The object on top describes what this part does.
type Machine = 'screen' | 'store' | 'queue' | 'guard' | 'server' | 'client' | 'worker';
const machines: Record<string, Machine> = {
  app: 'screen',
  board: 'screen',
  card: 'screen',
  status: 'screen',
  inbox: 'screen',
  operations: 'screen',
  apollo: 'client',
  session: 'client',
  loaders: 'client',
  identity: 'guard',
  context: 'guard',
  permissions: 'guard',
  user: 'store',
  repository: 'store',
  receipt: 'store',
  intake: 'store',
  transport: 'queue',
  dispatch: 'worker',
};

function Screen() {
  return (
    <g strokeLinejoin="round">
      <path d="M39 47v11l-8 4 19 9 17-8-10-4V47" fill="#407e87" stroke="#97d2d2" />
      <path d="M45 57l9 3v4l-9-4" fill="#1d4550" />
      <g transform="matrix(1 .29 0 1 22 2)">
        <rect width="55" height="40" rx="4" fill="#75afbe" stroke="#b6e2da" strokeWidth="1.5" />
        <rect y="2" x="-3" width="55" height="40" rx="4" fill="#1c4e5a" stroke="#5a93a5" />
        <rect y="6" x="1" width="47" height="30" rx="2" fill="#e2f6f2" />
        <path d="M1 8q0-2 2-2H46q2 0 2 2v4H1Z" fill="#5ebee9" />
        <path d="M5 9h1m3 0h1m3 0h1" stroke="#f7ffff" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M5 17h11v15H5z" fill="#b0dfea" />
        <path d="M20 18h20M20 23h14M20 28h19" stroke="#5ba9b1" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M6 20h8" stroke="#fa873f" strokeWidth="4" />
      </g>
    </g>
  );
}

function Store() {
  return (
    <g>
      {[48, 35, 22].map((y) => (
        <g key={y} transform={'translate(0 ' + y + ')'}>
          <path d="M23 0V11a25 11 0 0 0 50 0V0" fill="#409b84" stroke="#85ccad" />
          <path d="M49 5v17q21-1 24-11V0" fill="#22685f" />
          <path d="M30 8v10m5-8v10" stroke="#68c6a7" strokeWidth="2" />
          <ellipse cx="48" cy="0" rx="25" ry="11" fill="#72d5aa" stroke="#b1f5ce" />
          <circle cx="63" cy="14" r="1.7" fill="#bcffd7" />
        </g>
      ))}
      <ellipse cx="48" cy="22" rx="15" ry="5.5" fill="#57b698" />
    </g>
  );
}

function Parcel({ x = 0, y = 0, scale = 1 }: { x?: number; y?: number; scale?: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + scale + ')'} strokeLinejoin="round" strokeWidth="1.2">
      <path d="M-19 0 0-10 19 0 0 10Z" fill="#ffd38c" stroke="#ffe2ac" />
      <path d="M-19 0 0 10V31L-19 21Z" fill="#ee873e" stroke="#ffb368" />
      <path d="M19 0 0 10V31L19 21Z" fill="#bd5f34" stroke="#ffa452" />
      <path d="M-12-4L7 6v8l5-2V4L-7-6Z" fill="#fff1bd" />
    </g>
  );
}

function MachineBody({ kind }: { kind: Machine }) {
  if (kind === 'screen') return <Screen />;
  if (kind === 'store') return <Store />;
  if (kind === 'queue')
    return (
      <>
        <path d="M15 48 64 24 82 34 34 60 15 50V56L34 67 82 42V34L34 60" fill="#47848a" stroke="#8ebec2" />
        {[0, 1, 2].map((i) => (
          <Parcel key={i} x={65 - i * 17} y={16 + i * 9} scale={0.55} />
        ))}
      </>
    );
  if (kind === 'guard')
    return (
      <>
        <path d="M25 14 48 12 73 28Q72 59 48 69 28 58 25 14Z" fill="#4c9298" stroke="#acf1d8" />
        <path d="M21 17 44 15 69 31Q68 62 45 70 23 58 21 17Z" fill="#1e665f" stroke="#a1e3c5" strokeWidth="2" />
        <path d="M44 17 67 32Q66 60 45 68Z" fill="#42ac85" />
        <path
          d="m33 39 9 11 15-16"
          fill="none"
          stroke="#fff6ce"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    );
  if (kind === 'worker')
    return (
      <>
        <path d="M25 52V20L37 14 60 26V50" stroke="#ffc97d" strokeWidth="6" fill="none" strokeLinejoin="round" />
        <circle cx="27" cy="52" r="8" fill="#e06c36" stroke="#ffc97d" />
        <circle cx="37" cy="14" r="6" fill="#e6814f" stroke="#ffc97d" />
        <path d="M50 37l10-8 11 10" stroke="#77bab2" strokeWidth="4" fill="none" />
        <Parcel x={59} y={41} scale={0.86} />
      </>
    );
  const edge = kind === 'client' ? '#9bd4ff' : '#f1bfe8';
  const body = kind === 'client' ? '#4a86b4' : '#9b5c98';
  return (
    <>
      {[47, 33, 19].map((y) => (
        <g key={y} transform={'translate(0 ' + y + ')'} strokeLinejoin="round">
          <path d="M21 0 48-13 75 0 48 14Z" fill={edge} stroke={edge} />
          <path d="M21 0 48 14 75 0V11L48 25 21 11Z" fill={body} stroke={edge} />
          <path d="M48 14 75 0V11L48 25Z" fill="#182c46" opacity=".6" />
          <path d="M25 7l11 5" stroke={edge} strokeWidth="2.4" />
          <circle cx="68" cy="9" r="1.6" fill="#e1ffbd" />
          <circle cx="63" cy="11.5" r="1.6" fill="#b1eddb" />
        </g>
      ))}
      {kind === 'client' ? (
        <path d="M34 19 48 12 62 19 48 26Z" fill={body} />
      ) : (
        <path d="M48 12 62 22 34 22Z" stroke={body} strokeWidth="2" fill="none" />
      )}
    </>
  );
}

export function ProjectMachine({ id }: { id: string }) {
  return (
    <svg className="project-machine" aria-hidden="true" viewBox="0 0 96 93" strokeLinejoin="round">
      <path d="M5 64 48 42 91 64 48 86Z" fill="#071f25" transform="translate(0 6)" />
      <path d="M5 58V65L48 87 91 65V58" fill="#153b43" stroke="currentColor" />
      <path d="M5 58 48 36 91 58 48 80Z" fill="#245059" stroke="currentColor" strokeWidth="1.6" />
      <path d="M14 66 23 71m4 2 5 3" fill="none" stroke="currentColor" strokeWidth="2" />
      <g className="machine-body">
        <MachineBody kind={machines[id] ?? 'server'} />
      </g>
    </svg>
  );
}
