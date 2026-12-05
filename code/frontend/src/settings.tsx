import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { store } from './storage';
import { translate, type Lang } from './i18n';
import { pub } from './auth/api';

export type Theme = 'dark' | 'light' | 'system';
export type FontSize = 'sm' | 'md' | 'lg' | 'xl';
// The three accessibility switches the owner asked for: a stronger contrast, wider spacing for a reader who finds text
// hard to follow, and motion turned off even when the system says nothing.
export type Contrast = 'normal' | 'high';
export type Dys = 'off' | 'on';
export type Motion = 'system' | 'reduce';
// Data saving: the heavy 3D model and the animations stay off, so a member on a metered line keeps the page light.
export type Saver = 'full' | 'saver';
const ALLOWED = { theme: ['dark', 'light', 'system'], lang: ['ar', 'en'], fs: ['sm', 'md', 'lg', 'xl'],
  contrast: ['normal', 'high'], dys: ['off', 'on'], motion: ['system', 'reduce'], data: ['full', 'saver'] } as const;

function read<T extends string>(k: keyof typeof ALLOWED, def: T): T {
  const v = store.get('luxa.' + k);
  return (v !== null && (ALLOWED[k] as readonly string[]).includes(v) ? v : def) as T;
}
function write(k: keyof typeof ALLOWED, v: string) {
  if (!(ALLOWED[k] as readonly string[]).includes(v)) return;
  store.set('luxa.' + k, v);
}
function resolveTheme(t: Theme): 'dark' | 'light' {
  if (t !== 'system') return t;
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

// The owner's site-wide skin (phase 12): one accent from a closed list, and the banner he writes, if it is on.
export type Accent = 'gold' | 'navy' | 'green' | 'rose';
export type Banner = { title_ar: string; title_en: string; body_ar: string; body_en: string; href: string } | null;
type Ctx = {
  lang: Lang; theme: Theme; fs: FontSize; contrast: Contrast; dys: Dys; motion: Motion; data: Saver;
  accent: Accent; banner: Banner; langOn: boolean;
  setLang: (v: Lang) => void; setTheme: (v: Theme) => void; setFs: (v: FontSize) => void;
  setContrast: (v: Contrast) => void; setDys: (v: Dys) => void; setMotion: (v: Motion) => void; setData: (v: Saver) => void;
  t: (k: string) => string;
};
const SettingsCtx = createContext<Ctx | null>(null);
export function useSettings(): Ctx {
  const c = useContext(SettingsCtx);
  if (!c) throw new Error('SettingsProvider missing');
  return c;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => read<Lang>('lang', 'ar'));
  const [theme, setThemeState] = useState<Theme>(() => read<Theme>('theme', 'system'));
  const [fs, setFsState] = useState<FontSize>(() => read<FontSize>('fs', 'md'));
  const [contrast, setContrastState] = useState<Contrast>(() => read<Contrast>('contrast', 'normal'));
  const [dys, setDysState] = useState<Dys>(() => read<Dys>('dys', 'off'));
  const [motion, setMotionState] = useState<Motion>(() => read<Motion>('motion', 'system'));
  const [data, setDataState] = useState<Saver>(() => read<Saver>('data', 'full'));
  const [accent, setAccent] = useState<Accent>('gold');
  const [banner, setBanner] = useState<Banner>(null);
  const [langOn, setLangOn] = useState(true);
  // What the page reads: English only while the owner leaves it on.
  const effLang: Lang = !langOn && lang === 'en' ? 'ar' : lang;

  // The skin is read once, from the one public call that carries it; a failure leaves the site on its own gold.
  useEffect(() => {
    let alive = true;
    pub('site_skin').then((v) => {
      if (!alive) return;
      const j = (v ?? {}) as { accent?: string; banner?: Banner; lang_enabled?: boolean };
      if (j.accent === 'navy' || j.accent === 'green' || j.accent === 'rose' || j.accent === 'gold') setAccent(j.accent);
      setBanner(j.banner ?? null);
      setLangOn(j.lang_enabled !== false);
    }).catch(() => { /* the site keeps its default skin */ });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    const r = document.documentElement;
    if (accent === 'gold') r.removeAttribute('data-accent'); else r.setAttribute('data-accent', accent);
  }, [accent]);
  // English switched off by the owner: a browser that had it chosen reads Arabic, and the stored choice is cleared.
  useEffect(() => {
    if (!langOn && lang === 'en') write('lang', 'ar');
  }, [langOn, lang]);

  useEffect(() => {
    const r = document.documentElement;
    r.setAttribute('lang', effLang);
    r.setAttribute('dir', effLang === 'ar' ? 'rtl' : 'ltr');
  }, [effLang]);
  useEffect(() => {
    const apply = () => document.documentElement.setAttribute('data-theme', resolveTheme(theme));
    apply();
    if (theme !== 'system') return;
    const mq = matchMedia('(prefers-color-scheme: light)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => {
    const r = document.documentElement;
    if (fs === 'md') r.removeAttribute('data-fs'); else r.setAttribute('data-fs', fs);
  }, [fs]);
  useEffect(() => {
    const r = document.documentElement;
    if (contrast === 'normal') r.removeAttribute('data-contrast'); else r.setAttribute('data-contrast', contrast);
  }, [contrast]);
  useEffect(() => {
    const r = document.documentElement;
    if (dys === 'off') r.removeAttribute('data-dys'); else r.setAttribute('data-dys', dys);
  }, [dys]);
  useEffect(() => {
    const r = document.documentElement;
    if (motion === 'system') r.removeAttribute('data-motion'); else r.setAttribute('data-motion', motion);
  }, [motion]);
  useEffect(() => {
    const r = document.documentElement;
    if (data === 'full') r.removeAttribute('data-saver'); else r.setAttribute('data-saver', data);
  }, [data]);

  const setLang = useCallback((v: Lang) => { write('lang', v); setLangState(v); }, []);
  const setTheme = useCallback((v: Theme) => { write('theme', v); setThemeState(v); }, []);
  const setFs = useCallback((v: FontSize) => { write('fs', v); setFsState(v); }, []);
  const setContrast = useCallback((v: Contrast) => { write('contrast', v); setContrastState(v); }, []);
  const setDys = useCallback((v: Dys) => { write('dys', v); setDysState(v); }, []);
  const setMotion = useCallback((v: Motion) => { write('motion', v); setMotionState(v); }, []);
  const setData = useCallback((v: Saver) => { write('data', v); setDataState(v); }, []);
  const t = useCallback((k: string) => translate(effLang, k), [effLang]);
  const value = useMemo(() => ({ lang: effLang, theme, fs, contrast, dys, motion, data, accent, banner, langOn, setLang, setTheme, setFs, setContrast, setDys, setMotion, setData, t }),
    [effLang, theme, fs, contrast, dys, motion, data, accent, banner, langOn, setLang, setTheme, setFs, setContrast, setDys, setMotion, setData, t]);
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}
