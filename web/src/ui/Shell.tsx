import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './icons';
import { Brand } from './Brand';
import { AccountMenu } from './AccountCard';
import { useI18n } from '../i18n';
import { num } from '../lib/numbers';
import { MoreProvider, MoreRows } from './ScreenLinks';
import { NotifyHost } from './NotifyHost';
import { useStore } from '../store';
import { isAdmin } from '../lib/roles';
import { members } from '../content/members';
import { wordRows } from '../lib/searchIndex';
import { useFocusTrap } from './FocusTrap';
import { LearningLine } from './LiveNumbers';
import { stripHandle } from '../lib/mentions';

/* The shell every signed-in screen sits in: top bar, page area, and the two columns the desktop mockups add.
   Mobile draws a bottom tab bar; desktop draws the nav column on the start side and the side column on the end.
   Gold rule: the avatar frame, the active nav item and one primary per screen. The header carries no second gold mark. */

const ICONS: Record<string, IconName> = {
  '/': 'home',
  '/learn': 'book',
  '/learn/train': 'pencil',
  '/practice': 'pencil',
  '/points': 'star',
  '/profile/achievements': 'star',
  '/communities': 'users',
  '/games': 'gamepad',
  '/messages': 'message',
  '/rooms': 'users',
  '/profile': 'user',
  '/settings': 'settings',
  '/profile/settings': 'settings',
  '/notifications': 'bell',
};

const icon = (to: string): IconName => ICONS[to] ?? 'home';

/* The nav list carries the mockup's own targets. Two of them name screens the approved set does not have:
   training lives on /practice and points live on the achievements screen, so the tab opens the screen that
   holds the thing it promises instead of landing on a page that is not there. */
const TARGET: Record<string, string> = { '/learn/train': '/practice' };
const target = (to: string): string => TARGET[to] ?? to;
/* Screens that live under a tab without sharing its route still light that tab up. */
const SECTION: Record<string, string> = {
  '/lesson': '/learn',
  '/unit/3': '/learn',
  '/lesson/new-word': '/learn',
  '/review': '/learn',
  '/flashcards': '/learn',
  '/speed': '/learn',
  '/questions': '/learn',
  '/mistakes': '/learn',
  '/placement': '/learn',
  '/level-test': '/learn',
  '/daily-assessment': '/learn',
  '/dictionary': '/learn',
  '/library': '/learn',
  '/library/story': '/learn',
  '/sessions': '/profile',
  '/security': '/profile',
  '/your-data': '/profile',
  '/orders': '/profile',
  '/subscription': '/profile',
  '/subscription/done': '/profile',
};

const isOn = (path: string, to: string) => {
  const p = SECTION[path] ?? path;
  return to === '/' ? p === '/' : p === to || p.startsWith(to + '/');
};

/* The field in the bar. It is a real field: typing shows results grouped by kind in place, and Enter carries the
   word into the search page. Below the desktop width the bar keeps its icon, because a field that size would eat
   the row. */
