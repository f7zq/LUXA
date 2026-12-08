import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './icons';
import { UserAvatar } from './UserAvatar';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { HANDLE_PREFIX } from '../accountCrypto';
import { imgFailed } from './img';
import { stripHandle } from '../lib/mentions';
import { smallCount, smallOrdinal } from '../lib/numbers';

/* The account mark in the top bar: the picture with the name beside it. A tap opens a small card under it with
   who is signed in, the handle, the plan, the points and the level, and one gold way into the account. Every
   value comes from the store, so the card says what the account actually holds. The card closes on its own
   close button, on Escape, on a click anywhere outside it, and whenever the address changes. */

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="m-0 text-[calc(11px*var(--ui-scale,1))] text-ink3">{label}</dt>
      <dd className="m-0 truncate text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2">{value}</dd>
    </div>
  );
}

export function AccountMenu() {
  const { t, lang } = useI18n();
  const d = t.accountCard;
  const { s } = useStore();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);

  /* a new screen means the card has done its job */
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const name = s.profile.name || s.profile.firstName || t.app.account;
  const handle = s.profile.username ? HANDLE_PREFIX + s.profile.username : '';
  const level = 1 + Math.floor(s.points / 100);
  /* the followers figure is the same one the profile page shows, so the two never disagree */
  /* the follower figure is the profile's own: this build has no follower graph, so it is zero */
  const followers = '0';

  const face = (size: string) => (
    <span
      className={
        'grid ' + size + ' flex-none place-items-center overflow-hidden rounded-[13px] bg-avatarGold text-goldBright'
      }
    >
      {s.profile.avatar ? <img loading="lazy" decoding="async" onError={imgFailed} src={s.profile.avatar} alt="" className="h-full w-full object-cover" /> : <UserAvatar className={size + ' rounded-full border-0'} size={18} />}
    </span>
  );

  return (
    <div ref={wrap} className="relative order-2 flex-none lg:order-3">
      {/* The mark is the way into the account: one press on the picture opens the profile page from any screen
          that carries the bar. It used to open a card instead, which left the name and the picture doing nothing
          on the way to the page the reader was after. */}
      <Link
        to="/settings/profile"
        aria-label={name}
        className="grid h-10 w-10 hit44 place-items-center rounded-[13px] transition-opacity hover:opacity-90 active:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        {face('h-10 w-10')}
      </Link>

      {open ? (
        <div
          role="dialog"
          aria-label={t.app.account}
          className="absolute end-0 top-[calc(100%+10px)] z-50 w-[286px] max-w-[calc(100vw-24px)] rounded-[16px] border border-line bg-surface p-3.5 text-start shadow-[0_20px_46px_rgba(0,0,0,0.5)] max-[479px]:fixed max-[479px]:inset-x-3 max-[479px]:top-[60px] max-[479px]:w-auto"
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={d.close}
            title={d.close}
            className="absolute end-2.5 top-2.5 grid h-7 w-7 place-items-center rounded-full border border-line bg-surface2 text-ink3"
          >
            <Icon name="close" size={13} />
          </button>

          <div className="flex items-center gap-2.5 pe-6">
            {face('h-10 w-10')}
            <div className="min-w-0">
              <p className="m-0 truncate text-[calc(13px*var(--ui-scale,1))] font-bold text-ink">{name}</p>
              {handle ? <p className="m-0 mt-0.5 truncate font-en text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright">{stripHandle(handle)}</p> : null}
            </div>
          </div>

          <dl className="m-0 mt-3 flex flex-col gap-1.5 border-t border-line pt-2.5">
            <Row label={d.followers} value={followers === '0' ? '—' : followers} />
            <Row label={d.points} value={smallCount(s.points, lang)} />
            <Row label={d.level} value={smallOrdinal(level, lang)} />
          </dl>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              nav('/profile');
            }}
            className="mt-3 h-10 w-full rounded-[10px] bg-goldgrad text-[calc(12px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
          >
            {d.open}
          </button>
        </div>
      ) : null}
    </div>
  );
}
