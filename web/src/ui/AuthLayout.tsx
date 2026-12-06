import { Brand } from './Brand';
import { AuroraBackground } from './AuroraBackground';
import { auth } from '../content/strings';

/* The signed-out frame shared by every auth screen (30/31 and the rest of the auth set).
   Mobile: the field photograph sits behind the logo at the top of one column.
   Desktop: the form keeps the start column and the photograph takes the end column with the quote at its foot. */
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen bg-page lg:grid lg:grid-cols-[minmax(0,42%)_minmax(0,58%)]">
      <AuroraBackground />
      <main className="relative z-10 flex min-h-screen flex-col px-6 pb-10">
        {/* mobile photo band */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[240px] overflow-hidden lg:hidden" aria-hidden="true">
          <img src="/images/auth-field.jpg" alt="" className="h-full w-full object-cover object-[50%_60%]" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,11,13,0.3)_0%,rgba(11,11,13,0.62)_40%,rgba(12,12,13,1)_100%)]" />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-[340px] flex-1 flex-col">
          <div className="flex justify-center pb-2 pt-6 lg:pb-10 lg:pt-7">
            <Brand gold />
          </div>
          <div className="flex flex-1 flex-col justify-start pb-2 pt-[200px] lg:justify-center lg:pt-0">{children}</div>
        </div>
      </main>

      <aside className="relative z-10 hidden overflow-hidden lg:block" aria-hidden="true">
        <img src="/images/auth-field.jpg" alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(11,11,13,0.92)_0%,rgba(11,11,13,0.35)_45%,rgba(11,11,13,0.15)_100%)]" />
        <figure className="absolute inset-x-10 bottom-12 m-0 text-end">
          <blockquote className="m-0 text-[22px] font-bold leading-[1.6] text-ink drop-shadow-[0_2px_18px_rgba(0,0,0,0.7)]">
            {auth.quote}
          </blockquote>
          <figcaption className="mt-2 text-meta text-ink2/80">{auth.quoteSource}</figcaption>
        </figure>
      </aside>
    </div>
  );
}
