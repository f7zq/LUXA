import * as arDict from '../content/strings';
import { en, type Dict } from '../content/strings.en';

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

/* Arabic and English ship in the first download, because they are the two the interface boots in. Every other
   dictionary is its own file and is fetched the moment that language is chosen, so a reader who never leaves
   Arabic never downloads nineteen dictionaries. */
const LOADERS: Partial<Record<LangCode, () => Promise<unknown>>> = {
  fr: () => import('./fr').then((m) => m.fr),
  es: () => import('./es').then((m) => m.es),
  de: () => import('./de').then((m) => m.de),
  tr: () => import('./tr').then((m) => m.tr),
  ru: () => import('./ru').then((m) => m.ru),
  zh: () => import('./zh').then((m) => m.zh),
  it: () => import('./it').then((m) => m.it),
  pt: () => import('./pt').then((m) => m.pt),
  nl: () => import('./nl').then((m) => m.nl),
  pl: () => import('./pl').then((m) => m.pl),
  uk: () => import('./uk').then((m) => m.uk),
  fa: () => import('./fa').then((m) => m.fa),
  ur: () => import('./ur').then((m) => m.ur),
  hi: () => import('./hi').then((m) => m.hi),
  id: () => import('./id').then((m) => m.id),
  ja: () => import('./ja').then((m) => m.ja),
  ko: () => import('./ko').then((m) => m.ko),
  sv: () => import('./sv').then((m) => m.sv),
  el: () => import('./el').then((m) => m.el),
  he: () => import('./he').then((m) => m.he),
};

const loaded = new Map<LangCode, Dict>();

/** The dictionary for a language, fetched on first use and kept afterwards. Arabic and English resolve at once. */
export async function loadDict(code: LangCode): Promise<Dict> {
  const cached = loaded.get(code);
  if (cached) return cached;
  const loader = LOADERS[code];
  const dict = loader ? withFallback(await loader()) : dictFor(code);
  loaded.set(code, dict);
  return dict;
}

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
  const cached = loaded.get(code);
  return cached ?? en;
}
