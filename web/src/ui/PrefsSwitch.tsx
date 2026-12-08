import { useI18n } from '../i18n';
import { useTheme } from '../theme';

/* The two preference switches: theme and language. Both save the reader's choice and both are labelled in
   the language that is on screen, so the control always says what it will do. */
export function PrefsSwitch() {
  const { t, lang, toggle: toggleLang } = useI18n();
  const { theme, toggle: toggleTheme } = useTheme();
  const toLight = !(theme === 'light' || theme === 'warm');

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={toLight ? t.prefs.toLight : t.prefs.toDark}
        aria-pressed={!toLight}
        className="grid h-9 w-9 hit44 place-items-center rounded-full border border-line bg-surface/80 text-ink2 backdrop-blur transition-colors hover:text-ink"
      >
        <svg viewBox="0 0 24 24" width={17} height={17} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
          {toLight ? (
            <>
              <circle cx="12" cy="12" r="4.2" />
              <path d="M12 2.6v2.2M12 19.2v2.2M4.3 4.3l1.6 1.6M18.1 18.1l1.6 1.6M2.6 12h2.2M19.2 12h2.2M4.3 19.7l1.6-1.6M18.1 5.9l1.6-1.6" />
            </>
          ) : (
            <path d="M20.4 14.2A8.6 8.6 0 0 1 9.8 3.6a8.6 8.6 0 1 0 10.6 10.6z" />
          )}
        </svg>
      </button>
      <button
        type="button"
        onClick={toggleLang}
        aria-label={lang === 'ar' ? t.prefs.toEnglish : t.prefs.toArabic}
        className="grid h-9 min-w-9 hit44 place-items-center rounded-full border border-line bg-surface/80 px-2.5 font-en text-[calc(11px*var(--ui-scale,1))] font-bold tracking-wide text-ink2 backdrop-blur transition-colors hover:text-ink"
      >
        {lang === 'ar' ? 'EN' : 'ع'}
      </button>
    </div>
  );
}
