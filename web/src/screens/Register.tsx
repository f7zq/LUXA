import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../ui/AuthLayout';
import { useI18n } from '../i18n';
import { readConsent } from '../consent';

/* 32 · create account (390) and 33 · create account (1440).
   Same frame, field and button as the sign-in screen, so the two read as one flow. The strength meter is drawn
   from the approved mockup; it is static because there is no server to measure anything. */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DRAFT = 'luxa.register.draft';

/* What the visitor had typed, so opening the terms in the same tab and coming back does not empty the form. */
function readDraft(): { username?: string; email?: string; password?: string } {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(DRAFT) ?? '{}');
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function Register() {
  const { t: dict, lang } = useI18n();
  const t = dict.auth.register;
  const fieldAlign = lang === 'ar' ? 'text-end' : 'text-start';
  const [draft] = useState(readDraft);
  const [username, setUsername] = useState(draft.username ?? 'mostafa_eg');
  const [email, setEmail] = useState(draft.email ?? 'mostafa@example.com');
  const [password, setPassword] = useState(draft.password ?? 'luxa-preview');
  const [agreed, setAgreed] = useState(() => readConsent() !== null);
  const [show, setShow] = useState(false);
  const [notice, setNotice] = useState('');
  const [err, setErr] = useState<{ username?: string; email?: string; password?: string }>({});

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT, JSON.stringify({ username, email, password }));
    } catch {
      /* storage can be blocked; the form still works without the draft */
    }
  }, [username, email, password]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) return;
    const next: { username?: string; email?: string; password?: string } = {};
    if (!username.trim()) next.username = dict.auth.login.errPassword;
    if (!EMAIL.test(email.trim())) next.email = dict.auth.login.errEmail;
    if (!password.trim()) next.password = dict.auth.login.errPassword;
    setErr(next);
    setNotice(Object.keys(next).length ? '' : dict.auth.login.notice);
  };

  return (
    <AuthLayout dense>
      <div className="text-center">
        <h1 className="m-0 text-title font-bold">{t.title}</h1>
        <p className="mb-0 mt-2 text-sm2 leading-[1.8] text-ink3">{t.sub}</p>
      </div>

      <form className="mt-5 flex flex-col" onSubmit={submit} noValidate>
        <label htmlFor="reg-username" className="mb-1.5 block text-meta text-ink2">
          {t.username}
        </label>
        <div className="relative">
          <input
            id="reg-username"
            dir="ltr"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={t.usernamePlaceholder}
            className={`h-12 w-full rounded-[10px] border border-line bg-field px-4 pe-16 text-base2 text-ink placeholder:text-ink3 focus:border-gold/50 focus:outline-none ${fieldAlign}`}
          />
          <span className="pointer-events-none absolute inset-y-0 end-3 my-auto grid h-6 place-items-center text-[11px] font-semibold text-ok">
            {t.available}
          </span>
        </div>

        <label htmlFor="reg-email" className="mb-1 mt-3 block text-meta text-ink2">
          {t.email}
        </label>
        <input
          id="reg-email"
          type="email"
          dir="ltr"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={dict.auth.login.emailPlaceholder}
          aria-invalid={!!err.email}
          className={`h-12 rounded-[10px] border border-line bg-field px-4 text-base2 text-ink placeholder:text-ink3 focus:border-gold/50 focus:outline-none ${fieldAlign}`}
        />
        {err.email ? (
          <span role="alert" className="mt-1.5 text-meta text-danger">
            {err.email}
          </span>
        ) : null}

        <label htmlFor="reg-password" className="mb-1 mt-3 block text-meta text-ink2">
          {t.password}
        </label>
        <div className="relative">
          <input
            id="reg-password"
            type={show ? 'text' : 'password'}
            dir="ltr"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={dict.auth.login.passwordPlaceholder}
            aria-describedby="reg-strength"
            className={`h-12 w-full rounded-[10px] border border-gold/45 bg-field px-4 pe-11 text-base2 tracking-[0.15em] text-ink placeholder:text-ink3 focus:border-gold/70 focus:outline-none ${fieldAlign}`}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? dict.auth.login.hidePassword : dict.auth.login.showPassword}
            aria-pressed={show}
            className="absolute inset-y-0 end-3 my-auto grid h-6 w-6 place-items-center text-ink3"
          >
            <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.6}>
              <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
              <circle cx="12" cy="12" r="3.2" />
            </svg>
          </button>
        </div>

        <div id="reg-strength" className="mt-1.5 flex flex-col gap-1.5">
          <div className="h-1.5 overflow-hidden rounded-full bg-surface2" aria-hidden="true">
            <span className="block h-full w-2/3 rounded-full bg-gold" />
          </div>
          <p className="m-0 text-[11px] leading-[1.8] text-ink3">
            {t.strengthLabel} <b className="font-semibold text-ink2">{t.strengthValue}</b> · {t.strengthHint}
          </p>
        </div>

        <button
          type="submit"
          disabled={!agreed}
          className="mt-3 h-12 rounded-[10px] bg-goldgrad text-base2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3 disabled:shadow-none"
        >
          {t.submit}
        </button>

        <div className="my-3.5 flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-line" />
          <span className="text-[11px] text-ink3">{dict.auth.login.or}</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <button
          type="button"
          onClick={() => setNotice(dict.auth.login.notice)}
          className="flex h-12 items-center justify-center gap-2.5 rounded-[10px] border border-line bg-field text-base2 font-semibold text-ink"
        >
          {dict.auth.login.google}
        </button>

        {notice ? (
          <p role="status" className="mt-3 rounded-[10px] border border-line bg-surface px-3 py-2 text-center text-meta text-ink2">
            {notice}
          </p>
        ) : null}

        <p className="mb-0 mt-3.5 text-center text-sm2 text-ink3">
          {t.haveAccount}{' '}
          <Link to="/login" className="font-semibold text-goldBright">
            {t.signIn}
          </Link>
        </p>

        <div className="mt-2.5 flex items-start gap-2">
          <input
            id="reg-consent"
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            aria-label={t.consentAria}
            aria-required="true"
            className="peer sr-only"
          />
          <label
            htmlFor="reg-consent"
            className="mt-0.5 grid h-[18px] w-[18px] shrink-0 cursor-pointer place-items-center rounded-[5px] border border-line bg-field text-goldInk transition-colors peer-checked:border-gold peer-checked:bg-gold peer-focus-visible:ring-2 peer-focus-visible:ring-gold/40 peer-checked:[&_svg]:opacity-100"
          >
            <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="opacity-0 transition-opacity">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </label>
          <p className="m-0 text-[11px] leading-[1.8] text-ink3">
            {t.consentLead}{' '}
            <Link to="/terms?from=/register" className="text-ink2 underline decoration-line underline-offset-4 hover:decoration-gold">
              {dict.auth.login.termsLink}
            </Link>{' '}
            <Link to="/privacy?from=/register" className="text-ink2 underline decoration-line underline-offset-4 hover:decoration-gold">
              {dict.auth.login.privacyLink}
            </Link>
            .
          </p>
        </div>
      </form>
    </AuthLayout>
  );
}
