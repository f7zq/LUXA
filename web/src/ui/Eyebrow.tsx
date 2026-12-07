/* The English label that rides with an Arabic line. Arabic reads first; the English sits under it small and
   quiet, so the interface speaks Arabic while the English term stays visible where the mockups show it. In
   English the Arabic line is empty and only the label renders. */
export function Eyebrow({ ar, en, className = '' }: { ar: string; en: string; className?: string }) {
  return (
    <span className={`flex flex-col gap-[3px] ${className}`}>
      {ar ? <b className="text-[11px] font-bold leading-tight text-goldBright">{ar}</b> : null}
      <span dir="ltr" className="font-en text-[8.5px] font-semibold uppercase leading-none tracking-[0.16em] text-ink3">
        {en}
      </span>
    </span>
  );
}
