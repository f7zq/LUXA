import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useStore } from './store';
import { resolveGender } from './gender';
import { dictFor, isLang, langMeta, loadDict, type LangCode } from './locales';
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
  /* اللغة في الرابط أولًا: اللينك اللي بيتبعت لحد بيفتح على نفس اللغة اللي اتبعت بيها. */
  const fromUrl = new URLSearchParams(window.location.search).get('lang');
  if (isLang(fromUrl)) return fromUrl;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return isLang(stored) ? stored : 'ar';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>(readLang);
  /* the dictionary that is actually on screen: a language outside Arabic and English arrives as its own file,
     and the interface keeps the current words until the new ones are ready instead of flashing English */
  const [dict, setDict] = useState<Dict>(() => dictFor('ar'));
  /* English is its own file now, so the interface waits for the words instead of painting Arabic at a reader
     whose language is English. Arabic, the default, ships in the first download and is ready at once. */
  const [ready, setReady] = useState(() => readLang() === 'ar');
  const dir = langMeta(lang).dir;
  const gender = useStore().s.profile.gender;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    localStorage.setItem(STORAGE_KEY, lang);
    /* والاختيار بيتكتب في الرابط كمان، فيفضل مع اللينك بعد النسخ أو الإرسال. */
    const url = new URL(window.location.href);
    if (url.searchParams.get('lang') !== lang) {
      url.searchParams.set('lang', lang);
      window.history.replaceState(window.history.state, '', url.toString());
    }
  }, [lang, dir]);

  useEffect(() => {
    let alive = true;
    if (lang === 'ar') {
      setDict(dictFor('ar'));
      setReady(true);
      return;
    }
    setReady(false);
    void loadDict(lang).then((next) => {
      if (!alive) return;
      setDict(next);
      setReady(true);
    });
    return () => { alive = false; };
  }, [lang]);

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      dir,
      t: resolveGender(dict, gender),
      setLang,
      toggle: () => setLang(lang === 'ar' ? 'en' : 'ar'),
    }),
    [lang, dir, gender, dict],
  );

  return <I18nContext.Provider value={value}>{ready ? children : null}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
