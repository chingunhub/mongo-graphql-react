import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, FolderOpen, Pencil, Plus, X } from 'lucide-react';
import {
  cleanName,
  nameTaken,
  ORIGINAL,
  PROFILE_NAME_LENGTH,
  type ProfileSummary,
  type SaveProfile,
} from '../../../shared/profiles';
import { api } from '../api';
import { useCurriculum } from '../curriculum';
import { enterProfile, profileId, profileWarning } from '../profile';
import { flushEditors } from '../router';
import { say } from './Workbench';
import { importPrevious } from '../previousBrowser';

type Mode = 'list' | 'new' | SaveProfile;

function displayName(profile: SaveProfile) {
  return profile.id === ORIGINAL && profile.name === 'Original' ? say('Original', 'Эхний хадгалалт') : profile.name;
}

// A bookmark in the same colours as the three course stages. The shape is
// decorative. The text and current marker identify a profile without colour.
function Bookmark({ id }: { id: string }) {
  const colour = ['var(--action)', 'var(--forge)', 'var(--react)', 'var(--gql)', 'var(--mongo)'][
    id === ORIGINAL ? 0 : 1 + (parseInt(id.slice(0, 2), 16) % 4)
  ];
  return (
    <svg className="save-book" width="36" height="42" viewBox="0 0 36 42" aria-hidden="true" style={{ color: colour }}>
      <path d="M6 6 28 2Q32 1.5 32 5V35L8 40Q3 40 3 35V11Q3 7 6 6Z" fill="currentColor" opacity=".18" />
      <path
        d="M32 29v6L8 40Q3 40 3 35L3 11Q3 7 7 6L30 2Q32 1.7 32 4Z"
        stroke="currentColor"
        fill="none"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M32 29 7 34Q2.5 35 4.5 38Q5.4 40 9 39.6L32 35Z"
        fill="var(--bg-elev)"
        stroke="currentColor"
        strokeWidth="1.45"
      />
      <path d="M9 6V33M11 36.4 29 32.6" stroke="currentColor" strokeWidth="1.3" opacity=".6" />
      <path d="M19 4.6 26 3.2V19L22.5 16.6 19 20.5Z" fill="currentColor" />
    </svg>
  );
}

function suggestedName(profiles: ProfileSummary[]) {
  const base = say('Profile ', 'Хадгалалт ');
  let i = profiles.length + 1;
  while (nameTaken(profiles, base + i)) i++;
  return base + i;
}

export function ProfileButton({ open }: { open: () => void }) {
  const user = useCurriculum().data?.profile;
  if (!user) return null;
  const label = say('Save profiles', 'Хадгалалтууд');
  return (
    <button
      type="button"
      className="icon-btn profiles-trigger"
      onClick={open}
      aria-haspopup="dialog"
      aria-label={label + ' · ' + displayName(user)}
      title={label + ' · ' + displayName(user)}
    >
      <FolderOpen size={17} />
      <span dir="auto">
        {user.id === ORIGINAL && user.name === 'Original' ? say('Profiles', 'Хадгалалт') : displayName(user)}
      </span>
      <ChevronDown size={13} />
    </button>
  );
}

