import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';

/* A long post folds to three lines with one gold line under it to open the rest, and the same line closes it
   again. The measurement only happens while the text is folded, so the button never argues with itself. */
export function ClampText({ text, className = '' }: { text: string; className?: string }) {
  const { t } = useI18n();
  const d = t.clamp;
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState(false);
  const ref = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    if (open) return;
    const el = ref.current;
    if (!el) return;
    const check = () => setOver(el.scrollHeight - el.clientHeight > 2);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [text, open]);

  const folded = !open;
  return (
    <>
      <p
        ref={ref}
        className={'m-0 whitespace-pre-wrap break-words ' + className}
        style={
          folded
            ? { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 3, overflow: 'hidden' }
            : undefined
        }
      >
        {text}
      </p>
      {over || open ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="mt-1 self-start text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
        >
          {open ? d.less : d.more}
        </button>
      ) : null}
    </>
  );
}
