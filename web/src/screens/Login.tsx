import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../ui/AuthLayout';
import { useI18n } from '../i18n';

/* 30 · sign in (390) and 31 · sign in (1440).
   The reference screen for the rebuild: tokens, field, primary button, divider and link row all come from here,
   in both languages and both themes. The copy is Modern Standard Arabic or English from src/content, the
   password field carries the focus ring the mockup shows, and the two controls that cannot work without a
   server say so instead of failing silently. */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true" className="fill-current">
      <path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" opacity=".9" />
      <path d="M12 22c2.7 0 4.9-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1a5.9 5.9 0 0 1-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" opacity=".75" />
      <path d="M6.4 14a6 6 0 0 1 0-3.8V7.6H3.1a10 10 0 0 0 0 8.9L6.4 14z" opacity=".6" />
      <path d="M12 6.1c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.6l3.3 2.6A5.9 5.9 0 0 1 12 6.1z" opacity=".9" />
    </svg>
  );
}

export function Login() {
  const { t: dict, lang } = useI18n();
  const t = dict.auth.login;
  const fieldAlign = lang === 'ar' ? 'text-end' : 'text-start';
  const [email, setEmail] = useState('mostafa@example.com');
  const [password, setPassword] = useState('luxa-preview');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [notice, setNotice] = useState('');
  const [err, setErr] = useState<{ email?: string; password?: string }>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: { email?: string; password?: string } = {};
    if (!EMAIL.test(email.trim())) next.email = t.errEmail;
    if (!password.trim()) next.password = t.errPassword;
    setErr(next);
    setNotice(Object.keys(next).length ? '' : t.notice);
  };

  return (
    <AuthLayout>
      <div className="text-center">
        <h1 className="m-0 text-title font-bold">{t.title}</h1>
        <p className="mb-0 mt-2 text-sm2 leading-[1.8] text-ink3">{t.sub}</p>
      </div>

      <form className="mt-6 flex flex-col" onSubmit={submit} noValidate>
        <label htmlFor="login-email" className="mb-1.5 block text-meta text-ink2">
          {t.email}
        </label>
        <input
          id="login-email"
          type="email"
          dir="ltr"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t.emailPlaceholder}
          aria-invalid={!!err.email}
          aria-describedby={err.email ? 'login-email-err' : undefined}
          className={`h-12 rounded-[10px] border border-line bg-field px-4 text-base2 text-ink placeholder:text-ink3 focus:border-gold/50 focus:outline-none ${fieldAlign}`}
        />
        {err.email ? (
          <span id="login-email-err" role="alert" className="mt-1.5 text-meta text-danger">
            {err.email}
          </span>
        ) : null}

        <label htmlFor="login-password" className="mb-1.5 mt-3.5 block text-meta text-ink2">
          {t.password}
        </label>
        <div className="relative">
          <input
            id="login-password"
            type={show ? 'text' : 'password'}
            dir="ltr"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t.passwordPlaceholder}
            aria-invalid={!!err.password}
            aria-describedby={err.password ? 'login-password-err' : undefined}
            className={`h-12 w-full rounded-[10px] border border-gold/45 bg-field px-4 pe-11 text-base2 tracking-[0.15em] text-ink placeholder:text-ink3 focus:border-gold/70 focus:outline-none ${fieldAlign}`}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? t.hidePassword : t.showPassword}
            aria-pressed={show}
            className="absolute inset-y-0 end-3 my-auto grid h-6 w-6 place-items-center text-ink3"
          >
            <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.6}>
              <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
              <circle cx="12" cy="12" r="3.2" />
            </svg>
          </button>
        </div>
        {err.password ? (
          <span id="login-password-err" role="alert" className="mt-1.5 text-meta text-danger">
            {err.password}
          </span>
        ) : null}

        <div className="mt-2.5 flex items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-meta text-ink2">
            <span className="relative grid h-[18px] w-[18px] place-items-center">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="peer h-[18px] w-[18px] appearance-none rounded-[5px] border border-gold/50 bg-transparent checked:border-gold checked:bg-gold"
              />
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute h-3 w-3 stroke-goldInk opacity-0 peer-checked:opacity-100" fill="none" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 12.5l5 5 11-11" />
              </svg>
            </span>
            <span>{t.remember}</span>
          </label>
          <Link to="/reset" className="text-meta text-ink2 underline-offset-4 hover:underline">
            {t.forgot}
          </Link>
        </div>

        <button type="submit" className="mt-3.5 h-12 rounded-[10px] bg-goldgrad text-base2 font-bold text-goldInk shadow-goldBtn">
          {t.submit}
        </button>

        <p className="mb-0 mt-2.5 text-center text-[11px] leading-[1.9] text-ink3">
          {t.termsPrefix} <Link to="/terms?from=/login" className="text-ink2 underline decoration-line underline-offset-4 hover:decoration-gold">{t.termsLink}</Link>{' '}
          <Link to="/privacy?from=/login" className="text-ink2 underline decoration-line underline-offset-4 hover:decoration-gold">{t.privacyLink}</Link>.
        </p>

        <div className="my-4 flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-line" />
          <span className="text-[11px] text-ink3">{t.or}</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <button
          type="button"
          onClick={() => setNotice(t.notice)}
          className="flex h-12 items-center justify-center gap-2.5 rounded-[10px] border border-line bg-field text-base2 font-semibold text-ink"
        >
          <span className="text-ink2">
            <GoogleMark />
          </span>
          {t.google}
        </button>

        {notice ? (
          <p role="status" className="mt-3 rounded-[10px] border border-line bg-surface px-3 py-2 text-center text-meta text-ink2">
            {notice}
          </p>
        ) : null}

        <p className="mb-0 mt-4 text-center text-sm2 text-ink3">
          {t.noAccount}{' '}
          <Link to="/register" className="font-semibold text-goldBright">
            {t.create}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
