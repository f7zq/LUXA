import { Link, NavLink } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import { useAdminCopy, type AdminCopy } from './copy';

/* The frame every admin screen sits in: a sidebar on the right, one small top bar, and the screen's own header
   row with the back link at one end and the title on the same baseline. No action button lives in that row.

   A section that has not been built yet is drawn as plain text rather than a link, so no tab leads to a missing
   page while the panel is being filled in. */
type Section = keyof AdminCopy['nav'];

const ORDER: Section[] = ['home', 'users', 'content', 'community', 'billing', 'reports', 'messages', 'support', 'settings'];

const PATH: Record<Section, string> = {
  home: '/admin',
  users: '/admin/users',
  content: '/admin/content',
  community: '/admin/community',
  billing: '/admin/billing',
  reports: '/admin/reports',
  messages: '/admin/messages',
  support: '/admin/support',
  settings: '/admin/settings',
};

const READY: Section[] = ['home', 'users', 'content', 'billing', 'community', 'reports', 'messages', 'support', 'settings'];

export function AdminShell({ section, title, children }: { section: Section; title: string; children: ReactNode }) {
  const c = useAdminCopy();
  const [open, setOpen] = useState(false);

  const nav = (
    <ul className="m-0 grid list-none grid-cols-2 gap-1 p-0 lg:flex lg:flex-col lg:gap-0.5">
      {ORDER.map((key) => {
        const ready = READY.includes(key);
        const label = c.nav[key];
        const active = key === section;
        const base = 'flex min-h-9 items-center gap-2 whitespace-nowrap rounded-[8px] px-2.5 text-[11px] lg:min-h-10 lg:px-3 lg:text-[11.5px]';
        if (!ready) {
          return (
            <li key={key}>
              <span className={base + ' text-ink3/70'} aria-disabled="true">
                {label}
              </span>
            </li>
          );
        }
        return (
          <li key={key}>
            <NavLink
              to={PATH[key]}
              end
              className={base + (active ? ' bg-gold/[0.1] font-bold text-goldBright' : ' text-ink2 hover:bg-surface2')}
            >
              <span className={'h-1.5 w-1.5 flex-none rounded-full ' + (active ? 'bg-goldBright' : 'bg-line')} />
              {label}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-3 lg:px-5">
          <Link to="/" className="flex items-center gap-2 text-ink no-underline">
            <span className="font-en text-[13px] font-black tracking-[0.14em]">LUXA</span>
            <span className="rounded-full border border-gold/45 px-2 py-0.5 text-[9.5px] font-semibold text-goldBright">
              {c.brand}
            </span>
          </Link>
          <label className="ms-auto hidden max-w-[320px] flex-1 items-center gap-2 rounded-[9px] border border-line bg-surface2 px-2.5 md:flex">
            <input
              type="search"
              placeholder={c.top.search}
              aria-label={c.top.search}
              className="h-9 min-w-0 flex-1 bg-transparent text-[11.5px] text-ink outline-none placeholder:text-ink3"
            />
          </label>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={c.menu}
            className="ms-auto grid h-8 w-8 place-items-center rounded-full border border-line bg-surface2 text-ink2 lg:hidden"
          >
            <span className="flex flex-col gap-[3px]">
              <span className="h-[1.5px] w-3.5 rounded bg-current" />
              <span className="h-[1.5px] w-3.5 rounded bg-current" />
              <span className="h-[1.5px] w-3.5 rounded bg-current" />
            </span>
          </button>
          <span className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface2 text-[10px] font-bold text-ink2">
              م
            </span>
          </span>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-3 py-3 lg:flex-row lg:gap-5 lg:px-5 lg:py-5">
        <aside className="hidden w-full lg:block lg:w-[240px] lg:flex-none">
          <div className="rounded-[12px] border border-line bg-surface p-2 lg:sticky lg:top-[72px]">{nav}</div>
        </aside>

        <main className="order-1 min-w-0 flex-1 lg:order-2">
          <div className="flex h-11 items-center gap-2">
            <Link to="/" className="flex items-center gap-1 text-[11px] text-ink3 no-underline hover:text-ink2">
              {c.back}
            </Link>
            <h1 className="m-0 min-w-0 truncate text-title font-bold text-ink">{title}</h1>
          </div>
          {children}
        </main>
      </div>

      <p className="mx-auto m-0 max-w-[1280px] px-3 pb-6 text-[10px] leading-[1.8] text-ink3 lg:px-5">{c.mockNote}</p>

      {/* The small-screen drawer: the same nine sections, opened from the top bar. */}
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label={c.back}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-bg/70 backdrop-blur-sm"
          />
          <div className="absolute inset-y-0 start-0 flex w-[76%] max-w-[300px] flex-col gap-1 border-e border-line bg-surface p-3">
            <span className="mb-1 px-1 text-[11px] font-bold text-goldBright">{c.brand}</span>
            {ORDER.map((key) => {
              const ready = READY.includes(key);
              const label = c.nav[key];
              const active = key === section;
              return ready ? (
                <NavLink
                  key={key}
                  to={PATH[key]}
                  end
                  onClick={() => setOpen(false)}
                  className={
                    'flex min-h-10 items-center rounded-[8px] px-3 text-[12px] no-underline ' +
                    (active ? 'bg-gold/[0.1] font-bold text-goldBright' : 'text-ink2')
                  }
                >
                  {label}
                </NavLink>
              ) : (
                <span key={key} className="flex min-h-10 items-center rounded-[8px] px-3 text-[12px] text-ink3/70">
                  {label}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
