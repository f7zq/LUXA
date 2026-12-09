import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../ui/AuthLayout';
import { AuthBadge, EnvelopeIcon } from '../ui/AuthBits';
import { useI18n } from '../i18n';
import { useStore } from '../store';

/* 38 · password reset (390) and 39 · password reset (1440). Nothing is sent: the button says what would happen
   and the screen keeps the address the visitor typed. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Reset() {
  const { t: dict, lang } = useI18n();
  const t = dict.auth.reset;
  const navigate = useNavigate();
  const { s } = useStore();
  const fieldAlign = lang === 'ar' ? 'text-end' : 'text-start';
  const [email, setEmail] = useState('');
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) {
      setErr(t.errEmail);
      setSent(false);
      return;
    }
    /* Only the account this browser holds can be given a new password, so an unknown address is said out loud
       here instead of walking the reader to a form that cannot finish. */
    const typed = email.trim().toLowerCase();
    if (!s.account || typed !== s.account.contact) {
      setErr(t.errNoAccount);
      setSent(false);
      return;
    }
    setErr('');
    setSent(true);
    navigate('/reset/new', { state: { contact: typed } });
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

      <form className="mt-5 flex flex-col" onSubmit={submit} noValidate>
        <label htmlFor="reset-email" className="mb-1.5 block text-meta text-ink2">
          {t.email}
        </label>
        <input
          id="reset-email"
          type="email"
          dir="ltr"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t.emailPlaceholder}
          aria-label={t.emailPlaceholder}
          aria-invalid={!!err}
          className={`h-12 rounded-[10px] border bg-field px-4 text-base2 text-ink placeholder:text-ink3 focus:outline-none ${fieldAlign} ${err ? 'border-danger/60 focus:border-danger' : 'border-line focus:border-gold/50'}`}
        />
        {err ? (
          <span role="alert" className="mt-1.5 text-meta text-danger">
            {err}
          </span>
        ) : null}

        <button type="submit" className="mt-4 h-12 rounded-[10px] bg-goldgrad text-base2 font-bold text-goldInk shadow-goldBtn">
          {t.submit}
        </button>

        {sent ? (
          <p role="status" className="mb-0 mt-3 rounded-[10px] border border-line bg-surface px-3 py-2 text-center text-meta leading-[1.8] text-ink2">
            {t.sent}
          </p>
        ) : null}

        <p className="mb-0 mt-3 text-center text-meta leading-[1.8] text-ink3">
          {t.helpLine}{' '}
          <Link to="/support" className="tap24 font-semibold text-goldBright">
            {t.helpLink}
          </Link>
        </p>

        <p className="mb-0 mt-4 text-center text-sm2 text-ink3">
          {t.haveAccount}{' '}
          <Link to="/login" className="tap24 font-semibold text-goldBright">
            {t.signIn}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
