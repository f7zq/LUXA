import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  const [term, setTerm] = useState('');
  const links = [
    { to: '/dictionary', label: t.dictionary.title },
    { to: '/library', label: t.library.title },
    { to: '/games', label: t.games.title },
    { to: '/community/hub', label: t.communityHub.title },
    { to: '/practice', label: t.practice.title },
  ];

  const card = (
    <section className="mx-auto flex w-full max-w-[400px] flex-col items-center gap-2.5 text-center sm:max-w-[470px] lg:max-w-[560px]">
      {/* the identity is black and gold only: the figure carries the screen, with a soft gold glow and a hairline
          under it instead of an illustration in other colours */}
      <span className="relative mt-2 flex flex-col items-center">
        <span aria-hidden="true" className="pointer-events-none absolute -inset-x-10 -top-6 h-28 rounded-full bg-gold/10 blur-2xl" />
        <span dir="ltr" className="relative font-en text-[calc(58px*var(--ui-scale,1))] font-black leading-none tracking-[0.06em] text-goldBright lg:text-[calc(68px*var(--ui-scale,1))]">
          {d.figure}
        </span>
        <span aria-hidden="true" className="mt-2.5 h-px w-20 bg-gold/50" />
      </span>
      <h1 className="m-0 text-title font-bold text-ink">{d.title}</h1>
      <p className="m-0 max-w-[300px] text-[calc(12px*var(--ui-scale,1))] leading-[1.9] text-ink2">{d.body}</p>
      {/* a wrong address is a dead end unless the reader can search from it: the field hands the term to the
          search screen, and the chips below are the five places a reader actually lands on */}
      <form
        className="mt-2 flex w-full items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          const value = term.trim();
          if (value) nav('/search?q=' + encodeURIComponent(value));
        }}
      >
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder={d.searchPh}
          aria-label={d.searchPh}
          className="h-10 min-w-0 flex-1 rounded-[10px] border border-line bg-surface2 px-3 text-[calc(12px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3/70 focus-visible:border-gold/60"
        />
        <button
          type="submit"
          className="h-10 flex-none rounded-[10px] border border-gold/45 bg-gold/[0.09] px-4 text-[calc(12px*var(--ui-scale,1))] font-bold text-goldBright"
        >
          {d.searchGo}
        </button>
      </form>
      <button
        type="button"
        onClick={() => nav('/')}
        className="mt-1.5 h-11 w-full rounded-[10px] bg-goldgrad px-6 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
      >
        {d.home}
      </button>
      <div className="mt-2 flex w-full flex-col items-center gap-1.5">
        <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.linksTitle}</span>
        <div className="flex flex-wrap justify-center gap-1.5">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="rounded-full border border-line bg-surface2 px-3 py-1.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
            >
              {l.label}
            </Link>
          ))}
        </div>
      </div>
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
