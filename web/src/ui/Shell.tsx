import { Link, useLocation } from 'react-router-dom';
import { Icon, type IconName } from './icons';
import { Brand } from './Brand';
import { AuroraBackground } from './AuroraBackground';
import { app, nav, side } from '../content/strings';

/* The shell every signed-in screen sits in: top bar, page area, and the two columns the desktop mockups add.
   Mobile draws a bottom tab bar; desktop draws the nav column on the start side and the side column on the end.
   Gold rule: the avatar frame, the active nav item and one primary per screen. The header carries no second gold mark. */

const ICONS: Record<string, IconName> = {
  الرئيسية: 'home',
  الدروس: 'book',
  التدريب: 'sparkle',
  النقاط: 'star',
  المجتمع: 'users',
  الألعاب: 'gamepad',
  الرسائل: 'message',
  'الملف الشخصي': 'user',
  الإشعارات: 'bell',
  'تعلّم': 'book',
};

const icon = (label: string): IconName => ICONS[label] ?? 'home';
const isOn = (path: string, to: string) => (to === '/' ? path === '/' : path === to || path.startsWith(to + '/'));

export function TopBar() {
  return (
    <header className="sticky top-0 z-40 flex h-topbar items-center gap-2.5 border-b border-line bg-bg px-3.5 lg:h-[72px] lg:px-6">
      <div className="flex-none">
        <Brand />
      </div>

      <Link
        to="/search"
        className="flex h-[38px] min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-surface3 px-3 text-sm2 text-ink3 lg:mx-auto lg:max-w-[520px]"
      >
        <Icon name="search" size={16} />
        <span className="truncate">{app.search}</span>
        <kbd className="ms-auto hidden rounded-[5px] border border-line px-1.5 py-px font-en text-[10px] text-ink3 lg:inline-block">⌘K</kbd>
      </Link>

      <Link
        to="/profile"
        aria-label={app.account}
        className="grid h-[38px] w-[38px] flex-none place-items-center rounded-xl border border-gold/40 bg-[linear-gradient(165deg,#3a2f1c_0%,#241c10_100%)] font-ar text-[15px] font-semibold text-goldBright"
      >
        م
      </Link>
      <Link to="/notifications" className="icon-btn flex-none lg:hidden" aria-label={app.notifications}>
        <Icon name="bell" />
      </Link>
    </header>
  );
}

export function PageHead({ title, eyebrow, aside }: { title: string; eyebrow: string; aside?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 pb-3.5 pt-4 lg:pt-0">
      <h1 className="m-0 text-title font-bold">{title}</h1>
      <div className="flex items-center gap-2.5">
        {aside}
        <span dir="ltr" className="whitespace-nowrap font-en text-eyebrow uppercase text-gold">
          {eyebrow}
        </span>
      </div>
    </div>
  );
}

export function TabBar({ path }: { path: string }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 grid h-tabbar grid-cols-6 items-center border-t border-line bg-[#0f0f11] pb-[env(safe-area-inset-bottom)] lg:hidden"
      aria-label="التنقّل"
    >
      {nav.tabs.map((t) => {
        const on = isOn(path, t.to);
        return (
          <Link
            key={t.to}
            to={t.to}
            aria-current={on ? 'page' : undefined}
            className={'relative flex flex-col items-center gap-1.5 pt-1.5 text-[10.5px] [&_svg]:h-[22px] [&_svg]:w-[22px] ' + (on ? 'text-gold' : 'text-ink3')}
          >
            {on ? <span className="absolute top-0 h-[3px] w-[26px] rounded-full bg-gold" /> : null}
            <Icon name={icon(t.label)} />
            <span>{t.label}</span>
          </Link>
        );
      })}
      <button type="button" className="flex flex-col items-center gap-1.5 pt-1.5 text-[10.5px] text-ink3">
        <span className="grid h-[22px] place-items-center text-[20px] leading-none tracking-[2px]">•••</span>
        <span>{nav.more}</span>
      </button>
    </nav>
  );
}

function PlusCard() {
  return (
    <Link to="/subscription" className="flex items-center gap-2.5 rounded-lg border border-lineWarm bg-surface px-3.5 py-3">
      <span className="grid h-[26px] w-[26px] place-items-center rounded-full border border-gold/40 text-[13px] font-bold text-goldBright">✦</span>
      <span>
        <b className="block text-sm2">{nav.plus.title}</b>
        <small className="block text-[10px] text-ink3">{nav.plus.sub}</small>
      </span>
      <span className="ms-auto text-ink3" aria-hidden="true">↗</span>
    </Link>
  );
}

