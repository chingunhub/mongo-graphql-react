/** "main" keeps the file and browser keys used before save profiles existed. */
export const ORIGINAL = 'main';
export const PROFILE_NAME_LENGTH = 42;

export interface SaveProfile {
  id: string;
  name: string;
  created: string | null;
}

export interface ProfileSummary extends SaveProfile {
  done: number;
  total: number;
  lastVisited?: string;
  unavailable?: boolean;
}

export const validProfileId = (id: string) =>
  id === ORIGINAL || /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);

export function cleanName(input: string) {
  return input.normalize('NFC').trim().replace(/\s+/gu, ' ');
}

export function nameTaken(profiles: SaveProfile[], name: string, except?: string) {
  const normal = cleanName(name).toLowerCase();
  return profiles.some((p) => p.id !== except && cleanName(p.name).toLowerCase() === normal);
}

// Scope whole paths so the profile also applies to relative CSS and script
// requests inside an exercise preview or a launched project.
export function profileUrl(id: string, path: string) {
  if (id === ORIGINAL) return path;
  if (!path.startsWith('/')) throw Error('A profile URL must start at the application root.');
  return '/p/' + (validProfileId(id) ? id : 'unknown') + path;
}

export const profileKey = (id: string, key: string) => (id === ORIGINAL ? key : 'profile:' + id + ':' + key);
