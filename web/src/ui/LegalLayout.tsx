import { Link } from 'react-router-dom';
import { Brand } from './Brand';
import { PrefsSwitch } from './PrefsSwitch';
import { useI18n } from '../i18n';

/* The frame for the readable pages: the same brand, the same preference switches, one narrow column of text
   and a footer that links the two policies and the way back to signing in. */
export function LegalLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-page">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-topbar max-w-[900px] items-center justify-between gap-3 px-5 lg:h-[72px]">
          <Brand />
          <PrefsSwitch />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[720px] px-5 pb-16 pt-8 lg:pt-12">{children}</main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[900px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-meta text-ink3">
          <span className="font-en font-semibold tracking-[0.16em]">LUXA</span>
          <nav className="flex flex-wrap items-center gap-4" aria-label={t.nav.aria}>
            <Link to="/terms" className="text-ink2 underline-offset-4 hover:underline">
              {t.legal.terms.title}
            </Link>
            <Link to="/privacy" className="text-ink2 underline-offset-4 hover:underline">
              {t.legal.privacy.title}
            </Link>
            <Link to="/login" className="font-semibold text-goldBright underline-offset-4 hover:underline">
              {t.legal.back}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
