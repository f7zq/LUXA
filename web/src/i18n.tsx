import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import * as ar from './content/strings';
import { en, type Dict } from './content/strings.en';

/* One language at a time, applied to <html lang dir> so every screen, every `start`/`end` utility and the
   browser's own text direction follow it. The choice is kept in localStorage; Arabic is the default. */
export type Lang = 'ar' | 'en';

const STORAGE_KEY = 'luxa-lang';
const DICTS: Record<Lang, Dict> = { ar, en };

type I18nValue = { lang: Lang; dir: 'rtl' | 'ltr'; t: Dict; setLang: (lang: Lang) => void; toggle: () => void };

const I18nContext = createContext<I18nValue>({ lang: 'ar', dir: 'rtl', t: ar, setLang: () => {}, toggle: () => {} });

function readLang(): Lang {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === 'en' || stored === 'ar' ? stored : 'ar';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>(readLang);
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    localStorage.setItem(STORAGE_KEY, lang);
  }, [lang, dir]);

  const value = useMemo<I18nValue>(
    () => ({ lang, dir, t: DICTS[lang], setLang, toggle: () => setLang(lang === 'ar' ? 'en' : 'ar') }),
    [lang, dir],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
