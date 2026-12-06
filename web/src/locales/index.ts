import * as arDict from '../content/strings';
import { en, type Dict } from '../content/strings.en';
import { fr } from './fr';
import { es } from './es';
import { de } from './de';
import { tr } from './tr';
import { ru } from './ru';
import { zh } from './zh';
import { it } from './it';
import { pt } from './pt';
import { nl } from './nl';
import { pl } from './pl';
import { uk } from './uk';
import { fa } from './fa';
import { ur } from './ur';
import { hi } from './hi';
import { id } from './id';
import { ja } from './ja';
import { ko } from './ko';
import { sv } from './sv';
import { el } from './el';
import { he } from './he';

/* One dictionary file per language. The site ships Arabic and English today; adding a language means adding
   its dictionary here and one entry to LANGS, with no change to any screen. A language whose dictionary is
   incomplete is merged over English, so an untranslated key shows English instead of an empty label. */

export type LangCode =
  | 'ar' | 'en' | 'fr' | 'es' | 'de' | 'tr' | 'ru' | 'zh'
  | 'it' | 'pt' | 'nl' | 'pl' | 'uk' | 'fa' | 'ur' | 'hi' | 'id' | 'ja' | 'ko' | 'sv' | 'el' | 'he';

export type LangMeta = { code: LangCode; native: string; english: string; dir: 'rtl' | 'ltr'; popular: boolean };

export const LANGS: LangMeta[] = [
  { code: 'ar', native: 'العربية', english: 'Arabic', dir: 'rtl', popular: true },
  { code: 'en', native: 'English', english: 'English', dir: 'ltr', popular: true },
  { code: 'fr', native: 'Français', english: 'French', dir: 'ltr', popular: true },
  { code: 'es', native: 'Español', english: 'Spanish', dir: 'ltr', popular: true },
  { code: 'de', native: 'Deutsch', english: 'German', dir: 'ltr', popular: true },
  { code: 'tr', native: 'Türkçe', english: 'Turkish', dir: 'ltr', popular: true },
  { code: 'ru', native: 'Русский', english: 'Russian', dir: 'ltr', popular: true },
  { code: 'zh', native: '中文', english: 'Chinese', dir: 'ltr', popular: true },
  { code: 'it', native: 'Italiano', english: 'Italian', dir: 'ltr', popular: false },
  { code: 'pt', native: 'Português', english: 'Portuguese', dir: 'ltr', popular: false },
  { code: 'nl', native: 'Nederlands', english: 'Dutch', dir: 'ltr', popular: false },
  { code: 'pl', native: 'Polski', english: 'Polish', dir: 'ltr', popular: false },
  { code: 'uk', native: 'Українська', english: 'Ukrainian', dir: 'ltr', popular: false },
  { code: 'fa', native: 'فارسی', english: 'Persian', dir: 'rtl', popular: false },
  { code: 'ur', native: 'اردو', english: 'Urdu', dir: 'rtl', popular: false },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi', dir: 'ltr', popular: false },
  { code: 'id', native: 'Bahasa Indonesia', english: 'Indonesian', dir: 'ltr', popular: false },
  { code: 'ja', native: '日本語', english: 'Japanese', dir: 'ltr', popular: false },
  { code: 'ko', native: '한국어', english: 'Korean', dir: 'ltr', popular: false },
  { code: 'sv', native: 'Svenska', english: 'Swedish', dir: 'ltr', popular: false },
  { code: 'el', native: 'Ελληνικά', english: 'Greek', dir: 'ltr', popular: false },
  { code: 'he', native: 'עברית', english: 'Hebrew', dir: 'rtl', popular: false },
];

const PARTIALS: Partial<Record<LangCode, unknown>> = {
  fr, es, de, tr, ru, zh, it, pt, nl, pl, uk, fa, ur, hi, id, ja, ko, sv, el, he,
};

export function langMeta(code: LangCode): LangMeta {
  return LANGS.find((l) => l.code === code) ?? LANGS[0];
}

export function isLang(value: string | null | undefined): value is LangCode {
  return !!value && LANGS.some((l) => l.code === value);
}

/** Deep-merge a partial dictionary over English so missing keys never render empty. */
export function withFallback(partial: unknown): Dict {
  const merge = (base: unknown, over: unknown): unknown => {
    if (Array.isArray(base)) {
      if (!Array.isArray(over)) return base;
      return over.map((item, i) => (i < base.length ? merge(base[i], item) : item));
    }
    if (base && typeof base === 'object') {
      if (!over || typeof over !== 'object') return base;
      const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
      for (const key of Object.keys(over as Record<string, unknown>)) {
        out[key] = merge((base as Record<string, unknown>)[key], (over as Record<string, unknown>)[key]);
      }
      return out;
    }
    return over === undefined || over === null || over === '' ? base : over;
  };
  return merge(en, partial) as Dict;
}

export function dictFor(code: LangCode): Dict {
  if (code === 'ar') return arDict as unknown as Dict;
  if (code === 'en') return en;
  return withFallback(PARTIALS[code] ?? {});
}
