import { useEffect, useRef } from 'react';
import {
  ArrowRight,
  BookOpen,
  Braces,
  Check,
  CheckCheck,
  ChevronsLeftRight,
  CircleHelp,
  CirclePlay,
  CodeXml,
  Ellipsis,
  FileCode2,
  Files,
  History,
  LockKeyhole,
  Pin,
  RotateCcw,
  TextWrap,
} from 'lucide-react';
import { say } from './Workbench';
import { canFormat } from './editorSetup';

export function ToolShelf({
  busy,
  preview,
  run,
  submit,
  format,
  reset,
  versions,
  pin,
  ask,
  wrap,
  toggleWrap,
  status,
  note,
  next,
  active,
  readonly,
  brief,
  hasBrief,
  retry,
  files,
  toggleFiles,
  fileCount,
  lessonTitle,
}: {
  busy: 'run' | 'submit' | null;
  preview: boolean;
  run: () => void;
  submit: () => void;
  format: () => void;
  reset: () => void;
  versions: () => void;
  pin: () => void;
  ask?: () => void;
  wrap: boolean;
  toggleWrap: () => void;
  status: 'saved' | 'saving' | 'error';
  note: { ok: boolean; text: string } | null;
  next?: () => void;
  active: string;
  readonly: boolean;
  brief: () => void;
  hasBrief: boolean;
  retry: () => void;
  files: boolean;
  toggleFiles: () => void;
  fileCount: number;
  lessonTitle: string;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const shortcut = /Mac/i.test(navigator.platform) ? '⌘' : 'Ctrl';
  useEffect(() => {
    const dismiss = (e: Event) => {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    const escape = (e: KeyboardEvent) => {
      if (menu.current?.open && e.key === 'Escape') menu.current.open = false;
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  const formatOK = active && !readonly && canFormat(active);
  return (
    <div className="editor-bar">
      <button
        className="icon-btn brief-toggle"
        title={hasBrief ? 'Hide brief' : 'Show brief · ' + lessonTitle}
        aria-pressed={hasBrief}
        onClick={brief}
      >
        <BookOpen size={16} />
        <span>{say('Brief', 'Даалгавар')}</span>
      </button>
      <button
        className="icon-btn file-toggle"
        title={'Browse ' + fileCount + ' files'}
        aria-pressed={files}
        aria-label="Browse files"
        onClick={toggleFiles}
      >
        <Files size={16} />
        <span>{say('Files', 'Файл')}</span>
      </button>
      <span className="shelf-divider" />
      <button
        className="btn small run-button"
        onClick={run}
        disabled={!!busy}
        title={(preview ? 'Run preview' : 'Run playground') + ' · ' + shortcut + '+Enter'}
      >
        {busy === 'run' ? <span className="spinner" /> : <CirclePlay size={16} />}
        {say('Run', 'Ажиллуулах')}
        <span>{preview ? 'preview' : 'playground'}</span>
      </button>
      <button
        className="btn small primary submit-button"
        onClick={submit}
        disabled={!!busy}
        title={'Submit · ' + shortcut + '+Shift+Enter'}
      >
        {busy === 'submit' ? <span className="spinner" /> : <CheckCheck size={16} />} {say('Submit', 'Шалгах')}
      </button>
      <div className="spacer" />
      {note && (
        <span className={'format-note' + (note.ok ? '' : ' bad')} role="status" title={note.text}>
          {note.text}
        </span>
      )}
      {status === 'error' ? (
        <button className="btn small" onClick={retry}>
          Retry save
        </button>
      ) : (
        <span className="saved-label" role="status" title={status}>
          {status === 'saved' ? <Check size={14} /> : '…'} <span>{status}</span>
        </span>
      )}
      {formatOK && (
        <button
          type="button"
          className="icon-btn shelf-format"
          title="Format with Prettier (Shift+Alt+F)"
          onClick={format}
        >
          <Braces size={17} />
        </button>
      )}
      {next && (
        <button className="btn small ok next-step" onClick={next}>
          <span>{say('Next', 'Дараах')}</span>
          <ArrowRight size={15} />
        </button>
      )}
      <details ref={menu} className="tool-menu">
        <summary className="icon-btn" aria-label="Editor tools" title="Editor tools and shortcuts">
          <Ellipsis size={18} />
        </summary>
        <div
          className="tool-options"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('button')) menu.current!.open = false;
          }}
        >
          <div className="tool-file">
            {readonly ? <LockKeyhole size={15} /> : <FileCode2 size={15} />} {active}
          </div>
          {ask && (
            <button onClick={ask}>
              <CircleHelp size={16} /> Ask about selection or file
            </button>
          )}
          <button onClick={versions}>
            <History size={16} /> Compare versions
          </button>
          <button onClick={pin}>
            <Pin size={16} /> Pin current code
          </button>
          {formatOK && (
            <button onClick={format}>
              <Braces size={16} /> Format file <kbd>⇧ Alt F</kbd>
            </button>
          )}
          <button onClick={toggleWrap} aria-pressed={wrap}>
            <TextWrap size={16} /> Wrap long lines {wrap && <Check size={14} />}
          </button>
          {!readonly && active && (
            <button onClick={reset} disabled={!!busy}>
              <RotateCcw size={16} /> Reset this file
            </button>
          )}
          <div className="tool-keys">
            <div>
              <CodeXml size={14} /> Run <kbd>{shortcut} + Enter</kbd>
            </div>
            <div>
              <CheckCheck size={14} /> Submit <kbd>{shortcut} + Shift + Enter</kbd>
            </div>
            <div>
              <ChevronsLeftRight size={14} /> Format & save <kbd>{shortcut} + S</kbd>
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}
