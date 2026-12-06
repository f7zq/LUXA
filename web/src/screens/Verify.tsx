import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../ui/AuthLayout';
import { AuthBadge, EnvelopeIcon } from '../ui/AuthBits';
import { readRegisterDraft } from '../draft';
import { useI18n } from '../i18n';

/* 34 · verify email (390) and 35 · verify email (1440).
   The mockup showed a live "resend" button next to a countdown that said it could not be used yet; here the
   button is disabled for the whole countdown and the line below counts down with it. */
const WAIT = 45;

export function Verify() {
  const { t: dict } = useI18n();
  const t = dict.auth.verify;
  const [email] = useState(() => readRegisterDraft().email ?? 'mostafa@example.com');
  const [left, setLeft] = useState(WAIT);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (left <= 0) return;
    const id = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left]);

  const resend = () => {
    setLeft(WAIT);
    setSent(true);
  };

  return (
    <AuthLayout>
      <div className="text-center">
        <AuthBadge>
          <EnvelopeIcon />
        </AuthBadge>
        <h1 className="mb-0 mt-4 text-title font-bold">{t.title}</h1>
        <p className="mb-0 mt-2 text-sm2 leading-[1.9] text-ink3">{t.sub}</p>
      </div>

      <p dir="ltr" className="mx-auto mb-0 mt-4 max-w-full truncate rounded-full border border-line bg-surface px-3.5 py-1.5 text-center text-sm2 text-ink2">
        {email}
      </p>

      <button
        type="button"
        onClick={resend}
        disabled={left > 0}
        className="mt-5 h-12 rounded-[10px] bg-goldgrad text-base2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3 disabled:shadow-none"
      >
        {t.resend}
      </button>

      <p role="status" className="mb-0 mt-2 text-center text-[11px] leading-[1.8] text-ink3">
        {sent && left === WAIT ? t.sent + ' ' : ''}
        {left > 0 ? `${t.resendIn} ${left} ${t.resendUnit}` : t.resendReady}
      </p>

      <p className="mb-0 mt-4 text-center text-sm2 text-ink3">
        <Link to="/login" className="font-semibold text-goldBright">
          {t.back}
        </Link>
      </p>
    </AuthLayout>
  );
}
