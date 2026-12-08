import { Link } from 'react-router-dom';
import { Brand } from './Brand';
import { LogoMark } from './icons';
import { PrefsSwitch } from './PrefsSwitch';
import { useI18n } from '../i18n';

/* The frame for the readable pages: the same brand, the same preference switches, one narrow column of text
   and a footer that links the two policies and the way back to signing in. */
export function LegalLayout({ children, bar = false, footerLinks = true }: { children: React.ReactNode; bar?: boolean; footerLinks?: boolean }) {
  const { t } = useI18n();

  return (
    <div className={"min-h-screen bg-page " + (bar ? "pb-[196px] lg:pb-[150px]" : "")}>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-topbar max-w-[900px] items-center justify-between gap-3 px-5 lg:h-[72px]">
          <Brand gold />
          <PrefsSwitch />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[780px] px-5 pb-16 pt-8 lg:pt-12">{children}</main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[900px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-meta text-ink3">
          <span className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-[9px] bg-goldgrad text-goldMarkInk [&_svg]:h-[13px] [&_svg]:w-[13px] [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:stroke-[2.2] [&_svg]:[stroke-linecap:round]">
              <LogoMark />
            </span>
            <span className="font-en text-[calc(11px*var(--ui-scale,1))] font-bold tracking-[0.16em] text-ink2">Kalimira</span>
          </span>
          {/* The sitemap already lists every one of these above, so there it drops the second copy. */}
          {footerLinks ? (
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-1.5" aria-label={t.nav.aria}>
            <Link to="/terms" className="tap24 text-ink2 underline-offset-4 hover:underline">
              {t.legal.terms.title}
            </Link>
            <Link to="/privacy" className="tap24 text-ink2 underline-offset-4 hover:underline">
              {t.landing.footer.privacy}
            </Link>
            <Link to="/pricing" className="tap24 text-ink2 underline-offset-4 hover:underline">
              {t.landing.footer.pricing}
            </Link>
            <Link to="/support" className="tap24 text-ink2 underline-offset-4 hover:underline">
              {t.landing.footer.contact}
            </Link>
            <Link to="/sitemap" className="tap24 text-ink2 underline-offset-4 hover:underline">
              {t.landing.footer.sitemap}
            </Link>
          </nav>
          ) : null}
        </div>
      </footer>
    </div>
  );
}
