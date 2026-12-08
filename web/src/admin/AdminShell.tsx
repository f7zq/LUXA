import { Link, NavLink } from 'react-router-dom';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAdminCopy, type AdminCopy } from './copy';
import { adminApi, staffRole } from './api';
import { ROLE_SECTIONS, canSee } from './roles';
import { useStore } from '../store';
import { useNavigate } from 'react-router-dom';
import { Brand } from '../ui/Brand';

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
  const { s, setStress } = useStore();
  const [open, setOpen] = useState(false);
  const go = useNavigate();
  /* The global search: one index built from the services layer the first time the box is used, then filtered as
     the admin types. Picking a row goes to the page that owns it. */
  const [q, setQ] = useState('');
  const [index, setIndex] = useState<{ label: string; kind: 'user' | 'lesson' | 'ticket' | 'section'; to: string }[] | null>(null);

  useEffect(() => {
    if (index === null && q.trim().length > 0) {
      void Promise.all([adminApi.users(), adminApi.lessons(), adminApi.tickets(), adminApi.sections()]).then(([us, ls, ts, ss]) =>
        setIndex([
          ...us.map((u) => ({ label: u.name, kind: 'user' as const, to: '/admin/users/' + u.id })),
          ...ls.map((l) => ({ label: l.title, kind: 'lesson' as const, to: '/admin/content' })),
          ...ts.map((t) => ({ label: t.subject, kind: 'ticket' as const, to: '/admin/support' })),
          ...ss.map((s2) => ({ label: s2.name, kind: 'section' as const, to: '/admin/community' })),
        ]),
      );
    }
  }, [q, index]);

  const hits = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term === '' || index === null) return [];
    return index.filter((row) => row.label.toLowerCase().includes(term)).slice(0, 8);
  }, [q, index]);

  /* الدور يحدد ما يظهر في القائمة: لا دور واحد يرى كل شيء. */
  const role = staffRole(s.role);
  const nav = (
    <ul className="m-0 grid list-none grid-cols-2 gap-1 p-0 lg:flex lg:flex-col lg:gap-0.5">
      {ORDER.filter((key) => canSee(role, key)).map((key) => {
        const ready = READY.includes(key);
        const label = c.nav[key];
        const active = key === section;
        const base = 'flex min-h-9 items-center gap-2 whitespace-nowrap rounded-[8px] px-2.5 text-[calc(11px*var(--ui-scale,1))] lg:min-h-10 lg:px-3 lg:text-[calc(11.5px*var(--ui-scale,1))]';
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
          {/* the same lockup as every other header: the mark and the wordmark come from one component, so a
              header variant cannot end up with the wordmark alone */}
          <span className="flex items-center gap-2 text-ink">
            <Brand />
            <span className="rounded-full border border-gold/45 px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-goldBright">
              {c.brand}
            </span>
            {/* علامة ظاهرة في كل شاشة إدارية: ما تراه معاينة، لا لوحة متصلة بخادم. */}
            <span className="rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
              {c.preview}
            </span>
          </span>
          <div className="relative ms-auto hidden max-w-[320px] flex-1 md:block">
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={c.top.search}
              aria-label={c.top.search}
              className="h-9 w-full min-w-0 rounded-[9px] border border-line bg-surface2 px-2.5 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3 focus:border-gold/60"
            />
            {q.trim() === '' ? null : (
              <div className="absolute inset-x-0 top-10 z-40 overflow-hidden rounded-[10px] border border-line bg-surface shadow-pop">
                {hits.length === 0 ? (
                  <p className="m-0 px-3 py-2.5 text-[calc(11px*var(--ui-scale,1))] text-ink3">{index === null ? c.loading : c.top.noHits}</p>
                ) : (
                  <ul className="m-0 flex list-none flex-col p-0">
                    {hits.map((row) => (
                      <li key={row.kind + row.to + row.label}>
                        <button
                          type="button"
                          onClick={() => {
                            setQ('');
                            go(row.to);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-start hover:bg-surface2"
                        >
                          <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{row.label}</span>
                          <span className="flex-none rounded-full border border-line px-1.5 py-0.5 text-[calc(9px*var(--ui-scale,1))] text-ink3">
                            {c.top.kinds[row.kind]}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={c.menu}
            className="ms-auto grid h-8 w-8 hit44 place-items-center rounded-full border border-line bg-surface2 text-ink2 lg:hidden"
          >
            <span className="flex flex-col gap-[3px]">
              <span className="h-[1.5px] w-3.5 rounded bg-current" />
              <span className="h-[1.5px] w-3.5 rounded bg-current" />
              <span className="h-[1.5px] w-3.5 rounded bg-current" />
            </span>
          </button>
          <span className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface2 text-[calc(10px*var(--ui-scale,1))] font-bold text-ink2">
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
          {/* The heavy mode is a state of the whole site, so the panel says so on every screen it is in, and the way
              back to normal is here as well as on the home screen: a frozen feed is exactly when it is needed. */}
          {s.stress ? (
            <div className="mb-2 flex flex-wrap items-center gap-2 rounded-[9px] border border-gold/45 bg-gold/[0.08] px-3 py-2">
              <span className="min-w-0 flex-1 text-[calc(10.5px*var(--ui-scale,1))] font-semibold leading-[1.85] text-ink2">{c.stress.banner}</span>
              <button
                type="button"
                onClick={() => setStress(false)}
                className="flex-none rounded-full border border-gold/50 px-2.5 py-1 text-[calc(10px*var(--ui-scale,1))] font-bold text-goldBright"
              >
                {c.stress.clear}
              </button>
            </div>
          ) : null}
          <div className="flex h-11 items-center gap-2">
            <Link to="/" className="hit44 flex min-h-6 min-w-6 items-center gap-1 text-[calc(11px*var(--ui-scale,1))] text-ink3 no-underline hover:text-ink2">
              {c.back}
            </Link>
            <h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{title}</h1>
          </div>
          {canSee(role, section) ? (
            children
          ) : (
            <section className="card flex flex-col gap-2 p-4">
              <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{c.noAccess.title}</b>
              <span className="text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink2">
                {c.noAccess.body
                  .replace('{r}', role ? c.users.roles[role] : '')
                  .replace('{list}', ROLE_SECTIONS[role ?? 'moderator'].map((k) => c.nav[k]).join('، '))}
              </span>
            </section>
          )}
        </main>
      </div>

      <p className="mx-auto m-0 max-w-[1280px] px-3 pb-6 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3 lg:px-5">{c.mockNote}</p>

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
            <span className="mb-1 px-1 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldBright">{c.brand}</span>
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
                    'flex min-h-10 items-center rounded-[8px] px-3 text-[calc(12px*var(--ui-scale,1))] no-underline ' +
                    (active ? 'bg-gold/[0.1] font-bold text-goldBright' : 'text-ink2')
                  }
                >
                  {label}
                </NavLink>
              ) : (
                <span key={key} className="flex min-h-10 items-center rounded-[8px] px-3 text-[calc(12px*var(--ui-scale,1))] text-ink3/70">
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
