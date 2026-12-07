import { useEffect } from 'react';
import { useI18n } from '../i18n';
import { markTermsSeen, saveConsent } from '../consent';

/* The terms open over the sign-up form, so agreeing never leaves the page and never hides the box behind a trip
   to another screen. Accepting here records the same agreement the terms page records: the moment, on this
   device, against this revision of the document. */
export function TermsDialog({ onClose, onAccept }: { onClose: () => void; onAccept: () => void }) {
  const { t } = useI18n();
  const doc = t.legal.terms;
  const copy = t.legal.consent;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const accept = () => {
    markTermsSeen();
    saveConsent();
    onAccept();
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
    >
      <div className="flex max-h-[86vh] w-full max-w-[620px] flex-col overflow-hidden rounded-[14px] border border-line bg-surface shadow-pop">
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="m-0 text-base2 font-bold text-ink">{doc.title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="grid h-8 w-8 flex-none place-items-center rounded-full border border-line text-ink3"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col overflow-y-auto px-4 py-3.5">
          <p className="m-0 text-[11px] text-ink3">{doc.updated}</p>
          <p className="mb-0 mt-2.5 text-[12px] leading-[1.9] text-ink2">{doc.intro}</p>
          {doc.sections.map((section) => (
            <section key={section.title} className="mt-5">
              <h3 className="m-0 text-[12.5px] font-bold text-ink">{section.title}</h3>
              {section.body.map((paragraph) => (
                <p key={paragraph} className="mb-0 mt-1.5 text-[12px] leading-[1.9] text-ink2">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-3">
          <button
            type="button"
            onClick={accept}
            className="h-11 shrink-0 rounded-[10px] bg-goldgrad px-5 text-sm2 font-bold text-goldInk shadow-goldBtn"
          >
            {copy.accept}
          </button>
        </div>
      </div>
    </div>
  );
}
