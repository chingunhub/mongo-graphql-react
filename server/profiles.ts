import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Express } from 'express';
import {
  cleanName,
  nameTaken,
  ORIGINAL,
  PROFILE_NAME_LENGTH,
  profileKey,
  profileUrl,
  validProfileId,
  type SaveProfile,
} from '../shared/profiles.js';
import { DATA_DIR } from './paths.js';

const original: SaveProfile = { id: ORIGINAL, name: 'Original', created: null };
const folder = join(DATA_DIR, 'profiles');
// Never change a process-wide "active profile". An editor beacon or a slow
// grader may finish long after another tab has opened a different save.
const request = new AsyncLocalStorage<SaveProfile>();
export const activeProfile = () => request.getStore() ?? original;
export const withProfile = <T>(profile: SaveProfile, action: () => T): T => request.run(profile, action);
export const scopedKey = (key: string) => profileKey(activeProfile().id, key);
export const scopedUrl = (path: string) => profileUrl(activeProfile().id, path);
export const profileDirectory = () => directory(activeProfile().id);

function directory(id: string) {
  if (!validProfileId(id)) throw Error('Invalid save profile.');
  return id === ORIGINAL ? DATA_DIR : join(folder, id);
}

export function findProfile(id: string): SaveProfile | undefined {
  if (!validProfileId(id)) return;
  const path = join(directory(id), 'profile.json');
  if (id === ORIGINAL && !existsSync(path)) return original;
  try {
    const p = JSON.parse(readFileSync(path, 'utf8'));
    if (
      p.id === id &&
      typeof p.name === 'string' &&
      p.name.trim() &&
      (id === ORIGINAL ? p.created === null : typeof p.created === 'string' && Number.isFinite(Date.parse(p.created)))
    ) {
      return { id, name: p.name, created: p.created };
    }
  } catch {
    // Missing metadata must never turn an unknown profile into a write to main.
  }
  // A damaged display name must not hide existing pre-profile work.
  if (id === ORIGINAL) return original;
}

export function listProfiles(): SaveProfile[] {
  const others = (existsSync(folder) ? readdirSync(folder, { withFileTypes: true }) : [])
    .filter((d) => d.isDirectory() && d.name !== ORIGINAL)
    .map((d) => findProfile(d.name))
    .filter((p): p is SaveProfile => !!p)
    .sort((a, b) => b.created!.localeCompare(a.created!));
  return [findProfile(ORIGINAL)!, ...others];
}

function writeProfile(profile: SaveProfile) {
  const dir = directory(profile.id);
  mkdirSync(dir, { recursive: true });
  const dest = join(dir, 'profile.json');
  const tmp = dest + '.tmp';
  writeFileSync(tmp, JSON.stringify(profile) + '\n', 'utf8');
  renameSync(tmp, dest);
  return profile;
}

export class ProfileError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function validateName(input: unknown, except?: string) {
  const name = typeof input === 'string' ? cleanName(input) : '';
  if (!name || name.length > PROFILE_NAME_LENGTH || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name))
    throw new ProfileError(400, 'Enter a profile name of 1–42 characters.');
  if (nameTaken(listProfiles(), name, except)) throw new ProfileError(409, 'That profile name is already in use.');
  return name;
}

/** Write a valid, blank progress file before making the new profile selectable. */
export function createProfile(input: unknown, initialize: () => void) {
  const name = validateName(input);
  const profile = { id: randomUUID(), name, created: new Date().toISOString() };
  mkdirSync(folder, { recursive: true });
  mkdirSync(directory(profile.id));
  withProfile(profile, initialize);
  return writeProfile(profile);
}

export function renameProfile(id: string, input: unknown) {
  const profile = findProfile(id);
  if (!profile) throw new ProfileError(404, 'This save profile is unavailable.');
  return writeProfile({ ...profile, name: validateName(input, id) });
}

/** Bind requests before any course, preview, mentor or project handler runs. */
export function bindProfile(app: Express) {
  app.use((req, res, next) => {
    if (!req.url.startsWith('/p/')) return next();
    const prefix = req.url.match(/^\/p\/([^/]+)(?=\/)/);
    const profile = prefix && findProfile(prefix[1]);
    if (!profile) return void res.status(404).json({ error: 'This save profile is unavailable.' });
    req.url = req.url.slice(prefix[0].length);
    withProfile(profile, next);
  });
}
