import { createContext, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from './icons';
import { useI18n } from '../i18n';

/* The links that hold the app together under the frame. The shell carries the top bar and the two desktop
   columns, but the phone layout drops those columns, so every screen ends with a card of real destinations and
   the pages that belong to one area carry a row of tabs to each other. The card is titled with the app's own
   "more" label, which keeps it apart from the "discover LUXA" card in the desktop column, and the word for going
   back is the one the member page already uses, so a screen wired here adds no new copy. */

export function BackLink({ to, label }: { to: string; label?: string }) {
  const { t } = useI18n();
  return (
    <Link to={to} className="flex min-h-6 items-center gap-1.5 self-start text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">
      <span aria-hidden="true">→</span>
      {label ?? t.memberProfile.back}
    </Link>
  );
}

export type NextLink = { to: string; icon: IconName; label: string };

/* The card is no longer drawn where a screen happens to end. A screen hands its rows to the shell, which draws
   them in a column: the desktop side column beside the content, and on a phone the top of the page under the bar,
   so the list is never the last thing at the foot of a long scroll. */
const MoreCtx = createContext<{ rows: NextLink[]; set: (rows: NextLink[]) => void }>({ rows: [], set: () => {} });

export function MoreProvider({ children }: { children: React.ReactNode }) {
  const [rows, set] = useState<NextLink[]>([]);
  return <MoreCtx.Provider value={{ rows, set }}>{children}</MoreCtx.Provider>;
}

export function NextSteps({ rows }: { rows: NextLink[] }) {
  const { set } = useContext(MoreCtx);
  const key = rows.map((r) => r.to).join('|');
  useEffect(() => {
    set(rows);
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [key]);
  /* Cleared once, when the screen that published the rows goes away. The setter comes from the shell and is the
     same function for the life of the app, so re-running this on its identity would only clear rows mid-screen. */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => set([]), []);
  return null;
}

export function MoreRows({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const { rows } = useContext(MoreCtx);
  if (rows.length === 0) return null;
  return (
    <section className={'rounded-[12px] border border-lineWarm bg-surface ' + (compact ? 'p-2.5' : 'mt-3 p-3.5')}>
      <div className="mb-1 flex items-center justify-between">
        <b className="text-sm2">{t.nav.more}</b>
        <span className="text-gold" aria-hidden="true">✦</span>
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {rows.map((r, i) => (
          <li key={r.to} className={i ? 'border-t border-line' : ''}>
            <Link to={r.to} className={'flex items-center gap-2.5 [&_svg]:h-4 [&_svg]:w-4 ' + (compact ? 'py-1.5' : 'py-2')}>
              <span
                className={
                  'grid flex-none place-items-center rounded-[10px] bg-surface2 text-ink2 ' +
                  (compact ? 'h-[26px] w-[26px]' : 'h-[30px] w-[30px]')
                }
              >
                <Icon name={r.icon} />
              </span>
              <b className="min-w-0 flex-1 truncate text-sm2">{r.label}</b>
              <span className="flex-none text-ink3" aria-hidden="true">↗</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* The screens that belong to one account area: settings, two-step, devices, data, orders and the subscription.
   They sit under the profile tab, so the row is how you move between them without going back through the profile. */
export function SettingsTabs({ path }: { path: string }) {
  const { t } = useI18n();
  const rows = [
    { to: '/settings', label: t.profile.settings.title },
    { to: '/security', label: t.security.title },
    { to: '/sessions', label: t.sessions.title },
    { to: '/your-data', label: t.yourData.title },
    { to: '/orders', label: t.orders.title },
    { to: '/subscription', label: t.subscription.title },
  ];
  return (
    <nav aria-label={t.nav.aria} className="flex flex-wrap gap-1.5">
      {rows.map((r) => {
        const on = path === r.to;
        return (
          <Link
            key={r.to}
            to={r.to}
            aria-current={on ? 'page' : undefined}
            className={
              'flex h-8 items-center whitespace-nowrap rounded-full border px-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
              (on ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line bg-surface2 text-ink2')
            }
          >
            {r.label}
          </Link>
        );
      })}
    </nav>
  );
}
