import * as arDict from '../content/strings';
import { en, type Dict } from '../content/strings.en';

/* One dictionary file per language. The site ships Arabic and English today; adding a language means adding
   its dictionary here and one entry to LANGS, with no change to any screen. A language whose dictionary is
   incomplete is merged over English, so an untranslated key shows English instead of an empty label. */
import { fr } from './fr';
import { es } from './es';
import { de } from './de';
import { tr } from './tr';
import { ru } from './ru';
import { zh } from './zh';

export type LangCode = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'tr' | 'ru' | 'zh';

export type LangMeta = { code: LangCode; native: string; english: string; dir: 'rtl' | 'ltr' };

export const LANGS: LangMeta[] = [
  { code: 'ar', native: 'العربية', english: 'Arabic', dir: 'rtl' },
  { code: 'en', native: 'English', english: 'English', dir: 'ltr' },
  { code: 'fr', native: 'Français', english: 'French', dir: 'ltr' },
  { code: 'es', native: 'Español', english: 'Spanish', dir: 'ltr' },
  { code: 'de', native: 'Deutsch', english: 'German', dir: 'ltr' },
  { code: 'tr', native: 'Türkçe', english: 'Turkish', dir: 'ltr' },
  { code: 'ru', native: 'Русский', english: 'Russian', dir: 'ltr' },
  { code: 'zh', native: '中文', english: 'Chinese', dir: 'ltr' },
];

const PARTIALS: Partial<Record<LangCode, unknown>> = { fr, es, de, tr, ru, zh };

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
