import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Brand } from './Brand';
import { PrefsSwitch } from './PrefsSwitch';
import { Shell } from './Shell';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { imgFailed } from './img';

/* The crash fallback. A render error anywhere below this boundary replaces the screen with this card instead of a
   blank page: the mascot, the mark, one line saying what happened, and two ways out, retry and home. It sits inside
   the language and theme providers, so the card still speaks the reader's language and follows their theme. */

function Fallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  const d = t.errorPage;
  const { s } = useStore();

  const card = (
    <section className="mx-auto flex w-full max-w-[400px] flex-col items-center gap-2.5 text-center">
      <img loading="lazy" decoding="async" onError={imgFailed} src="/images/think.webp" alt={d.mascotAlt} className="h-[112px] w-auto select-none lg:h-[136px]" draggable={false} />
      <span
        aria-hidden="true"
        className="grid h-11 w-11 place-items-center rounded-full border border-gold/45 bg-gold/10 font-en text-[calc(22px*var(--ui-scale,1))] font-black leading-none text-goldBright"
      >
        {d.mark}
      </span>
      <h1 className="m-0 text-title font-bold text-ink">{d.title}</h1>
      <p className="m-0 max-w-[300px] text-[calc(12px*var(--ui-scale,1))] leading-[1.9] text-ink2">{d.body}</p>
      <div className="mt-2.5 flex flex-col items-center gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onRetry}
          className="h-11 rounded-[10px] bg-goldgrad px-6 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
        >
          {d.retry}
        </button>
        <button
          type="button"
          onClick={() => window.location.assign('/')}
          className="h-11 rounded-[10px] border border-line bg-surface2 px-6 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink2"
        >
          {d.home}
        </button>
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
      <header className="relative z-10 mx-auto flex w-full max-w-[430px] items-center justify-between px-5 pt-5">
        <Brand gold />
        <PrefsSwitch />
      </header>
      <main className="relative z-10 mx-auto w-full max-w-[430px] px-5 pb-12 pt-10">{card}</main>
    </div>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    /* Kept in the console only: this build has no server to report to. */
    console.error('Kalimira render error', error, info.componentStack);
  }

  render() {
    if (this.state.failed) return <Fallback onRetry={() => this.setState({ failed: false })} />;
    return this.props.children;
  }
}
