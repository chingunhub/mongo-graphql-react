// Injected only into course exercise previews. The learner's own launch bundle,
// reference app and hidden tests use Apollo unchanged.
import { InMemoryCache } from '@apollo/client/cache';
import { cacheObserver } from '../shared/cache-trace.ts';

const publish = InMemoryCache.prototype.broadcastWatches;
const watchers = new WeakMap();
let clients = 0,
  changes = 0;
InMemoryCache.prototype.broadcastWatches = function (...args) {
  const result = publish.apply(this, args);
  try {
    if (!watchers.has(this)) watchers.set(this, cacheObserver(++clients));
    const change = watchers.get(this)(this.extract(true));
    if (change && window.parent !== window) {
      changes++;
      window.parent.postMessage({ type: 'forge:cache', change }, location.origin);
    }
  } catch {
    /* Observers never decide whether an Apollo operation succeeds. */
  }
  return result;
};

// A successful response can leave the normalized store untouched. Show that
// distinction even when there is no cache event for the learner to inspect.
const request = window.fetch;
let sequence = 0;
window.fetch = function (target, init) {
  const promise = request.apply(this, arguments);
  try {
    const here = new URL(typeof target === 'string' ? target : target.url, location.href);
    if (
      here.origin !== location.origin ||
      here.pathname !== '/reference/graphql' ||
      typeof init?.body !== 'string' ||
      window.parent === window
    )
      return promise;
    const { operationName, query } = JSON.parse(init.body);
    if (!/^[a-zA-Z_][a-zA-Z_0-9]{0,64}$/.test(operationName ?? '') || !/^\s*mutation\b/.test(query)) return promise;
    const at = changes,
      number = ++sequence;
    promise
      .then((response) => response.clone().json())
      .then((reply) => {
        const mutation = Object.values(reply?.data ?? {})[0];
        const fields =
          mutation && typeof mutation === 'object'
            ? Object.keys(mutation)
                .filter(
                  (field) =>
                    /^[a-zA-Z_][a-zA-Z_0-9]{0,40}$/.test(field) &&
                    !/password|secret|token|cookie|email|session|auth/i.test(field),
                )
                .slice(0, 15)
            : [];
        const failed = !!reply?.errors?.length;
        setTimeout(() => {
          if (number !== sequence) return;
          window.parent.postMessage(
            { type: 'forge:mutation', operationName, fields, failed, changed: changes > at },
            location.origin,
          );
        }, 80);
      })
      .catch(() => {});
  } catch {
    /* Leave the original fetch alone. */
  }
  return promise;
};
