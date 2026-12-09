import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useStore } from './store';
import { resolveGender } from './gender';
import { dictFor, isLang, langMeta, loadDict, type LangCode } from './locales';
import type { Dict } from './content/strings.en';
import { writeLocal } from './lib/storage';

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
  /* a dictionary that does not arrive leaves the interface with something to say instead of an empty screen,
     and a retry that tries the same language again */
  const [failed, setFailed] = useState(false);
  const dir = langMeta(lang).dir;
  const gender = useStore().s.profile.gender;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    writeLocal(STORAGE_KEY, lang);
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
      setFailed(false);
      return;
    }
    setReady(false);
    setFailed(false);
    void loadDict(lang)
      .then((next) => {
        if (!alive) return;
        setDict(next);
        setReady(true);
      })
      .catch(() => {
        /* offline, or a file this build does not carry: say it, and offer the retry and Arabic */
        if (alive) setFailed(true);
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

  if (failed) {
    return (
      <LangLoadError
        onRetry={() => {
          /* a module import that failed stays failed inside the same document, so the retry reloads the page and
             asks for the file again */
          window.location.reload();
        }}
        onArabic={() => setLang('ar')}
      />
    );
  }

  return <I18nContext.Provider value={value}>{ready ? children : null}</I18nContext.Provider>;
}

/* The screen shown when the chosen dictionary does not arrive. Its words come from the Arabic dictionary, which
   is inside the first download, and it carries the English line itself, so nothing it needs has to be fetched. */
function LangLoadError({ onRetry, onArabic }: { onRetry: () => void; onArabic: () => void }) {
  const m = dictFor('ar').loadError;
  return (
    <div dir="rtl" className="grid min-h-screen place-items-center bg-page px-6">
      <div className="flex max-w-[420px] flex-col items-center gap-2.5 text-center">
        <b className="text-[calc(15px*var(--ui-scale,1))] font-bold text-ink">{m.title}</b>
        <p className="m-0 text-[calc(12px*var(--ui-scale,1))] leading-[1.9] text-ink2">{m.body}</p>
        <div dir="ltr" className="flex flex-col items-center gap-1 text-center">
          <b className="text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2">{m.titleEn}</b>
          <p className="m-0 text-[calc(11px*var(--ui-scale,1))] leading-[1.7] text-ink3">{m.bodyEn}</p>
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <button
            type="button"
            data-lang-retry="1"
            onClick={onRetry}
            className="min-h-10 rounded-[9px] bg-goldgrad px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk"
          >
            {m.retry}
          </button>
          <button
            type="button"
            data-lang-arabic="1"
            onClick={onArabic}
            className="min-h-10 rounded-[9px] border border-line px-4 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
          >
            {m.arabic}
          </button>
        </div>
      </div>
    </div>
  );
}

export const useI18n = () => useContext(I18nContext);