function BarSearch() {
  const { t, lang } = useI18n();
  const d = t.barSearch;
  const nav = useNavigate();
  const { rememberSearch, s } = useStore();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const field = useRef<HTMLInputElement | null>(null);

  /* الاختصار يعمل من أي شاشة ولو القائمة مقفولة: كان مربوطًا بعد فتحها، فلم يكن يفتحها.
     النقر خارجها يخصّها وحدها، فيبقى مربوطًا بحالة الفتح. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
        field.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const term = q.trim().toLowerCase();
  const people = term
    ? members
        .map((m) => ({ handle: m.handle, name: t.members[m.key].name, initials: t.members[m.key].initials }))
        .filter((m) => m.name.toLowerCase().includes(term) || m.handle.toLowerCase().includes(term))
        .slice(0, 4)
    : [];
  const rows = term
    ? wordRows([...s.wordsLearned, ...s.wordsSaved, ...s.wordsSkipped]).filter((r) =>
        [r.term, r.gloss, r.en.term, r.en.gloss, r.kw].join(' ').toLowerCase().includes(term),
      ).slice(0, 6)
    : [];
  const groups: { key: string; label: string; rows: typeof rows }[] = [
    { key: 'word', label: d.words, rows: rows.filter((r) => r.kind === 'word') },
    { key: 'lesson', label: d.lessons, rows: rows.filter((r) => r.kind === 'lesson') },
    { key: 'library', label: d.library, rows: rows.filter((r) => r.kind === 'library') },
  ].filter((g) => g.rows.length > 0);
  const any = people.length > 0 || groups.length > 0;

  const go = (to: string) => {
    if (q.trim()) rememberSearch(q.trim());
    setOpen(false);
    nav(to);
  };

  return (
    <>
      {/* the phone keeps the icon: the bar has no room for a field */}
      <Link
        to="/search"
        aria-label={t.app.search}
        className="order-1 grid h-10 w-10 hit44 flex-none place-items-center rounded-[13px] border border-line bg-surface2 text-ink2 transition-colors hover:bg-surface3 active:bg-surface3 lg:hidden"
      >
        <Icon name="search" size={18} />
      </Link>
      <div ref={box} className="relative order-1 hidden lg:mx-auto lg:block lg:h-[44px] lg:max-w-[520px] lg:flex-1">
        <div onClick={() => field.current?.focus()} className="flex h-[44px] cursor-text items-center gap-2 rounded-full border border-line bg-surface3 px-3">
          <span className="flex-none text-ink3">
            <Icon name="search" size={18} />
          </span>
          <input
            ref={field}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                go('/search?q=' + encodeURIComponent(q.trim()));
              }
            }}
            placeholder={d.placeholder}
            aria-label={d.label}
            className="h-full min-w-0 flex-1 bg-transparent text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3/70"
          />
          {q ? (
            <button
              type="button"
              aria-label={t.searchPage.clear}
              onClick={() => {
                setQ('');
                field.current?.focus();
              }}
              className="flex-none text-ink3"
            >
              <Icon name="close" size={12} />
            </button>
          ) : (
            <kbd dir="ltr" className="flex-none rounded-[5px] border border-line px-1.5 py-px font-en text-[calc(10px*var(--ui-scale,1))] text-ink3">⌘K</kbd>
          )}
        </div>
        {open && term ? (
          <div className="absolute inset-x-0 top-full z-50 mt-1.5 max-h-[420px] overflow-y-auto rounded-[10px] border border-line bg-surface p-1.5 shadow-pop">
            {people.length > 0 ? (
              <div className="mb-1">
                <span className="block px-2 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">{d.people}</span>
                {people.map((m) => (
                  <button
                    key={stripHandle(m.handle)}
                    type="button"
                    onClick={() => go('/u/' + m.handle)}
                    className="flex w-full items-center gap-2 rounded-[8px] px-2 py-1.5 text-start hover:bg-surface3"
                  >
                    <span className="grid h-6 w-6 flex-none place-items-center rounded-full border border-line bg-surface3 text-[calc(9px*var(--ui-scale,1))] font-bold text-goldBright">
                      {m.initials}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink">{m.name}</span>
                    <bdi dir="ltr" className="flex-none font-en text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                      {stripHandle(m.handle)}
                    </bdi>
                  </button>
                ))}
              </div>
            ) : null}
            {groups.map((g) => (
              <div key={g.key} className="mb-1">
                <span className="block px-2 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">{g.label}</span>
                {g.rows.map((r) => (
                  <button
                    key={r.term}
                    type="button"
                    onClick={() => go(r.to)}
                    className="flex w-full items-baseline gap-2 rounded-[8px] px-2 py-1.5 text-start hover:bg-surface3"
                  >
                    <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink">
                      {lang === 'ar' ? r.term : r.en.term}
                    </span>
                    <span className="flex-none truncate text-[calc(10px*var(--ui-scale,1))] text-ink3">
                      {lang === 'ar' ? r.gloss : r.en.gloss}
                    </span>
                  </button>
                ))}
              </div>
            ))}
            {any ? (
              <button
                type="button"
                onClick={() => go('/search?q=' + encodeURIComponent(q.trim()))}
                className="mt-0.5 flex w-full items-center justify-between rounded-[8px] border-t border-line px-2 py-2 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
              >
                <span>{d.all}</span>
                <span aria-hidden="true">↗</span>
              </button>
            ) : (
              <p className="m-0 px-2 py-3 text-center text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.none}</p>
            )}
          </div>
        ) : null}
      </div>
    </>
  );
}

