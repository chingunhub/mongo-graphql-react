import { ORIGINAL, profileKey, profileUrl, validProfileId } from '../../shared/profiles';
import { allowUnload, onUnloadFlush } from './unloadGuard';

const selection = 'forge-active-profile';
function initialProfile() {
  if (typeof window === 'undefined') return ORIGINAL;
  const explicit = new URL(location.href).searchParams.getAll('profile');
  if (explicit.length) return explicit.length === 1 && validProfileId(explicit[0]) ? explicit[0] : 'unknown';
  try {
    return sessionStorage.getItem(selection) ?? localStorage.getItem(selection) ?? ORIGINAL;
  } catch {
    return ORIGINAL;
  }
}

// Immutable for the lifetime of this page. A late save, pagehide beacon or
// detached tool always goes to the same profile as the editor that created it.
export const profileId = initialProfile();
export const savedKey = (key: string) => profileKey(profileId, key);
export const savedUrl = (path: string) => profileUrl(profileId, path);

export function courseUrl(path: string) {
  const url = new URL(path, location.href);
  if (url.origin !== location.origin) return path;
  url.searchParams.set('profile', profileId);
  return url.pathname + url.search + url.hash;
}

export function pinProfile() {
  if (!validProfileId(profileId)) return;
  try {
    sessionStorage.setItem(selection, profileId);
  } catch {
    /* the URL still pins the tab */
  }
  if (!new URL(location.href).searchParams.has('profile'))
    history.replaceState(history.state, '', courseUrl(location.href));
}

if (typeof window !== 'undefined') {
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) pinProfile();
  });
}

export function enterProfile(id: string) {
  if (!validProfileId(id)) throw Error('This save profile is unavailable.');
  try {
    sessionStorage.setItem(selection, id);
  } catch {
    /* the URL still pins the tab */
  }
  try {
    localStorage.setItem(selection, id);
  } catch {
    /* the browser may be private */
  }
  allowUnload();
  location.replace('/?profile=' + id);
}

const warnings = new Set<() => string>();
export function onProfileLeave(check: () => string) {
  warnings.add(check);
  const release = onUnloadFlush(undefined, () => Boolean(check()));
  return () => {
    warnings.delete(check);
    release();
  };
}

export function profileWarning() {
  return [...warnings]
    .map((check) => check())
    .filter(Boolean)
    .join('\n');
}
