import { useState } from 'react';

/* A small circled question mark beside a field label. Tap or focus opens the hint; it is a button of
   type button so it never submits the surrounding form. */
export function HelpTip({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex align-middle">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="hit44 grid h-4 w-4 place-items-center rounded-full border border-line text-[calc(9px*var(--ui-scale,1))] font-bold leading-none text-ink3 transition-colors hover:border-gold hover:text-goldBright"
      >
        ?
      </button>
      {open ? (
        <span
          role="tooltip"
          className="absolute bottom-5 start-0 z-30 w-44 rounded-[8px] border border-line bg-surface2 px-2.5 py-1.5 text-[calc(10px*var(--ui-scale,1))] font-normal leading-[1.7] text-ink2 shadow-pop"
        >
          {text}
        </span>
      ) : null}
    </span>
  );
}
