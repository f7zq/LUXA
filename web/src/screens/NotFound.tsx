import { useNavigate } from 'react-router-dom';
import { Brand } from '../ui/Brand';
import { PrefsSwitch } from '../ui/PrefsSwitch';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { useStore } from '../store';

/* The 404. A signed-in member sees it inside the app shell, so the way back is the app they know; a visitor who is
   not signed in sees the public frame instead, because the shell is not theirs to navigate. The copy is neutral:
   this page is reachable before any account exists, so it cannot address anyone in a gender. */
export function NotFound() {
  const { t } = useI18n();
  const d = t.notFound;
  const nav = useNavigate();
  const { s } = useStore();

  const card = (
    <section className="mx-auto flex w-full max-w-[400px] flex-col items-center gap-2.5 text-center">
      <img src="/images/think.webp" alt={d.mascotAlt} className="h-[120px] w-auto select-none lg:h-[148px]" draggable={false} />
      <span dir="ltr" className="font-en text-[54px] font-black leading-none tracking-[0.06em] text-goldBright lg:text-[64px]">
        {d.figure}
      </span>
      <h1 className="m-0 text-title font-bold text-ink">{d.title}</h1>
      <p className="m-0 max-w-[300px] text-[12px] leading-[1.9] text-ink2">{d.body}</p>
      <button
        type="button"
        onClick={() => nav('/')}
        className="mt-2.5 h-11 rounded-[10px] bg-goldgrad px-6 text-[12.5px] font-bold text-goldInk shadow-goldBtn"
      >
        {d.home}
      </button>
    </section>
  );

  if (s.signedIn) {
    return (
      <Shell path="*">
        <div className="pt-8 lg:pt-16">{card}</div>
      </Shell>
    );
  }

  return (
    <div className="relative min-h-screen bg-page">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64"
        style={{ background: 'radial-gradient(65% 100% at 50% 0%, color-mix(in srgb, var(--gold) 12%, transparent), transparent)' }}
      />
      <header className="relative z-10 mx-auto flex w-full max-w-[430px] items-center justify-between px-5 pt-5">
        <Brand gold />
        <PrefsSwitch />
      </header>
      <main className="relative z-10 mx-auto w-full max-w-[430px] px-5 pb-12 pt-10 lg:pt-16">{card}</main>
    </div>
  );
}
