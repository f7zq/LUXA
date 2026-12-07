import { Brand } from './Brand';
import { PrefsSwitch } from './PrefsSwitch';

/* The signed-out frame shared by every auth screen. One shell for all of them: the logo and the two
   preference switches at the top, and one centred card under them. The photograph that used to sit beside
   the form on desktop is gone, so signing in, signing up and recovering a password look like one set. */
export function AuthLayout({ children }: { children: React.ReactNode; dense?: boolean }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-page">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-72"
        style={{ background: 'radial-gradient(65% 100% at 50% 100%, color-mix(in srgb, var(--gold) 12%, transparent), transparent)' }}
      />
      <header className="relative z-10 mx-auto flex w-full max-w-[400px] items-center justify-between px-5 pt-5">
        <Brand gold />
        <PrefsSwitch />
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-[400px] flex-1 place-items-center px-5 pb-14 pt-6">
        <div className="w-full rounded-[18px] border border-line bg-surface p-6 shadow-pop">{children}</div>
      </main>
    </div>
  );
}
