import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { useI18n } from '../i18n';
import { isBirthdayToday, markSeen, seenToday } from '../lib/birthday';
import { kidsLocked } from '../lib/kidsPlan';
import { useFocusTrap } from './FocusTrap';

/* The birthday moment: one full screen of gold on the first open of the day, then a quiet close. The date is the
   profile's, and ?birthday=1 shows it for review without touching anyone's real date. */
export function Birthday() {
  const { t } = useI18n();
  const d = t.birthday;
  const { s, birthdayGift } = useStore();
  /* #birthday shows the celebration for review without touching anyone's real date. A hash rather than a query
     string, so the address a screen reads is exactly the one it was opened with. */
  const preview = typeof window !== 'undefined' && window.location.hash.includes('birthday');
  const today = useMemo(() => isBirthdayToday(s.profile.birthDate), [s.profile.birthDate]);
  const [open, setOpen] = useState(false);


  useEffect(() => {
    if (!preview && (!today || seenToday())) return;
    setOpen(true);
  }, [preview, today]);

  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = before;
    };
  }, [open]);

  /* The month is granted the first time the celebration opens that day, and only for a real birthday. The store
     remembers the day, so a reload or a second visit never grants it twice. */
  useEffect(() => {
    if (!open || preview) return;
    birthdayGift(!kidsLocked(s));
  }, [open, preview, birthdayGift, s]);

  const close = () => {
    if (!preview) markSeen();
    setOpen(false);
  };

  /* The celebration fills the screen, so the keyboard stays in it until it closes. */
  const trap = useFocusTrap(open, close);

  if (!open) return null;

  const name = s.profile.firstName || s.profile.name || '';

  return (
    <div ref={trap} className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-bg/95 backdrop-blur-[3px]" role="dialog" aria-modal="true" aria-label={d.title}>
      {/* Gold falling from the top edge: light, slow, and gone under reduced motion. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 26 }).map((_, i) => (
          <span
            key={i}
            className="birthday-fleck absolute block h-1.5 w-1.5 rounded-full bg-goldBright/80"
            style={{ left: `${(i * 3.7) % 100}%`, animationDelay: `${(i % 9) * 0.7}s`, animationDuration: `${7 + (i % 5)}s` }}
          />
        ))}
        <span className="absolute -top-32 start-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-gold/20 blur-[90px]" />
      </div>

      <div className="relative mx-auto flex min-h-full w-full max-w-[620px] flex-col items-center justify-center px-5 py-10 text-center">
        <span className="font-en text-[calc(11px*var(--ui-scale,1))] font-bold tracking-[0.34em] text-goldBright">{d.kicker}</span>

        <h1 className="m-0 mt-4 text-[calc(30px*var(--ui-scale,1))] font-bold leading-[1.3] text-ink lg:text-[calc(42px*var(--ui-scale,1))]">{d.title}</h1>
        {name ? <p className="m-0 mt-2 text-[calc(19px*var(--ui-scale,1))] font-bold text-goldBright lg:text-[calc(24px*var(--ui-scale,1))]">{name}</p> : null}

        <p className="m-0 mt-4 max-w-[46ch] text-[calc(13.5px*var(--ui-scale,1))] leading-[2] text-ink2 lg:text-base2">{d.line}</p>

        <div className="mt-7 w-full max-w-[360px] rounded-[16px] border border-gold/50 bg-gold/[0.07] px-5 py-4">
          <span className="text-[calc(10.5px*var(--ui-scale,1))] font-bold tracking-[0.16em] text-goldBright">{d.giftTitle}</span>
          <p className="m-0 mt-1.5 text-[calc(13px*var(--ui-scale,1))] font-semibold text-ink">{d.gift}</p>
        </div>

        <button
          type="button"
          onClick={close}
          className="mt-7 flex h-12 w-full max-w-[360px] items-center justify-center rounded-[10px] bg-goldgrad text-[calc(13.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
        >
          {d.cta}
        </button>
      </div>
    </div>
  );
}
