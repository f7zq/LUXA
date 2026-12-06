import { Brand } from './Brand';
import { PrefsSwitch } from './PrefsSwitch';
import { useI18n } from '../i18n';

/* The signed-out frame shared by every auth screen (30/31 and the rest of the auth set).
   Mobile: the field photograph sits behind the logo at the top of one column.
   Desktop: the form keeps the start column and the photograph takes the end column with the quote at its foot.
   The theme and language switches sit in the corner of the form column on both sizes. */
export function AuthLayout({ children, dense = false }: { children: React.ReactNode; dense?: boolean }) {
  const { t } = useI18n();

  return (
    <div className="relative min-h-screen bg-page lg:grid lg:grid-cols-[minmax(0,42%)_minmax(0,58%)]">
      <main className="relative flex min-h-screen flex-col px-6 pb-10">
        <div className="absolute start-4 top-4 z-20">
          <PrefsSwitch />
        </div>

        {/* mobile photo band */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[240px] overflow-hidden lg:hidden" aria-hidden="true">
          <img src="/images/auth-field.jpg" alt="" className="photo-fade-y h-full w-full object-cover object-[50%_60%]" />
          <div className="photo-fade-y absolute inset-0 photo-band" />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-[340px] flex-1 flex-col">
          <div className="flex justify-center pb-2 pt-6 lg:hidden">
            <Brand gold overPhoto />
          </div>
          <div className="hidden justify-center pb-10 pt-7 lg:flex">
            <Brand gold />
          </div>
          <div className={"flex flex-1 flex-col justify-start pb-2 lg:justify-center lg:pt-0 " + (dense ? "pt-[122px]" : "pt-[200px]")}>{children}</div>
        </div>
      </main>

      <aside className="relative hidden overflow-hidden lg:block" aria-hidden="true">
        <img src="/images/auth-field.jpg" alt="" className="photo-fade-x h-full w-full object-cover" />
        <div className="photo-fade-x absolute inset-0 photo-aside" />
        <figure className="absolute inset-x-10 bottom-12 m-0 text-end">
          <blockquote className="m-0 text-[22px] font-bold leading-[1.6] text-photoInk drop-shadow-[0_2px_18px_rgba(0,0,0,0.7)]">
            {t.auth.quote}
          </blockquote>
          <figcaption className="mt-2 text-meta text-photoInk/80">{t.auth.quoteSource}</figcaption>
        </figure>
      </aside>
    </div>
  );
}
