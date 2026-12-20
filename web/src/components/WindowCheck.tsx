import { useEffect, useRef, useState } from 'react';

function browserName() {
  const ua = navigator.userAgent;
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string; version: string }[] } })
    .userAgentData?.brands;
  const known = brands?.find((b) => ['Google Chrome', 'Microsoft Edge', 'Brave'].includes(b.brand));
  if (known) return known.brand + ' ' + known.version;
  const id = /(?:Edg|Firefox|Chrome)\/(\d+)/.exec(ua);
  if (id)
    return (id[0].startsWith('Edg') ? 'Edge' : id[0].startsWith('Firefox') ? 'Firefox' : 'Chromium') + ' ' + id[1];
  const safari = /Version\/([\d.]+).*Safari/.exec(ua);
  return safari ? 'Safari ' + safari[1] : ua.includes('AppleWebKit') ? 'WebKit' : 'Browser';
}

interface Timings {
  attempts: number;
  slow: number;
  typical: number;
  worst: number;
}
type Host = { platform: string; arch: string; startupMs: number; version: string | null };

/** Only active on request. No recordings, user text, URLs or identifiers. */
export default function WindowCheck({ dismiss }: { dismiss: () => void }) {
  const [sample, setSample] = useState<Timings | null>(null);
  const [host, setHost] = useState<Host>();
  const [copied, setCopied] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const report = useRef<HTMLDListElement>(null);
  const measuring = sample === null;
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal, cache: 'no-store' })
      .then((r) => r.json())
      .then((health) => setHost(health.desktop))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!measuring) {
      dialog.current?.showModal();
      return;
    }
    // Include the gap immediately before each scroll event and a short tail
    // for the final paint. Ignore time spent idle or in a hidden window.
    const frames: number[] = [];
    let last = 0,
      scroll = -Infinity,
      handle = 0;
    const onScroll = () => {
      scroll = performance.now();
    };
    const reset = () => {
      last = 0;
      scroll = -Infinity;
    };
    const tick = (now: number) => {
      if (last && now > last && now - scroll < 120 && !document.hidden) frames.push(now - last);
      last = now;
      handle = requestAnimationFrame(tick);
    };
    const timer = setTimeout(() => {
      frames.sort((a, b) => a - b);
      setSample({
        attempts: frames.length,
        slow: frames.filter((x) => x > 25).length,
        typical: Math.round((frames[frames.length >> 1] ?? 0) * 10) / 10,
        worst: Math.round((frames.at(-1) ?? 0) * 10) / 10,
      });
    }, 5000);
    handle = requestAnimationFrame(tick);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('visibilitychange', reset);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(handle);
      document.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('visibilitychange', reset);
    };
  }, [measuring]);

  if (!sample)
    return (
      <div className="scroll-check-prompt" role="status">
        Scroll this page for 5 seconds
      </div>
    );
  const enough = sample.attempts >= 8;
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const rows = [
    ['Browser', browserName()],
    ['Window', `${innerWidth} × ${innerHeight} · ${devicePixelRatio}×`],
    ...(host
      ? [
          [
            'Local server',
            [
              host.version,
              host.platform === 'darwin' ? 'macOS' : host.platform === 'win32' ? 'Windows' : host.platform,
              host.arch,
            ]
              .filter(Boolean)
              .join(' · '),
          ],
          ['Server startup', host.startupMs + ' ms'],
        ]
      : []),
    ...(nav?.loadEventEnd ? [['Initial page load', Math.round(nav.loadEventEnd) + ' ms']] : []),
    ...(enough
      ? [
          ['Typical frame', sample.typical + ' ms'],
          ['Longest gap', sample.worst + ' ms'],
          ['Slower than 25 ms', sample.slow + ' of ' + sample.attempts + ' frames'],
        ]
      : []),
  ];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(rows.map((row) => row.join('  ')).join('\n'));
      setCopied('Copied');
    } catch {
      const selection = window.getSelection();
      if (report.current) selection?.selectAllChildren(report.current);
      setCopied('Copy selected text');
    }
  };
  return (
    <dialog className="window-check" ref={dialog} aria-labelledby="window-check-title" onCancel={dismiss}>
      <h2 id="window-check-title">Window performance</h2>
      <p>
        {enough
          ? 'Frame times cover only the moments you scrolled. Shorter gaps feel smoother.'
          : 'Too little scrolling to measure. Try again and scroll up and down on a longer page.'}
      </p>
      <dl ref={report}>
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>These numbers stay on this device.</p>
      <div className="window-check-actions">
        <button
          className="btn small"
          onClick={() => {
            setCopied('');
            setSample(null);
          }}
        >
          Try again
        </button>
        <button className="btn small" onClick={copy}>
          {copied || 'Copy results'}
        </button>
        <button className="btn small primary" autoFocus onClick={dismiss}>
          Done
        </button>
      </div>
    </dialog>
  );
}
