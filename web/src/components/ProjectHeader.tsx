import { ArrowUpRight, FolderOpen, GitBranch, ListChecks, Play } from 'lucide-react';
import { onLinkClick } from '../router';
import { courseUrl } from '../profile';
import { say } from './Workbench';

export type ProjectTab = 'map' | 'files' | 'path' | 'run';

export function ProjectHeader({
  second = false,
  tab,
  setTab,
  built,
  total,
}: {
  second?: boolean;
  tab: ProjectTab;
  setTab: (tab: ProjectTab) => void;
  built: number;
  total: number;
}) {
  const name = second ? 'Relaydesk' : 'Taskforge';
  const tabs = [
    ['map', GitBranch, say('Architecture map', 'Бүтцийн зураг'), say('Map', 'Зураг')],
    ['files', FolderOpen, say('Project files', 'Төслийн файл'), say('Files', 'Файл')],
    ['path', ListChecks, say('Build path', 'Хийх алхмууд'), say('Path', 'Алхам')],
    ['run', Play, say('Run', 'Ажиллуулах'), say('Run', 'Асаах')],
  ] as const;
  return (
    <>
      <header className="project-top">
        <div>
          <span>
            {say('Modules', 'Модуль')} {second ? '14–23' : '1–13'}
          </span>
          <h1>{name}</h1>
          <p>
            {second
              ? say(
                  'Follow a support ticket across services, queues and a shared inbox.',
                  'Тусламжийн хүсэлтийг сервис, дараалал, ирсэн захиагаар нь мөрдөөрэй.',
                )
              : say(
                  'Build an issue tracker from MongoDB to a live React board.',
                  'MongoDB-ээс React самбар хүртэл асуудал хөтлөх систем бүтээе.',
                )}
          </p>
        </div>
        <a href={courseUrl(second ? '/taskforge' : '/relaydesk')} onClick={onLinkClick}>
          {second ? 'Taskforge' : 'Relaydesk'} <ArrowUpRight size={15} />
        </a>
      </header>
      <nav className="project-tabs" aria-label={name + ' views'}>
        {tabs.map(([id, Icon, label, short]) => (
          <button key={id} aria-label={label} aria-pressed={tab === id} onClick={() => setTab(id)}>
            <Icon size={16} />
            <span>{label}</span>
            <span>{short}</span>
          </button>
        ))}
        <span className="project-completion">
          <progress value={built} max={Math.max(1, total)} aria-label={say('Project steps', 'Төслийн алхмууд')} />
          {built}/{total} {say('built', 'хийсэн')}
        </span>
      </nav>
    </>
  );
}
