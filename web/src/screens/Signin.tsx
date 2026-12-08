import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Brand } from '../ui/Brand';
import { PrefsSwitch } from '../ui/PrefsSwitch';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';

/* تسجيل الدخول — صفحة مستقلة ببنيتها الخاصة: شريط علوي فيه الشعار ومفاتيح التفضيلات، وبطاقة
   واحدة في المنتصف فيها وسيلة الاتصال وكلمة المرور. الدخول يتحقق من الحساب المحلي المخزّن،
   والخطأ يظهر في مكانه تحت الحقل. */
export function Signin() {
  const { t } = useI18n();
  const d = t.accountFlow;
  const a = t.auth.login;
  const nav = useNavigate();
  const loc = useLocation();
  const { s, signIn, loadDemo } = useStore();
  /* the page the visitor asked for before signing in, if the guard sent them here */
  const next = (loc.state as { from?: string } | null)?.from ?? '/';

  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!contact.trim() || !password) {
      setError(d.mismatch);
      return;
    }
    setBusy(true);
    try {
      const ok = await signIn(contact, password);
      if (ok) nav(next, { replace: true });
      else setError(d.mismatch);
    } finally {
      setBusy(false);
    }
  }

  const field =
    'h-11 w-full rounded-[10px] border bg-field px-3 text-[calc(13px*var(--ui-scale,1))] text-ink outline-none focus:border-gold ';

  return (
    <div className="relative flex min-h-screen flex-col bg-page">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-72"
        style={{ background: 'radial-gradient(65% 100% at 50% 100%, color-mix(in srgb, var(--gold) 12%, transparent), transparent)' }}
      />
      <header className="relative z-10 mx-auto flex w-full max-w-[400px] items-center justify-between px-5 pt-5">
        <Brand gold />
        <PrefsSwitch />
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-[400px] flex-1 place-items-center px-5 pb-14 pt-6">
        <div className="w-full rounded-[18px] border border-line bg-surface p-6 shadow-pop">
          <h1 className="m-0 text-center text-title font-bold text-ink">{a.title}</h1>
          <p className="m-0 mt-1.5 text-center text-[calc(11.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.sub}</p>

          <form onSubmit={submit} className="mt-4 flex flex-col gap-3.5" noValidate>
            <label className="flex flex-col gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">
              {d.contactLabel}
              <input
                value={contact}
                onChange={(e) => {
                  setContact(e.target.value);
                  setError('');
                }}
                dir="ltr"
                autoComplete="username"
                inputMode="email"
                placeholder={s.account?.kind === 'phone' ? '+201000000000' : 'name@example.com'}
                className={field + (error ? 'border-danger' : 'border-line')}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">
              {a.password}
              <span className="relative">
                <input
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={field + 'pe-11 ' + (error ? 'border-danger' : 'border-line')}
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? a.hidePassword : a.showPassword}
                  aria-pressed={show}
                  className="absolute end-1 top-0 grid h-11 w-10 hit44 place-items-center text-ink2"
                >
                  <Icon name={show ? 'eyeOff' : 'eye'} size={16} />
                </button>
              </span>
            </label>
            {error ? (
              <p role="alert" className="m-0 text-[calc(10.5px*var(--ui-scale,1))] text-danger">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy}
              className="h-12 rounded-[10px] bg-goldgrad text-[calc(13px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn disabled:opacity-50"
            >
              {busy ? d.busy : a.submit}
            </button>
            <Link to="/reset" className="tap24 text-center text-[calc(11px*var(--ui-scale,1))] text-ink2 underline">
              {a.forgot}
            </Link>
          </form>

          <button
            type="button"
            onClick={() => {
              loadDemo();
              nav('/', { replace: true });
            }}
            className="mt-3 h-11 w-full rounded-[10px] border border-gold/45 bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright"
          >
            {a.demo}
          </button>
          <p className="mb-0 mt-1.5 text-center text-[calc(9.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{a.demoNote}</p>

          <p className="mb-0 mt-5 border-t border-line pt-4 text-center text-[calc(11px*var(--ui-scale,1))] text-ink3">
            {a.noAccount}{' '}
            <Link to="/register" className="hit44 tap24 font-semibold text-goldBright">
              {a.create}
            </Link>
          </p>

          <p className="mb-0 mt-2 text-center text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">
            {a.helpLead}{' '}
            <Link to="/support" className="hit44 tap24 font-semibold text-goldBright">
              {a.helpLink}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