export function Profiles({ create, close }: { create: boolean; close: () => void }) {
  const { data, find, refresh } = useCurriculum();
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [profiles, setProfiles] = useState<ProfileSummary[] | null>(null);
  const [mode, setMode] = useState<Mode>(create ? 'new' : 'list');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const current = profiles?.find((p) => p.id === profileId) ?? data?.profile;
  const editing = typeof mode === 'object' ? mode : null;
  const duplicate = nameTaken(profiles ?? [], name, editing?.id);
  const valid = !!profiles && !!cleanName(name) && !duplicate && !pending;
  const locked = useRef(false);
  const [imported, setImported] = useState<number | null>(null);
  async function recover() {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setError('');
    try {
      setImported(await importPrevious());
    } catch (err) {
      setError(
        say((err as Error).message, 'Хуучин хадгалалтыг уншиж чадсангүй. Өмнөх програмыг хаагаад дахин оролдоно уу.'),
      );
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  useEffect(() => {
    const host = dialog.current!;
    host.showModal();
    let disposed = false;
    api.profiles().then(
      (list) => {
        if (disposed) return;
        setProfiles(list);
        if (create) setName(suggestedName(list));
      },
      (e: Error) => {
        if (!disposed) setError(e.message);
      },
    );
    return () => {
      disposed = true;
      host.close();
    };
  }, [create]);

  useEffect(() => {
    if (mode !== 'list' && profiles) {
      field.current?.focus();
      field.current?.select();
    } else if (profiles) {
      dialog.current?.querySelector<HTMLButtonElement>('.profile-add')?.focus({ preventScroll: true });
    }
  }, [mode, profiles]);

  function show(next: Mode) {
    if (locked.current) return;
    setError('');
    setName(typeof next === 'object' ? next.name : next === 'new' ? suggestedName(profiles ?? []) : '');
    setMode(next);
  }

  async function apply(target?: SaveProfile) {
    if (locked.current || (!target && !valid)) return;
    const warning = editing ? '' : profileWarning();
    if (warning && !confirm(warning + '\n\n' + say('Switch profiles anyway?', 'Хадгалалтаа солих уу?'))) return;
    locked.current = true;
    setPending(true);
    setError('');
    try {
      if (editing) {
        const renamed = await api.renameProfile(editing.id, cleanName(name));
        setProfiles((list) => list?.map((p) => (p.id === renamed.id ? { ...p, name: renamed.name } : p)) ?? null);
        if (editing.id === profileId) await refresh();
        setMode('list');
      } else {
        await flushEditors();
        const saved = target ? await api.openProfile(target.id) : await api.newProfile(cleanName(name));
        enterProfile(saved.id);
        return;
      }
    } catch (e) {
      setError((e as Error).message);
    }
    locked.current = false;
    setPending(false);
  }

  const title =
    mode === 'list'
      ? say('Save profiles', 'Хадгалалтууд')
      : editing
        ? say('Rename profile', 'Нэрийг өөрчлөх')
        : say('Start fresh', 'Шинээр эхлэх');
  return (
    <dialog
      className="save-profiles"
      ref={dialog}
      aria-labelledby="profiles-title"
      onClick={(e) => {
        if (!pending && e.target === e.currentTarget) close();
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) mode === 'list' ? close() : show('list');
      }}
    >
      <div className="profiles-panel">
        <header>
          {mode !== 'list' && (
            <button
              type="button"
              className="icon-btn"
              disabled={pending}
              onClick={() => show('list')}
              aria-label={say('All profiles', 'Бүх хадгалалт')}
            >
              <ArrowLeft size={19} />
            </button>
          )}
          <h2 id="profiles-title">{title}</h2>
          <button
            type="button"
            className="icon-btn"
            disabled={pending}
            onClick={close}
            aria-label={say('Close', 'Хаах')}
          >
            <X size={20} />
          </button>
        </header>
        {error && (
          <p className="profile-error" role="alert">
            {error}
          </p>
        )}
        {!profiles && !error && <p role="status">{say('Loading saves…', 'Хадгалалтуудыг уншиж байна…')}</p>}
        {mode === 'list' ? (
          <>
            <p>
              {say(
                'Continue a save or start again from lesson one.',
                'Өмнөхөөс үргэлжлүүлэх эсвэл эхний хичээлээс эхлээрэй.',
              )}
            </p>
            <div className="save-list">
              {profiles
                ?.slice()
                .sort((a, b) => Number(b.id === profileId) - Number(a.id === profileId))
                .map((p) => {
                  const active = p.id === profileId;
                  const last = p.lastVisited ? find(p.lastVisited)?.item.title : undefined;
                  const label = displayName(p);
                  return (
                    <div className={'save-row' + (active ? ' current' : '')} key={p.id}>
                      <button
                        type="button"
                        className="open-save"
                        disabled={active || pending || p.unavailable}
                        aria-current={active ? 'true' : undefined}
                        onClick={() => void apply(p)}
                      >
                        <Bookmark id={p.id} />
                        <span className="save-summary">
                          <span className="save-name">
                            <b dir="auto" title={label}>
                              {label}
                            </b>
                            {active && (
                              <small>
                                <Check size={13} />
                                {say('Current', 'Одоо')}
                              </small>
                            )}
                          </span>
                          {p.unavailable ? (
                            <span className="profile-error">
                              {say('Could not read this save', 'Энэ хадгалалтыг уншиж чадсангүй')}
                            </span>
                          ) : (
                            <>
                              <span className="save-count">
                                <span className="save-track" aria-hidden="true">
                                  <span style={{ width: (p.total ? (p.done / p.total) * 100 : 0) + '%' }} />
                                </span>
                                {p.done} / {p.total} {say('complete', 'дууссан')}
                              </span>
                              <span className="save-last" title={last}>
                                {last ??
                                  (p.done
                                    ? say('In progress', 'Суралцаж байна')
                                    : say('Ready to start', 'Эхлэхэд бэлэн'))}
                              </span>
                            </>
                          )}
                        </span>
                        {!active && !p.unavailable && <ArrowRight size={17} />}
                      </button>
                      <button
                        type="button"
                        className="icon-btn rename-save"
                        disabled={pending}
                        title={say('Rename', 'Нэр өөрчлөх') + ' · ' + label}
                        aria-label={say('Rename', 'Нэр өөрчлөх') + ' ' + label}
                        onClick={() => show(p)}
                      >
                        <Pencil size={15} />
                      </button>
                    </div>
                  );
                })}
            </div>
            <button
              type="button"
              className="btn profile-add"
              disabled={!profiles || pending}
              onClick={() => show('new')}
            >
              <Plus size={17} />
              {say('New profile', 'Шинэ хадгалалт')}
            </button>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void apply();
            }}
          >
            {!editing && current && (
              <p>
                {say(
                  'Start at lesson one with blank exercises and new mentor chats. Your work stays in ',
                  'Эхний хичээлээс шинэ дасгал, шинэ чатаар эхэлнэ. Өмнөх ажлаа эндээс үргэлжлүүлээрэй — ',
                )}
                <strong dir="auto">{displayName(current)}</strong>.
              </p>
            )}
            <label htmlFor="profile-name">{say('Profile name', 'Хадгалалтын нэр')}</label>
            <input
              id="profile-name"
              dir="auto"
              value={name}
              maxLength={PROFILE_NAME_LENGTH}
              required
              autoComplete="off"
              ref={field}
              aria-invalid={duplicate}
              disabled={!profiles || pending}
              aria-describedby={duplicate ? 'duplicate-name' : undefined}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
            />
            {duplicate && (
              <span id="duplicate-name" role="alert" className="profile-error">
                {say('Choose a different name. This one is taken.', 'Энэ нэрийг ашиглаж байна. Өөр нэр оруулна уу.')}
              </span>
            )}
            <div className="save-actions">
              <button type="button" className="btn" disabled={pending} onClick={() => show('list')}>
                {say('Cancel', 'Болих')}
              </button>
              <button type="submit" className="btn primary" disabled={!valid}>
                {editing ? <Check size={16} /> : <BookOpen size={16} />}
                {editing ? say('Save name', 'Хадгалах') : say('Create profile', 'Үүсгэх')}
              </button>
            </div>
          </form>
        )}
        <footer>
          {say(
            'Profiles stay on this computer. They share API keys and the sample projects.',
            'Хадгалалтууд энэ компьютерт үлдэнэ. API түлхүүр, жишээ төслүүд дундынх.',
          )}
          {mode === 'list' &&
            profileId === ORIGINAL &&
            (imported === null ? (
              <button type="button" disabled={pending} className="import-previous" onClick={() => void recover()}>
                {say('Import notes and versions from the old address', 'Хуучин хаягаас тэмдэглэл, хувилбаруудаа авах')}
              </button>
            ) : (
              <div role="status">
                {imported
                  ? say(
                      'Imported ' + imported + ' entries. Reload to see them.',
                      imported + ' бичлэг нэмлээ. Хуудсаа дахин ачаална уу.',
                    )
                  : say('No missing entries in this browser.', 'Энэ хөтөч дээр нэмж авах зүйл алга.')}
              </div>
            ))}
        </footer>
      </div>
    </dialog>
  );
}