export function TopBar() {
  const { t } = useI18n();
  const { s } = useStore();
  /* the search screen draws the field the reader types in, so the bar keeps its own search control off that
     screen instead of stacking a second, dead one above it. The control's own box stays behind as an empty slot,
     because it is what holds the two marks at the far edge: without it the account and messages jump across the
     bar on that one screen. Every screen therefore draws the same bar, with the same height and inset. */
  const here = useLocation().pathname;
  /* the mark for the screen you are on is lit, the way a pressed control reads: same capsule, gold edge and
     gold glyph, so the row never grows a second shape. */
  const onNotif = here === '/notifications';
  const unread = s.stress ? t.notifications.items.filter((n) => n.unread && !s.notifRead.includes(n.id)).length : 0;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg">
      <div
        className={
          'mx-auto flex h-topbar items-center gap-2 px-4 lg:h-[68px] lg:max-w-none lg:px-6 xl:px-8'
        }
      >
      <div className="flex-none">
        <Brand />
      </div>

      {/* The three sit in one group flush with the bar's edge, at the same inset as the logo. The approved
          mockup puts notifications nearest the edge, then the account, then search innermost; the writing
          direction mirrors the group, so the order classes give that shape in Arabic and English alike without
          a second set of rules. At lg the group dissolves into the row, so the search field centres between the
          brand and the account as the desktop mockup draws it. */}
      <div className="ms-auto flex items-center gap-2 lg:contents">
        {/* A member sees their account and their notifications; a visitor sees the two ways in, so the site can be
            read first and the account made after. The sign-in link waits for a wide phone to keep the bar on one
            line at 320, and the sign-up button is the one gold mark the bar carries. */}
        {s.signedIn ? (
          <>
            <AccountMenu />
            {/* Private messages sit beside the account so they are one tap away from any screen. The phone
                bar already carries الرسائل in its tabs, so this one only draws from lg up and never doubles it. */}
            <Link
              to="/messages"
              aria-label={t.app.messages}
              className="order-2 hidden h-10 w-10 hit44 flex-none place-items-center rounded-[13px] border border-line bg-surface2 text-ink2 transition-colors hover:bg-surface3 active:bg-surface3 lg:order-2 lg:grid"
            >
              <Icon name="message" size={18} />
            </Link>
            <Link
              to="/notifications"
              aria-label={t.app.notifications}
              className={
                'order-3 relative grid h-10 w-10 hit44 flex-none place-items-center rounded-[13px] border transition-colors lg:hidden ' +
                (onNotif ? 'border-gold/50 bg-gold/[0.1] text-goldBright' : 'border-line bg-surface2 text-ink2 hover:bg-surface3 active:bg-surface3')
              }
            >
              <Icon name="bell" size={18} />
              {unread ? (
                <span className="absolute -top-0.5 end-0 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-gold px-[3px] font-en text-[calc(9px*var(--ui-scale,1))] font-bold text-goldInk">
                  {unread}
                </span>
              ) : null}
            </Link>
          </>
        ) : (
          <>
            <Link
              to="/login"
              className="order-2 hidden h-9 flex-none items-center rounded-full border border-line px-3.5 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2 sm:flex lg:order-3"
            >
              {t.landing.nav.login}
            </Link>
            <Link
              to="/register"
              className="order-3 flex h-9 flex-none items-center rounded-full bg-goldgrad px-3.5 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn lg:order-4"
            >
              {t.auth.register.title}
            </Link>
          </>
        )}
        <BarSearch />
        </div>
      </div>
    </header>
  );
}

export function PageHead({ title, aside }: { title: string; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5 pb-3.5 pt-4 lg:flex-row lg:items-end lg:justify-between lg:gap-3 lg:pt-0">
      <h1 className="m-0 text-title font-bold">{title}</h1>
      <div className="flex items-center gap-2.5">
        {aside}
      </div>
    </div>
  );
}

