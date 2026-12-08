import { Link } from 'react-router-dom';
import { Brand } from '../ui/Brand';
import { PrefsSwitch } from '../ui/PrefsSwitch';
import { Icon, LogoMark, type IconName } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';

/* 12 · signed-out landing (390) and 27 · signed-out landing (1440).
   The marketing page for someone who is not signed in: the hero and its orbit, the three reasons, and the closing
   band. Every button that starts or resumes an account points at the two auth screens that already exist. */

const ORBIT_ICONS: IconName[] = ['users', 'gamepad', 'book'];
/* The three reasons are also the three ways in: a visitor reads the page, then opens the part of the app it
   describes without making an account first. */
const SECTION_LINKS = ['/communities', '/games', '/learn'];

function Orbit() {
  const { t } = useI18n();
  const o = t.landing.hero;

  return (
    <div className="relative mx-auto mt-4 h-[212px] w-full max-w-[360px] lg:mt-0 lg:h-[340px] lg:max-w-[460px]">
      <span className="orbit-ring orbit-ring--1 absolute inset-0 m-auto h-[132px] w-[132px] rounded-full border border-gold/25 lg:h-[230px] lg:w-[230px]" aria-hidden="true" />
      <span className="orbit-ring orbit-ring--2 absolute inset-0 m-auto h-[172px] w-[172px] rounded-full border border-gold/30 lg:h-[300px] lg:w-[300px]" aria-hidden="true" />
      <span className="orbit-ring orbit-ring--3 absolute inset-0 m-auto h-[212px] w-[212px] rounded-full border border-gold/15 lg:h-[360px] lg:w-[360px]" aria-hidden="true" />

      <div className="absolute left-1/2 top-1/2 flex h-[96px] w-[96px] lg:h-[112px] lg:w-[112px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-1.5 rounded-full border border-gold/40 bg-gold/[0.06] text-gold [&_svg]:h-7 [&_svg]:w-7 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:stroke-[1.8]">
        <span className="orbit-glow pointer-events-none absolute inset-0 rounded-full" aria-hidden="true" />
        <LogoMark />
        <span dir="ltr" className="font-en whitespace-nowrap text-[calc(6.5px*var(--ui-scale,1))] font-bold tracking-[0.12em] text-goldBright lg:text-[calc(7.5px*var(--ui-scale,1))]">{o.orbit}</span>
      </div>

      {o.cards.map((card, i) => (
        <div key={card.title} className={'orbit-slot orbit-slot--' + (i + 1) + ' absolute inset-0'}>
          <div
            className={
              'absolute ' +
              (i === 0
                ? 'start-0 top-0 lg:start-2'
                : i === 1
                  ? 'end-0 bottom-9 lg:end-0 lg:top-1/2 lg:-translate-y-1/2 lg:bottom-auto'
                  : 'inset-x-0 bottom-0 mx-auto hidden w-fit lg:block')
            }
          >
            <div className={'orbit-upright orbit-upright--' + (i + 1)}>
              <div className={'orbit-float orbit-float--' + (i + 1)}>
                <div
                  className={
                    'orbit-card orbit-card--' + (i + 1) + ' flex items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-2 shadow-[0_10px_30px_-20px_rgba(0,0,0,0.9)]'
                  }
                >
                  <span className="grid h-7 w-7 flex-none place-items-center rounded-lg border border-gold/30 bg-gold/[0.07] text-goldBright [&_svg]:h-3.5 [&_svg]:w-3.5">
                    <Icon name={ORBIT_ICONS[i]} />
                  </span>
                  <span>
                    <b className="block text-[calc(11px*var(--ui-scale,1))] leading-tight text-ink">{card.title}</b>
                    <small className="block text-[calc(9.5px*var(--ui-scale,1))] leading-tight text-ink3">{card.sub}</small>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Face() {
  return (
    <span className="grid h-7 w-7 place-items-center rounded-full border border-line bg-surface2 text-ink2 [&_svg]:h-3.5 [&_svg]:w-3.5">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8.6" r="3.4" />
        <path d="M5.2 20c1.1-3.2 3.6-4.9 6.8-4.9s5.7 1.7 6.8 4.9" />
      </svg>
    </span>
  );
}

export function Landing() {
  const { t } = useI18n();
  const l = t.landing;
  const { s } = useStore();
  /* the three cards under the hero describe screens only a member can open, so a visitor is sent to the sign-up
     instead of a page that would bounce them back here */
  const signedIn = s.signedIn;

  return (
    /* The orbit's cards are rotated, so their bounding box reaches a few pixels past the column at some points of
       the sweep. Clipping the horizontal axis keeps that decoration from widening the page on a phone. */
    <div className="landing flex min-h-screen flex-col bg-page" style={{ overflowX: 'clip' }}>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-topbar max-w-none items-center gap-3 px-4 lg:h-[72px] lg:px-8">
          <Brand gold />
          <div className="ms-auto flex items-center gap-2 lg:gap-2.5">
            <PrefsSwitch />
            {/* one label at both widths: the visitor's way in reads «دخول» on the phone and on the desktop */}
            <Link to="/login" className="hidden h-9 items-center rounded-full border border-line px-4 text-meta font-semibold text-ink2 lg:flex">
              {l.nav.login}
            </Link>
            <Link to="/register" className="hidden h-9 items-center rounded-full bg-goldgrad px-4 text-meta font-bold text-goldInk shadow-goldBtn lg:flex">
              {l.nav.start}
            </Link>
            <Link to="/login" className="flex h-9 items-center rounded-full border border-line px-4 text-meta font-semibold text-ink2 lg:hidden">
              {l.nav.login}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1260px] flex-1 px-4 pb-10 lg:px-8 lg:pb-7">
        <section className="pt-7 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-8 lg:pt-5">
          <div className="text-start">
            <span className="text-[calc(11px*var(--ui-scale,1))] font-bold text-gold">{l.hero.eyebrow}</span>
            <h1 className="mb-0 mt-2 text-[calc(30px*var(--ui-scale,1))] font-bold leading-[1.35] lg:text-[calc(42px*var(--ui-scale,1))] lg:leading-[1.45]">
              {l.hero.titleA}
              <br />
              <span className="text-goldBright">{l.hero.titleB}</span>
            </h1>
            <p className="mb-0 mt-3 max-w-[46ch] text-sm2 leading-[1.95] text-ink2 lg:me-auto lg:max-w-[400px] lg:text-base2">{l.hero.body}</p>

            <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-start lg:gap-5">
              <Link
                to="/register"
                className="flex h-12 w-full items-center justify-center rounded-[10px] bg-goldgrad px-6 text-base2 font-bold text-goldInk shadow-goldBtn lg:w-[230px]"
              >
                {l.hero.cta}
              </Link>
              <p className="mb-0 text-center text-sm2 text-ink3 lg:text-start">
                {l.hero.haveAccount}{' '}
                <Link to="/login" className="font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-gold">
                  {l.hero.signIn}
                </Link>
              </p>
            </div>

            <div className="mt-4 flex items-center justify-center gap-2.5 lg:justify-start">
              <span className="flex -space-x-2 space-x-reverse">
                <Face />
                <Face />
                <Face />
              </span>
              <span className="text-[calc(11px*var(--ui-scale,1))] text-ink3">{l.hero.proof}</span>
            </div>
          </div>

          <Orbit />
        </section>

        <section className="mt-7 lg:mt-6 lg:mx-auto lg:max-w-[720px]">
          <div className="text-start">
            <span className="text-[calc(11px*var(--ui-scale,1))] font-bold text-gold">{l.section.eyebrow}</span>
            <h2 className="mb-0 mt-2 text-title font-bold">{l.section.title}</h2>
            <p className="mb-0 mt-1.5 text-meta text-ink3">{l.section.sub}</p>
          </div>

          <div className="mt-4 flex flex-col gap-2.5 lg:mt-5 lg:grid lg:grid-cols-3 lg:items-stretch lg:gap-4">
            {l.section.cards.map((card, i) => (
              <Link
                key={card.title}
                to={signedIn ? SECTION_LINKS[i] : '/register'}
                className="land-card flex flex-col rounded-xl border border-line bg-surface px-3.5 py-3 transition-colors hover:border-gold/40 lg:px-5 lg:py-5"
              >
                <div className="flex items-start gap-2.5 lg:flex-col lg:gap-3">
                  <span className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-gold/30 bg-gold/[0.07] text-goldBright lg:me-auto [&_svg]:h-4 [&_svg]:w-4">
                    <Icon name={ORBIT_ICONS[i]} />
                  </span>
                  <div className="min-w-0 lg:w-full lg:text-start">
                    <b className="block text-sm2 text-ink lg:text-base2">{card.title}</b>
                    <p className="mb-0 mt-1 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.8] text-ink3 lg:text-meta">{card.body}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="land-band mt-5 rounded-2xl border border-gold/25 bg-surface px-4 py-4 lg:mt-6 lg:flex lg:items-center lg:justify-between lg:px-7 lg:py-5">
          <div className="text-start">
            <span className="text-[calc(11px*var(--ui-scale,1))] font-bold text-gold">{l.band.eyebrow}</span>
            <h2 className="mb-0 mt-2 text-[calc(20px*var(--ui-scale,1))] font-bold lg:text-title">{l.band.title}</h2>
          </div>
          <Link
            to="/register"
            className="mt-3.5 flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-goldgrad px-5 text-base2 font-bold text-goldInk shadow-goldBtn lg:mt-0 lg:min-w-[180px] lg:px-6"
          >
            {l.band.cta}
            <span aria-hidden="true" className="hidden lg:inline">{l.band.arrow}</span>
          </Link>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-none flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4 py-3.5 text-[calc(11px*var(--ui-scale,1))] text-ink3 lg:flex-row-reverse lg:justify-between lg:px-8 lg:py-5">
          <nav className="flex flex-wrap items-center justify-center gap-2.5 lg:gap-5" aria-label={t.nav.aria}>
            <Link to="/terms" className="tap24 text-ink2 underline-offset-4 hover:underline">
              {l.footer.terms}
            </Link>
            <Link to="/pricing" className="tap24 text-ink2 underline-offset-4 hover:underline">
              {l.footer.pricing}
            </Link>
            <Link to="/privacy" className="tap24 text-ink2 underline-offset-4 hover:underline">
              {l.footer.privacy}
            </Link>
            <Link to="/support" className="tap24 text-ink2 underline-offset-4 hover:underline">
              {l.footer.contact}
            </Link>
            <Link to="/sitemap" className="tap24 text-ink2 underline-offset-4 hover:underline">
              {l.footer.sitemap}
            </Link>
            <Link to="/rooms" className="tap24 text-ink2 underline-offset-4 hover:underline">
              {t.rooms.title}
            </Link>
          </nav>
          <span>{l.footer.rights}</span>
        </div>
      </footer>
    </div>
  );
}
