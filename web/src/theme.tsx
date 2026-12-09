import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useStore } from './store';
import { writeLocal } from './lib/storage';

/* Display modes live on <html data-theme> and every screen reads them through the CSS tokens, so a new
   mode is one token block and nothing else. `auto` follows the device setting and re-resolves when the
   device flips; the rest are fixed. The choice is part of the account state, so it persists with the
   account and survives a reload. */
export type ThemeChoice = 'auto' | 'dark' | 'light' | 'turquoise' | 'amoled' | 'contrast' | 'warm' | 'sepia' | 'midnight' | 'softgreen' | 'rose' | 'grayscale';
export type ResolvedTheme = Exclude<ThemeChoice, 'auto'>;

/* الاثنا عشر كلهم متاحين للقارئ: التلاتة المحايدة (auto وdark وlight) الأول، وبعدهم الألوان.
   كل واحد ليه بلوك توكنات كامل في index.css، فالاختيار ما بيغيّرش أي حاجة غير الألوان. */
export const THEME_CHOICES: ThemeChoice[] = ['auto', 'dark', 'light', 'amoled', 'contrast', 'warm', 'turquoise', 'sepia', 'midnight', 'softgreen', 'rose', 'grayscale'];
export const THEME_GROUPS: ThemeChoice[][] = [
  ['auto', 'dark', 'light'],
  ['amoled', 'contrast', 'warm', 'turquoise', 'sepia', 'midnight', 'softgreen', 'rose', 'grayscale'],
];

export function isThemeChoice(v: string | null | undefined): v is ThemeChoice {
  return !!v && (THEME_CHOICES as string[]).includes(v);
}

type ThemeValue = { choice: ThemeChoice; theme: ResolvedTheme; setTheme: (choice: ThemeChoice) => void; toggle: () => void };

const ThemeContext = createContext<ThemeValue>({ choice: 'auto', theme: 'dark', setTheme: () => {}, toggle: () => {} });

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { s, setThemeChoice } = useStore();
  const choice = s.themeChoice;
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const theme: ResolvedTheme = choice === 'auto' ? (systemDark ? 'dark' : 'light') : choice;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    /* the resolved mode is also kept under the older key, so the screenshot tooling and any saved page
       that reads it stay in step with the account */
    writeLocal('luxa-theme', theme);
  }, [theme]);

  const value = useMemo<ThemeValue>(
    () => ({
      choice,
      theme,
      setTheme: setThemeChoice,
      toggle: () => setThemeChoice(theme === 'light' || theme === 'warm' ? 'dark' : 'light'),
    }),
    [choice, theme, setThemeChoice],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
