import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './icons';
import { UserAvatar } from './UserAvatar';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { HANDLE_PREFIX } from '../accountCrypto';

/* The account mark in the top bar: the picture with the name beside it. A tap opens a small card under it with
   who is signed in, the handle, the plan, the points and the level, and one gold way into the account. Every
   value comes from the store, so the card says what the account actually holds. The card closes on its own
   close button, on Escape, on a click anywhere outside it, and whenever the address changes. */

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="m-0 text-[11px] text-ink3">{label}</dt>
      <dd className="m-0 truncate text-[11.5px] font-semibold text-ink2">{value}</dd>
    </div>
  );
}

export function AccountMenu() {
  const { t } = useI18n();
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
  /* the bar carries the first name, which fits beside the mark at every width; the card carries the full one */
  const short = s.profile.firstName || name;
  const handle = s.profile.username ? HANDLE_PREFIX + s.profile.username : '';
  const level = 1 + Math.floor(s.points / 100);
  /* the followers figure is the same one the profile page shows, so the two never disagree */
  const followers = t.profile.stats.find((st) => st.id === 'followers')?.value ?? '0';

  const face = (size: string) => (
    <span
      className={
        'grid ' + size + ' flex-none place-items-center overflow-hidden rounded-full border border-gold/40 bg-avatarGold text-goldBright'
      }
    >
      {s.profile.avatar ? <img src={s.profile.avatar} alt="" className="h-full w-full object-cover" /> : <UserAvatar className={size + ' rounded-full border-0'} />}
    </span>
  );

  return (
    <div ref={wrap} className="relative order-2 flex-none lg:order-3">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t.app.account}
        className="flex h-9 items-center gap-2 rounded-full ps-0.5 pe-1.5 transition-colors hover:bg-surface2"
      >
        {face('h-9 w-9')}
        <span className="hidden max-w-[104px] truncate text-[11.5px] font-semibold text-ink min-[360px]:block">{short}</span>
      </button>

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
              <p className="m-0 truncate text-[13px] font-bold text-ink">{name}</p>
              {handle ? <p className="m-0 mt-0.5 truncate font-en text-[11px] font-semibold text-goldBright">{handle}</p> : null}
            </div>
          </div>

          <dl className="m-0 mt-3 flex flex-col gap-1.5 border-t border-line pt-2.5">
            <Row label={d.followers} value={followers} />
            <Row label={d.points} value={String(s.points)} />
            <Row label={d.level} value={String(level)} />
          </dl>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              nav('/profile');
            }}
            className="mt-3 h-10 w-full rounded-[10px] bg-goldgrad text-[12px] font-bold text-goldInk shadow-goldBtn"
          >
            {d.open}
          </button>
        </div>
      ) : null}
    </div>
  );
}
