import type { Express } from 'express';
import type { ProfileSummary, SaveProfile } from '../shared/profiles.js';
import type { Curriculum } from './content.js';
import { findProfile, listProfiles, ProfileError, renameProfile, withProfile } from './profiles.js';
import { flush, freshProfile, getProgress } from './progress.js';

function describe(profile: SaveProfile, course: Curriculum): ProfileSummary {
  const total = course.byKey.size;
  return withProfile(profile, () => {
    try {
      const p = getProgress();
      let done = 0;
      for (const item of course.byKey.values()) {
        if (item.kind === 'lesson' ? p.lessons[item.key] : p.items[item.key]?.status === 'passed') done++;
      }
      return { ...profile, done, total, lastVisited: p.lastVisited };
    } catch {
      // Damage to one save should never make the rest of the list unusable.
      return { ...profile, done: 0, total, unavailable: true };
    }
  });
}

export function mountProfiles(app: Express, course: () => Curriculum) {
  app.get('/api/profiles', (_req, res) => {
    const curriculum = course();
    res.json(listProfiles().map((p) => describe(p, curriculum)));
  });
  app.post('/api/profiles', (req, res) => {
    res.status(201).json(freshProfile(req.body?.name));
  });
  app.put('/api/profiles/:id', (req, res) => {
    res.json(renameProfile(req.params.id, req.body?.name));
  });
  // This checks the target and finishes any queued writes in the old save.
  // There is deliberately no global switch that could redirect another tab.
  app.post('/api/profiles/:id/open', (req, res) => {
    const profile = findProfile(req.params.id);
    if (!profile) throw new ProfileError(404, 'This save profile is unavailable.');
    flush();
    withProfile(profile, getProgress);
    res.json(profile);
  });
}
