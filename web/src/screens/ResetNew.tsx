import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../ui/AuthLayout';
import { AuthBadge, CheckIcon } from '../ui/AuthBits';
import { StrengthBar } from '../ui/StrengthBar';
import { useI18n } from '../i18n';
import { useStore } from '../store';

/* 40 · new password (390) and 41 · new password (1440). The mockup drew the meter as three segments on mobile
   and two on desktop for the same state; both sizes now use the one track from StrengthBar. */
const MIN = 12;

export function ResetNew() {
  const { t: dict, lang } = useI18n();
  const t = dict.auth.resetNew;
  const fieldAlign = lang === 'ar' ? 'text-end' : 'text-start';
  const navigate = useNavigate();
  const location = useLocation();
  const { changePassword } = useStore();
  const contact = (location.state as { contact?: string } | null)?.contact ?? '';
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [show, setShow] = useState(false);
  const [showAgain, setShowAgain] = useState(false);
  const [err, setErr] = useState('');

  const ratio = Math.min(1, password.length / 16);
  const value = password.length >= MIN ? t.strengthStrong : password.length >= 8 ? t.strengthMedium : t.strengthWeak;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < MIN) {
      setErr(t.errShort);
      return;
    }
    if (password !== again) {
      setErr(t.errMatch);
      return;
    }
    setErr('');
    const saved = await changePassword(contact, password);
    if (saved !== 'ok') {
      setErr(saved === 'noaccount' ? t.errNoAccount : t.errSave);
      return;
    }
    navigate('/login', { replace: true });
  };

  /* One eye per field, each named for the field it reveals, so a screen reader hears two different buttons. */
  const eyeFor = (on: boolean, toggle: () => void, confirm: boolean) => (
    <button
      type="button"
      onClick={toggle}
      aria-label={
        confirm
          ? on ? dict.auth.login.hideConfirmPassword : dict.auth.login.showConfirmPassword
          : on ? dict.auth.login.hidePassword : dict.auth.login.showPassword
      }
      aria-pressed={on}
      className="hit44 absolute inset-y-0 end-3 my-auto grid h-6 w-6 place-items-center text-ink3"
    >
      <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.7}>
        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
        <circle cx="12" cy="12" r="3.2" />
      </svg>
    </button>
  );

  return (
    <AuthLayout>
      <div className="text-center">
        <AuthBadge>
          <CheckIcon />
        </AuthBadge>
        <h1 className="mb-0 mt-4 text-title font-bold">{t.title}</h1>
        <p className="mb-0 mt-2 text-sm2 leading-[1.9] text-ink3">{t.sub}</p>
      </div>

      <form className="mt-5 flex flex-col" onSubmit={submit} noValidate>
        <label htmlFor="new-password" className="mb-1.5 block text-meta text-ink2">
          {t.password}
        </label>
        <div className="relative">
          <input
            id="new-password"
            type={show ? 'text' : 'password'}
            dir="ltr"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={dict.auth.login.passwordPlaceholder}
            aria-label={dict.auth.login.passwordPlaceholder}
            className={`h-12 w-full rounded-[10px] border border-gold/45 bg-field px-4 pe-11 text-base2 tracking-[0.15em] text-ink placeholder:text-ink3 focus:border-gold/70 focus:outline-none ${fieldAlign}`}
          />
          {eyeFor(show, () => setShow((v) => !v), false)}
        </div>

        <div className="mt-1.5">
          <StrengthBar ratio={ratio} label={t.strengthLabel} value={value} />
        </div>

        <label htmlFor="new-password-again" className="mb-1 mt-3 block text-meta text-ink2">
          {t.confirm}
        </label>
        <div className="relative">
          <input
            id="new-password-again"
            type={showAgain ? 'text' : 'password'}
            dir="ltr"
            autoComplete="new-password"
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            placeholder={dict.auth.login.passwordPlaceholder}
            aria-label={dict.auth.login.passwordPlaceholder}
            aria-invalid={!!err}
            className={`h-12 w-full rounded-[10px] border bg-field px-4 pe-11 text-base2 tracking-[0.15em] text-ink placeholder:text-ink3 focus:outline-none ${fieldAlign} ${err ? 'border-danger/60 focus:border-danger' : 'border-line focus:border-gold/50'}`}
          />
          {eyeFor(showAgain, () => setShowAgain((v) => !v), true)}
        </div>
        {err ? (
          <span role="alert" className="mt-1.5 text-meta text-danger">
            {err}
          </span>
        ) : null}

        <button type="submit" className="mt-4 h-12 rounded-[10px] bg-goldgrad text-base2 font-bold text-goldInk shadow-goldBtn">
          {t.submit}
        </button>

        <p className="mb-0 mt-3 text-center text-[calc(10px*var(--ui-scale,1))] leading-[1.9] text-ink3">
          {t.note}{' '}
          <Link to="/settings/access/devices" className="tap24 font-semibold text-goldBright">
            {t.devices}
          </Link>
        </p>

        <p className="mb-0 mt-2 text-center text-sm2 text-ink3">
          <Link to="/login" className="tap24 font-semibold text-goldBright">
            {t.back}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
