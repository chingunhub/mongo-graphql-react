import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { Express } from 'express';

/**
 * The browser keeps site storage per port. Only an explicit import opens the
 * previous localhost port, once, to deliver a reader to the same browser.
 * The records travel between windows. They never go through the HTTP server.
 */
export function mountPreviousBrowser(app: Express) {
  app.post('/api/previous-browser', (req, res) => {
    const port = 4500;
    const host = req.hostname;
    const origin = 'http://' + host + ':' + req.socket.localPort;
    if (
      !['127.0.0.1', 'localhost'].includes(host) ||
      req.headers.origin !== origin ||
      req.get('X-Course-Import') !== '1'
    )
      return void res.sendStatus(403);
    if (port === req.socket.localPort) return void res.sendStatus(409);
    const nonce = randomUUID();
    const path = '/read-' + nonce;
    const reader = createServer((request, response) => {
      if (request.method !== 'GET' || request.url !== path || request.headers.host !== host + ':' + port) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'none'; script-src 'nonce-" + nonce + "'; frame-ancestors " + origin,
        'Referrer-Policy': 'no-referrer',
        Connection: 'close',
      });
      response.end(`<!doctype html><script nonce="${nonce}">
        (async () => {
          const entries = [], versions = [];
          try {
            for (const key of Object.keys(localStorage)) {
              if (/^forge-studio-(notes-|bookmark-|place-|case-|quiz-)/.test(key)) entries.push([key, localStorage.getItem(key)]);
            }
            await new Promise((resolve, reject) => {
              const open = indexedDB.open('forge-learner-versions');
              open.onupgradeneeded = () => open.transaction.abort();
              open.onerror = () => open.error.name === 'AbortError' ? resolve() : reject(open.error);
              open.onsuccess = () => {
                const db = open.result;
                if (!db.objectStoreNames.contains('history')) { db.close(); return resolve(); }
                const tx = db.transaction('history');
                tx.oncomplete = () => { db.close(); resolve(); };
                tx.onabort = () => { db.close(); reject(tx.error); };
                const read = tx.objectStore('history').openCursor();
                read.onsuccess = () => {
                  const row = read.result;
                  if (!row) return;
                  if (typeof row.key === 'string' && row.key.startsWith('/api/')) versions.push([row.key, row.value]);
                  row.continue();
                };
              };
            });
            parent.postMessage({ nonce: '${nonce}', entries, versions }, '${origin}');
          } catch {
            parent.postMessage({ nonce: '${nonce}', error: true }, '${origin}');
          }
        })();
      </script>`);
      reader.close();
    });
    reader.once('error', () => {
      if (!res.headersSent) res.sendStatus(409);
    });
    reader.listen(port, '127.0.0.1', () => {
      // Release even if the browser was closed before loading the frame.
      const timeout = setTimeout(() => reader.close(), 10_000);
      reader.once('close', () => clearTimeout(timeout));
      res.set('Cache-Control', 'no-store').json({ nonce, url: 'http://' + host + ':' + port + path });
    });
  });
}
