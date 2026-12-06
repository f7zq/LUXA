import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useStore } from './store';
import { resolveGender } from './gender';
import { dictFor, isLang, langMeta, type LangCode } from './locales';
import type { Dict } from './content/strings.en';

/* One language at a time, applied to <html lang dir> so every screen, every `start`/`end` utility and the
   browser's own text direction follow it. The choice is kept in localStorage; Arabic is the default.
   A language that is not fully translated falls back to English key by key. */
export type Lang = LangCode;

const STORAGE_KEY = 'luxa-lang';

type I18nValue = { lang: Lang; dir: 'rtl' | 'ltr'; t: Dict; setLang: (lang: Lang) => void; toggle: () => void };

const I18nContext = createContext<I18nValue>({
  lang: 'ar',
  dir: 'rtl',
  t: dictFor('ar'),
  setLang: () => {},
  toggle: () => {},
});

function readLang(): Lang {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return isLang(stored) ? stored : 'ar';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>(readLang);
  const dir = langMeta(lang).dir;
  const gender = useStore().s.profile.gender;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    localStorage.setItem(STORAGE_KEY, lang);
  }, [lang, dir]);

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      dir,
      t: resolveGender(dictFor(lang), gender),
      setLang,
      toggle: () => setLang(lang === 'ar' ? 'en' : 'ar'),
    }),
    [lang, dir, gender],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
