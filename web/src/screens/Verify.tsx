import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Brand } from '../ui/Brand';
import { PrefsSwitch } from '../ui/PrefsSwitch';
import { AccountSteps } from '../ui/AccountSteps';
import { useI18n } from '../i18n';
import { useStore } from '../store';

/* رمز التأكيد — الخطوة الثانية. محاكاة محلية صريحة: الرمز معروض على الشاشة نفسها، ولم تُرسل أي
   رسالة، والنص يقول ذلك بوضوح. الرمز تنتهي صلاحيته بعد عشر دقائق ويمكن إنشاء رمز جديد. */
export function Verify() {
  const { t } = useI18n();
  const d = t.accountFlow;
  const { s, confirmContact, newCode } = useStore();
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  if (!s.account) return <Navigate to="/register" replace />;
  if (s.account.contactConfirmed) return <Navigate to="/welcome" replace />;

  return (
    <div className="relative min-h-screen bg-page">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72"
        style={{ background: 'radial-gradient(65% 100% at 50% 0%, color-mix(in srgb, var(--gold) 13%, transparent), transparent)' }}
      />
      <header className="relative z-10 mx-auto flex w-full max-w-[430px] items-center justify-between px-5 pt-5">
        <Brand gold />
        <PrefsSwitch />
      </header>

      <main className="relative z-10 mx-auto w-full max-w-[430px] px-5 pb-12 pt-5">
        <div className="rounded-[18px] border border-line bg-surface p-5 shadow-pop">
          <AccountSteps current={2} />
          <h1 className="m-0 mt-4 text-center text-title font-bold text-ink">{d.codeTitle}</h1>
          <p className="m-0 mt-2 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink3">{d.codeNote}</p>
          <p dir="ltr" className="mt-3 rounded-full border border-line px-3 py-2 text-center text-[calc(12px*var(--ui-scale,1))] text-ink2">
            {s.account.contact}
          </p>

          <div className="mt-3 rounded-[12px] border border-gold/40 bg-surface2 p-4 text-center">
            <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.demoCode}</span>
            <b data-demo-code dir="ltr" className="mt-2 block break-all font-mono text-[calc(18px*var(--ui-scale,1))] tracking-[0.22em] text-goldBright">
              {s.account.code}
            </b>
            <p className="mb-0 mt-2 text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.codeExpiry}</p>
          </div>

          <div className="mt-3 rounded-[12px] border border-line bg-surface p-3.5">
            <h2 className="m-0 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.lostTitle}</h2>
            <p className="m-0 mt-1 text-[calc(10px*var(--ui-scale,1))] leading-[1.9] text-ink3">{d.lostBody}</p>
            <p className="m-0 mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[calc(10px*var(--ui-scale,1))]">
              <Link to="/login" className="tap24 font-semibold text-goldBright">
                {d.lostLogin}
              </Link>
              <Link to="/settings/access/devices" className="tap24 font-semibold text-goldBright">
                {d.lostDevices}
              </Link>
            </p>
          </div>

          <form
            className="mt-4 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.length < 8) setError(d.codeLength);
              else if (confirmContact(code)) nav('/welcome');
              else setError(d.codeError);
            }}
          >
            <label className="flex flex-col gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">
              {d.codeLabel}
              <input
                autoComplete="one-time-code"
                inputMode="text"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={14}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                  setError('');
                }}
                dir="ltr"
                className={
                  'h-12 rounded-[10px] border bg-field px-3 text-center font-mono text-[calc(17px*var(--ui-scale,1))] tracking-[0.18em] text-ink outline-none focus:border-gold ' +
                  (error ? 'border-danger' : 'border-line')
                }
              />
            </label>
            {error ? (
              <p role="alert" className="m-0 text-[calc(10.5px*var(--ui-scale,1))] text-danger">
                {error}
              </p>
            ) : null}
            <p className="m-0 text-[calc(10px*var(--ui-scale,1))] text-ink3">
              {d.codeLengthHint}{' '}
              <Link to="/support" className="tap24 font-semibold text-goldBright">
                {d.codeHelp}
              </Link>
            </p>
            <button
              disabled={code.length < 8}
              className="h-12 rounded-[10px] bg-goldgrad text-[calc(13px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn disabled:opacity-50"
            >
              {d.continue}
            </button>
            <button
              type="button"
              className="h-10 text-[calc(11px*var(--ui-scale,1))] text-ink2 underline"
              onClick={() => {
                newCode();
                setCode('');
                setError('');
              }}
            >
              {d.newCode}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