export function SideNav({ path }: { path: string }) {
  return (
    <aside className="sticky top-[96px] hidden flex-col gap-[18px] lg:flex">
      <nav className="flex flex-col gap-[18px]" aria-label="التنقّل">
        {nav.groups.map((g) => (
          <div key={g.title} className="flex flex-col gap-1">
            <span className="px-3 pb-1 text-[11px] text-ink3">{g.title}</span>
            {g.items.map((it) => {
              const on = isOn(path, it.to);
              return (
                <Link
                  key={it.to}
                  to={it.to}
                  aria-current={on ? 'page' : undefined}
                  className={
                    'flex h-11 items-center gap-3 rounded-md border px-3.5 text-base2 font-semibold [&_svg]:h-5 [&_svg]:w-5 ' +
                    (on
                      ? 'border-gold/40 bg-[linear-gradient(90deg,rgba(216,177,94,0.12),rgba(216,177,94,0.03))] text-goldBright'
                      : 'border-transparent text-ink2')
                  }
                >
                  <Icon name={icon(it.label)} />
                  <span>{it.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <PlusCard />
    </aside>
  );
}

export function SideColumn() {
  return (
    <aside className="sticky top-[96px] hidden flex-col gap-4 lg:flex">
      <section className="card-warm p-3.5">
        <span dir="ltr" className="font-en text-[9px] font-bold uppercase tracking-[0.16em] text-gold">
          {side.learningKicker}
        </span>
        <h2 className="mb-1.5 mt-2 text-base2 font-bold">{side.learningTitle}</h2>
        <p className="mb-3 text-meta leading-[1.8] text-ink3">{side.learningText}</p>
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-surface2">
          <i className="block h-full w-[62%] rounded-full bg-goldgrad" />
        </div>
        <Link
          to="/learn"
          className="flex h-[38px] items-center justify-between rounded-[10px] border border-gold/40 bg-gold/[0.08] px-3.5 text-sm2 font-semibold text-goldBright"
        >
          <span>{side.learningCta}</span>
          <span aria-hidden="true">↗</span>
        </Link>
      </section>

      <section className="card-warm p-3.5">
        <div className="mb-1 flex items-center justify-between">
          <b className="text-sm2">{side.discover}</b>
          <span className="text-gold" aria-hidden="true">✦</span>
        </div>
        {side.discoverRows.map((r, i) => (
          <Link key={r.title} to={r.to} className={'flex items-center gap-2.5 py-2 [&_svg]:h-4 [&_svg]:w-4 ' + (i ? 'border-t border-line' : '')}>
            <span className="grid h-[30px] w-[30px] place-items-center rounded-[10px] bg-surface2 text-ink2">
              <Icon name={icon(r.title)} />
            </span>
            <span>
              <b className="block text-sm2">{r.title}</b>
              <small className="block text-[10px] text-ink3">{r.sub}</small>
            </span>
            <span className="ms-auto text-ink3" aria-hidden="true">↗</span>
          </Link>
        ))}
      </section>

      <p className="px-1 text-[11px] leading-[1.9] text-ink3">{side.note}</p>
      <PlusCard />
    </aside>
  );
}

/** The signed-in shell. `bare` drops the side columns for auth and landing screens, which are drawn on their own. */
export function Shell({ children, path, bare = false }: { children: React.ReactNode; path: string; bare?: boolean }) {
  const loc = useLocation();
  const p = path || loc.pathname;
  return (
    <div className="relative min-h-screen bg-page">
      <AuroraBackground />
      <TopBar />
      <div
        className={
          'relative z-10 mx-auto lg:grid lg:max-w-shell lg:items-start lg:gap-6 lg:px-6 lg:pb-12 lg:pt-6 ' +
          (bare ? 'block' : 'lg:grid-cols-[252px_minmax(0,620px)_248px]')
        }
      >
        {bare ? null : <SideNav path={p} />}
        <main className="px-page pb-[104px] lg:px-0 lg:pb-0">{children}</main>
        {bare ? null : <SideColumn />}
      </div>
      <TabBar path={p} />
    </div>
  );
}
