/**
 * Share a single presence stream across same-origin tabs. Holding an HTTP
 * connection per tab would otherwise exhaust the browser's connection pool.
 * The next waiting tab takes over when its predecessor closes or reloads.
 */
export function installPresence() {
  let controller: AbortController | undefined;

  function connect(signal: AbortSignal) {
    return new Promise<void>((done) => {
      if (signal.aborted) return done();
      const stream = new EventSource('/api/presence');
      signal.addEventListener(
        'abort',
        () => {
          stream.close();
          done();
        },
        { once: true },
      );
    });
  }

  function open() {
    if (controller) return;
    controller = new AbortController();
    const { signal } = controller;
    if (navigator.locks) {
      void navigator.locks
        .request('course-window', { signal }, () => connect(signal))
        .catch(() => {
          if (!signal.aborted) void connect(signal);
        });
    } else void connect(signal);
  }
  open();
  function close() {
    controller?.abort();
    controller = undefined;
  }
  window.addEventListener('pagehide', close);
  window.addEventListener('pageshow', open);
  return () => {
    window.removeEventListener('pagehide', close);
    window.removeEventListener('pageshow', open);
    close();
  };
}
