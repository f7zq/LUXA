import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import { readConsent, saveConsent, type Consent } from '../consent';

/* The agreement step at the foot of the terms page. The button stays disabled until the reader has actually
   reached the end of the document, and it says why. Agreeing records the moment on this device and hands the
   reader back to the form they came from. */
export function ConsentGate({ from }: { from: string }) {
  const { t, lang } = useI18n();
  const copy = t.legal.consent;
  const navigate = useNavigate();
  const [atEnd, setAtEnd] = useState(false);
  const [record, setRecord] = useState<Consent | null>(() => readConsent());

  useEffect(() => {
    /* The end of the terms is the end of the document's own content, so the reader is not asked to scroll
       into the space the bar reserves below the footer. */
    const measure = () => {
      const foot = document.querySelector('footer');
      const end = foot ? foot.getBoundingClientRect().bottom : document.documentElement.scrollHeight - window.scrollY;
      setAtEnd(end <= window.innerHeight + 8);
    };
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);

  const agreedAt = record
    ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(record.at),
      )
    : '';

  const accept = () => {
    if (!record) setRecord(saveConsent());
    navigate(from, { replace: true });
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-2.5 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p id="consent-state" className="m-0 text-[11px] leading-[1.8] text-ink3 sm:flex-1">
          {record ? `${copy.acceptedOn} ${agreedAt}` : atEnd ? copy.ready : copy.hint}
        </p>
        <div className="flex items-center justify-between gap-4 sm:justify-end">
          <Link to={from} className="text-meta text-ink2 underline decoration-line underline-offset-4 hover:decoration-gold">
            {copy.backLink}
          </Link>
          <button
            type="button"
            onClick={accept}
            disabled={!atEnd && !record}
            aria-describedby="consent-state"
            className="h-11 shrink-0 rounded-[10px] bg-goldgrad px-5 text-sm2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3 disabled:shadow-none"
          >
            {copy.accept}
          </button>
        </div>
      </div>
    </div>
  );
}