export function TabBar({ path }: { path: string }) {
  const { t } = useI18n();
  const { s } = useStore();
  const [open, setOpen] = useState(false);
  /* The "more" sheet covers the screen, so the keyboard stays inside it until it closes. */
  const trap = useFocusTrap(open, () => setOpen(false));
  /* The five tabs are the first five items of the same list the sidebar draws, so both bars carry the same
     icons in the same order; everything else sits behind More with those same icons. */
  const rest = t.nav.groups.flatMap((g) => g.items).filter((it) => !t.nav.tabs.some((tab) => target(tab.to) === target(it.to)));

  return (
    <>
      {open ? (
        <div ref={trap} className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label={t.nav.more}>
          <button type="button" aria-label={t.nav.more} onClick={() => setOpen(false)} className="absolute inset-0 bg-scrim/60" />
          <div className="absolute inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] rounded-t-2xl border-t border-line bg-bg p-2 pb-3">
            {rest.map((it) => {
              const on = isOn(path, target(it.to));
              return (
                <Link
                  key={it.to}
                  to={target(it.to)}
                  onClick={() => setOpen(false)}
                  aria-current={on ? 'page' : undefined}
                  className={
                    'flex h-12 items-center gap-3 rounded-lg px-3 text-base2 font-semibold [&_svg]:h-[22px] [&_svg]:w-[22px] ' +
                    (on ? 'bg-navActive text-goldBright' : 'text-ink2')
                  }
                >
                  <Icon name={icon(it.to)} />
                  <span>{it.label}</span>
                </Link>
              );
            })}
            {/* The control panel is the admin's own door on a phone too: it sits at the end of the More list. */}
            {isAdmin(s.profile.username) ? (
              <Link
                to="/admin"
                onClick={() => setOpen(false)}
                className="flex h-12 items-center gap-3 rounded-lg px-3 text-base2 font-semibold text-ink2 [&_svg]:h-[22px] [&_svg]:w-[22px]"
              >
                <Icon name="shield" />
                <span>{t.admin.title}</span>
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid min-h-tabbar grid-cols-6 items-center border-t border-line bg-tabbar pb-[calc(5px+env(safe-area-inset-bottom))] pt-1 lg:hidden"
        aria-label={t.nav.aria}
      >
        {t.nav.tabs.map((tab) => {
          const on = isOn(path, target(tab.to));
          return (
            <Link
              key={tab.to}
              to={target(tab.to)}
              aria-current={on ? 'page' : undefined}
              className={'hit44 relative flex flex-col items-center gap-1 pt-0.5 text-[calc(10px*var(--ui-scale,1))] leading-[1.35] tracking-[-0.01em] whitespace-nowrap [&_svg]:h-[22px] [&_svg]:w-[22px] ' + (on ? 'text-gold' : 'text-ink3')}
            >
              {on ? <span className="absolute top-0 h-[3px] w-[26px] rounded-full bg-gold" /> : null}
              <Icon name={icon(tab.to)} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={'hit44 relative flex flex-col items-center gap-1 pt-0.5 text-[calc(10px*var(--ui-scale,1))] leading-[1.35] tracking-[-0.01em] whitespace-nowrap [&_svg]:h-[22px] [&_svg]:w-[22px] ' + (open ? 'text-gold' : 'text-ink3')}
        >
          <Icon name="dots" />
          <span>{t.nav.more}</span>
        </button>
      </nav>
    </>
  );
}

function PlusCard() {
  const { t } = useI18n();
  return (
    <Link to="/subscription" className="flex items-center gap-2.5 rounded-lg border border-lineWarm bg-surface px-3.5 py-3">
      <span className="grid h-[26px] w-[26px] place-items-center rounded-full border border-gold/40 text-[calc(13px*var(--ui-scale,1))] font-bold text-goldBright">✦</span>
      <span>
        <b className="block text-sm2">{t.nav.plus.title}</b>
        <small className="block text-[calc(10px*var(--ui-scale,1))] text-ink3">{t.nav.plus.sub}</small>
      </span>
      <span className="ms-auto text-ink3" aria-hidden="true">↗</span>
    </Link>
  );
}

export function SideNav({ path, flush = false }: { path: string; flush?: boolean }) {
  const { t } = useI18n();
  const { s } = useStore();
  return (
    <aside
      className={
        'side-nav hidden flex-col gap-[18px] lg:flex ' +
        (flush
          ? 'relative h-full min-h-0 overflow-y-auto pe-1'
          : 'sticky top-[92px] h-[calc(100dvh-116px)] overflow-y-auto pb-2')
      }
    >
      <nav className="flex flex-col gap-[18px] lg:flex-1" aria-label={t.nav.aria}>
        {t.nav.groups.map((g) => (
          <div key={g.title} className="flex flex-col gap-1">
            <span className="px-3 pb-1 text-[calc(11px*var(--ui-scale,1))] text-ink3">{g.title}</span>
            {g.items.map((it) => {
              const on = isOn(path, target(it.to));
              return (
                <Link
                  key={it.to}
                  to={target(it.to)}
                  aria-current={on ? 'page' : undefined}
                  className={
                    'flex min-h-[44px] items-center gap-3 rounded-md border px-3.5 text-base2 font-semibold [&_svg]:h-5 [&_svg]:w-5 ' +
                    (on
                      ? 'border-gold/40 bg-navActive text-goldBright'
                      : 'border-transparent text-ink2')
                  }
                >
                  <Icon name={icon(it.to)} />
                  <span>{it.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <PlusCard />
      {/* the control panel is the admin's own door: it sits under the plus card and only that account draws it */}
      {isAdmin(s.profile.username) ? (
        <Link
          to="/admin"
          className="flex items-center gap-2.5 rounded-lg border border-line bg-surface px-3.5 py-3"
        >
          <span className="grid h-[26px] w-[26px] place-items-center rounded-full border border-line bg-surface2 text-ink2">
            <Icon name="shield" size={14} />
          </span>
          <span className="text-sm2 font-semibold text-ink2">{t.admin.title}</span>
          <span className="ms-auto text-ink3" aria-hidden="true">
            ↗
          </span>
        </Link>
      ) : null}
    </aside>
  );
}

export function SideColumn() {
  const { t, lang } = useI18n();
  const { s } = useStore();
  /* The bar is the reader's own progress: twelve lessons, and the number beside it says where they are. */
  const doneLessons = s.lessonsDone.length;
  const totalLessons = 12;
  const lessonPct = Math.min(100, Math.round((doneLessons / totalLessons) * 100));
  return (
    <aside className="sticky top-[92px] hidden h-[calc(100dvh-116px)] flex-col gap-4 overflow-y-auto pb-2 xl:flex">
      <section className="card-warm p-3.5">
        {/* the Arabic name leads and the English label rides under it: the interface reads in Arabic first */}
        <h2 className="m-0 text-base2 font-bold">{t.side.learningTitle}</h2>
        <span dir="ltr" className="mb-1.5 mt-1 block font-en text-[calc(8.5px*var(--ui-scale,1))] font-bold uppercase tracking-[0.16em] text-gold">
          {t.side.learningKicker}
        </span>
        <LearningLine />
        <div className="mb-1 h-1.5 overflow-hidden rounded-full bg-surface2">
          <i className="block h-full rounded-full bg-goldgrad" style={{ width: lessonPct + '%' }} />
        </div>
        <span className="mb-3 block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
          {doneLessons === 0
            ? t.side.learningNone
            : t.side.learningSteps.replace('{a}', num(doneLessons, lang)).replace('{b}', num(totalLessons, lang))}
        </span>
        <Link
          to="/learn"
          className="flex h-[38px] items-center justify-between rounded-[10px] border border-gold/40 bg-gold/[0.08] px-3.5 text-sm2 font-semibold text-goldBright"
        >
          <span>{t.side.learningCta}</span>
          <span aria-hidden="true">↗</span>
        </Link>
      </section>

      <section className="card-warm p-3.5">
        <div className="mb-1 flex items-center justify-between">
          <b className="text-sm2">{t.side.discover}</b>
          <span className="text-gold" aria-hidden="true">✦</span>
        </div>
        {t.side.discoverRows.map((r, i) => (
          <Link key={r.title} to={r.to} className={'flex items-center gap-2.5 py-2 [&_svg]:h-4 [&_svg]:w-4 ' + (i ? 'border-t border-line' : '')}>
            <span className="grid h-[30px] w-[30px] place-items-center rounded-[10px] bg-surface2 text-ink2">
              <Icon name={icon(r.to)} />
            </span>
            <span>
              <b className="block text-sm2">{r.title}</b>
              <small className="block text-[calc(10px*var(--ui-scale,1))] text-ink3">{r.sub}</small>
            </span>
            <span className="ms-auto text-ink3" aria-hidden="true">↗</span>
          </Link>
        ))}
      </section>

      {/* The "more" list the screen handed up: a column of rows beside the content rather than a card at its foot. */}
      <MoreRows />

      {/* The plus card lives in the navigation column, beside the account items; drawing it here as well put the
          same card on both sides of one screen. This column closes on the note. */}
      <p className="mt-auto px-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink3">{t.side.note}</p>
    </aside>
  );
}

/* A phone has no side column, so the "more" list belongs under the screen's own title, before its content. The
   title belongs to the screen, so the shell finds the block that carries it and drops a slot right after it; a
   screen with no title block falls back to the top of the page. One place decides this for every screen. */
function useMoreSlot(path: string) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const main = document.querySelector('main');
    if (!main) return;
    const host = document.createElement('div');
    host.setAttribute('data-more-slot', 'mobile');
    /* the list belongs to the phone; on desktop the side column carries it, and an empty grid item would
       push the next block onto a new row */
    /* the list is a block of its own at the foot of the screen, so it carries the same gap the screen's own
       blocks use: without it the card sat flush against whatever block ended the page */
    host.className = 'lg:hidden mt-3.5';
    /* the phone gets the card after the screen's own content, never in front of it: a card above the first block
       made the reader scroll past a menu before reaching the page they asked for */
    main.appendChild(host);
    setSlot(host);
    return () => {
      host.remove();
      setSlot(null);
    };
  }, [path]);
  return slot;
}

/** The signed-in shell. `bare` drops the side columns for auth and landing screens, which are drawn on their own. */
export function Shell({
  children,
  path,
  bare = false,
  panes = false,
  head,
}: {
  children: React.ReactNode;
  path: string;
  bare?: boolean;
  /* `panes` hands the whole content area to the screen and stops the page itself from scrolling: the middle
     column takes the width the side column would have used, and whatever the screen puts inside scrolls in its
     own box. The messages screen is the one that needs it. */
  panes?: boolean;
  /* `head` puts the screen's own title row on the same line as the back pill, so the head of the page is one row
     instead of two stacked ones and the content below does not move down. */
  head?: React.ReactNode;
}) {
  const loc = useLocation();
  const nav = useNavigate();
  const { t } = useI18n();
  const p = path || loc.pathname;
  /* every inner screen gets the same way out, at the head of the middle column: the browser's own history when
     there is one, and the home screen when the reader landed on the address directly */
  const goBack = () => (loc.key === 'default' ? nav('/') : nav(-1));
  const showBack = !bare && !panes && p !== '/' && p !== '';
  const moreSlot = useMoreSlot(p);
  return (
    <MoreProvider>
    <div className={'min-h-screen bg-page' + (panes && !bare ? ' lg:flex lg:h-screen lg:flex-col lg:overflow-hidden' : '')}>
      <TopBar />
      <div
        className={
          'mx-auto w-full ' +
          /* The two sidebars hug the screen edges with a 24px inset and keep a fixed 240/260px width. The middle column
             is a fixed 704px at every desktop width, so it never grows with the window: the extra space lands in the
             two gaps beside it and the column stays where the reader last saw it. */
          (bare
            ? 'block'
            : panes
              ? 'lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6 lg:overflow-hidden lg:px-6 lg:pt-6 lg:w-full min-[1440px]:grid-cols-[260px_minmax(0,1fr)] '
              : 'lg:grid lg:items-start lg:gap-6 lg:px-6 lg:pb-12 lg:pt-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:justify-between lg:w-full xl:grid-cols-[240px_704px_240px] min-[1440px]:grid-cols-[260px_704px_260px] ')
        }
      >
        {bare ? null : <SideNav path={p} flush={panes} />}
        <main className={'px-page pt-3 pb-[calc(96px+env(safe-area-inset-bottom))] lg:px-0 lg:pt-0 lg:pb-0' + (panes ? ' lg:h-full lg:min-h-0 lg:overflow-hidden' : '') + (panes && head ? ' lg:flex lg:flex-col' : '')}>
          {head ? (
            <div className={'flex items-center gap-3 pb-3' + (panes ? ' lg:flex-none' : '')}>
              {showBack ? (
                <button
                  type="button"
                  onClick={goBack}
                  className="inline-flex h-8 flex-none items-center gap-1.5 rounded-full border border-gold/40 bg-gold/[0.09] px-3 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright"
                >
                  <span className="back-chevron">
                    <Icon name="chevron" size={12} />
                  </span>
                  {t.app.back}
                </button>
              ) : null}
              {head}
            </div>
          ) : showBack ? (
            <div className="pb-3">
              <button
                type="button"
                onClick={goBack}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-gold/40 bg-gold/[0.09] px-3 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright"
              >
                <span className="back-chevron">
                  <Icon name="chevron" size={12} />
                </span>
                {t.app.back}
              </button>
            </div>
          ) : null}
          {panes && head ? <div className="flex min-h-0 flex-1 flex-col">{children}</div> : children}
          {moreSlot ? createPortal(<MoreRows compact />, moreSlot) : null}
        </main>
        {bare || panes ? null : <SideColumn />}
      </div>
      <TabBar path={p} />
      <NotifyHost />
    </div>
    </MoreProvider>
  );
}
