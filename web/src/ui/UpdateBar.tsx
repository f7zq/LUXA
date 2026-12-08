import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';

/* A tab left open across a deploy keeps the entry chunk it started with, and the screen then shows the older
   build until it is reloaded. This bar compares the running entry chunk with the one the server hands out now,
   and the reader decides when to reload. It never reloads on its own and never changes the running screen. */
const entryOf = (text: string) => (text.match(/assets\/index-[A-Za-z0-9_-]+\.js/) || [''])[0];

const runningEntry = () => {
  const own = [...document.scripts].map((s) => s.src).find((u) => /\/assets\/index-[^/]+\.js$/.test(u));
  return own ? own.split('/').slice(-2).join('/') : '';
};

export function UpdateBar() {
  const { t } = useI18n();
  const d = t.updateBar;
  const [stale, setStale] = useState(false);

  useEffect(() => {
    let stopped = false;
    const check = async () => {
      try {
        const html = await (await fetch('/', { cache: 'reload' })).text();
        const served = entryOf(html);
        const mine = runningEntry();
        if (!stopped && served && mine && served !== mine) setStale(true);
      } catch {
        /* offline, or the check was blocked: nothing to compare, and nothing to say */
      }
    };
    const first = window.setTimeout(check, 20_000);
    const every = window.setInterval(check, 5 * 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(first);
      window.clearInterval(every);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  if (!stale) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 z-[60] mx-auto flex w-fit max-w-[calc(100%-24px)] items-center gap-2 whitespace-nowrap rounded-full border border-gold/45 bg-surface2 px-3 py-1.5 shadow-pop"
      style={{ bottom: 'calc(74px + env(safe-area-inset-bottom))', left: 12, right: 12 }}
    >
      <span className="min-w-0 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">{d.text}</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="hit44 flex-none rounded-full border border-gold/45 bg-gold/10 px-2.5 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-goldBright"
      >
        {d.action}
      </button>
    </div>
  );
}
