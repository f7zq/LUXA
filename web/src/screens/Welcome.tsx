import { useState } from 'react';
import { Brand } from '../ui/Brand';
import { PrefsSwitch } from '../ui/PrefsSwitch';
import { Icon } from '../ui/icons';
import { UserAvatar } from '../ui/UserAvatar';
import { useI18n } from '../i18n';

/* 42 · welcome (390) and 43 · welcome (1440). One column on the phone, one card on the desktop, the same fields in
   both. There is no server in this build, so saving says so on the screen instead of pretending to continue. */
export function Welcome() {
  const { t: dict, lang } = useI18n();
  const t = dict.welcome;
  const align = lang === 'ar' ? 'text-end' : 'text-start';
  const field = `h-12 w-full rounded-[10px] border border-line bg-field px-4 text-base2 text-ink placeholder:text-ink3 focus:border-gold/50 focus:outline-none ${align}`;
  const label = `mb-1.5 block text-meta text-ink2 ${align}`;

  const [name, setName] = useState(t.nameValue);
  const [year, setYear] = useState(t.yearValue);
  const [country, setCountry] = useState(t.countryValue);
  const [governorate, setGovernorate] = useState(t.governorateValue);
  const [hidePlace, setHidePlace] = useState(true);
  const [saved, setSaved] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
  };

  return (
    <div className="relative min-h-screen bg-page px-5 py-10 lg:grid lg:place-items-center lg:px-6">
      <span className="welcome-glow pointer-events-none absolute inset-0" aria-hidden="true" />

      <div className="absolute start-4 top-4 z-20">
        <PrefsSwitch />
      </div>

      <form
        onSubmit={submit}
        className="relative mx-auto flex w-full max-w-[360px] flex-col lg:max-w-[400px] lg:rounded-2xl lg:border lg:border-line lg:bg-surface lg:p-6 lg:shadow-[0_24px_70px_-40px_rgba(0,0,0,0.9)]"
        noValidate
      >
        <div className="flex justify-center">
          <Brand gold />
        </div>
        <h1 className="mb-0 mt-6 text-center text-title font-bold">{t.title}</h1>

        <span className={label + ' mt-5'}>{t.photo}</span>
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 flex-none place-items-center rounded-full border border-gold/50 bg-gold/[0.06]">
            <UserAvatar className="h-9 w-9 rounded-full" />
          </span>
          <button
            type="button"
            onClick={() => setSaved(false)}
            className="h-9 rounded-full border border-line bg-field px-4 text-meta font-semibold text-ink2"
          >
            {t.changePhoto}
          </button>
        </div>

        <label htmlFor="wl-name" className={label + ' mt-4'}>
          {t.name}
        </label>
        <input id="wl-name" value={name} onChange={(e) => setName(e.target.value)} className={field} />

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="wl-year" className={label}>
              {t.year}
            </label>
            <input id="wl-year" dir="ltr" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} className={field + ' text-start'} />
          </div>
          <div>
            <label htmlFor="wl-country" className={label}>
              {t.country}
            </label>
            <input id="wl-country" value={country} onChange={(e) => setCountry(e.target.value)} className={field} />
          </div>
        </div>

        <label htmlFor="wl-gov" className={label + ' mt-3'}>
          {t.governorate}
        </label>
        <input id="wl-gov" value={governorate} onChange={(e) => setGovernorate(e.target.value)} className={field} />

        <div className="mt-4 flex items-start gap-2.5">
          <input
            id="wl-hide"
            type="checkbox"
            checked={hidePlace}
            onChange={(e) => setHidePlace(e.target.checked)}
            aria-label={t.hidePlace}
            className="peer sr-only"
          />
          <label
            htmlFor="wl-hide"
            className="mt-0.5 grid h-[18px] w-[18px] flex-none cursor-pointer place-items-center rounded-[5px] border border-line bg-field text-goldInk transition-colors peer-checked:border-gold peer-checked:bg-gold peer-focus-visible:ring-2 peer-focus-visible:ring-gold/40 peer-checked:[&_svg]:opacity-100"
          >
            <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="opacity-0 transition-opacity">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </label>
          <p className="m-0 text-[11px] leading-[1.8] text-ink3">{t.hidePlace}</p>
        </div>

        <p className="mb-0 mt-2.5 text-[11px] leading-[1.8] text-ink3">{t.note}</p>

        <button type="submit" className="mt-4 h-12 rounded-[10px] bg-goldgrad text-base2 font-bold text-goldInk shadow-goldBtn">
          {t.submit}
        </button>

        {saved ? (
          <p role="status" className="mb-0 mt-3 flex items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-2 text-center text-meta text-ink2">
            <Icon name="check" size={14} />
            {t.saved}
          </p>
        ) : null}
      </form>
    </div>
  );
}
