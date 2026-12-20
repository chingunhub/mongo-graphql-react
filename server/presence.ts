import type { Express } from 'express';

/**
 * A browser owns a live connection until the last course window closes.
 * Hidden tabs throttle JS timers, so listen to the socket, not a client clock.
 * Short ticks also allow a sleeping laptop time to reconnect on wake.
 */
export function mountPresence(app: Express, enabled: boolean, close: () => void | Promise<void>, busy: () => boolean) {
  let streams = 0;
  let remaining = 120; // The launcher may need to start a cold browser.
  let closing = false;
  app.get('/api/presence', (req, res) => {
    if (!enabled || req.method !== 'GET') return void res.sendStatus(204);
    if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) return void res.sendStatus(403);
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    res.write('retry: 750\n: open\n\n');
    streams++;
    const keepAlive = setInterval(() => res.write(': connected\n\n'), 20_000);
    res.once('close', () => {
      clearInterval(keepAlive);
      streams--;
      remaining = 8;
    });
  });
  if (!enabled) return;
  setInterval(async () => {
    if (streams || closing || --remaining > 0 || busy()) return;
    closing = true;
    try {
      await close();
    } catch (error) {
      console.error('Could not save before closing. Will retry.', error);
    } finally {
      closing = false;
      remaining = 8;
    }
  }, 1000).unref();
}
