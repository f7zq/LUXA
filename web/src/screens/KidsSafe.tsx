import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';

/* The kids mode lock. It is drawn in place of a section the mode does not open, so a direct address lands here
   instead of rendering the screen behind it. Everything it claims is what this build can do: the state lives in
   the browser, and the screen says so in one line rather than implying a real control. */
export function KidsSafe() {
  const { t } = useI18n();
  const d = t.kidsSafe;
  const { s, setPlan } = useStore();
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');

  const submit = () => {
    const typed = code.trim();
    if (!s.parentCode) {
      setErr(d.codeNone);
      return;
    }
    if (typed !== s.parentCode) {
      setErr(d.codeWrong);
      return;
    }
    /* the way out is the plan itself: the parent code takes the account off the kids plan on this browser */
    setErr('');
    setPlan('free');
    nav('/');
  };

  return (
    <Shell path="/kids-lock" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{d.title}</h1>}>
      <div className="flex flex-col gap-3">
        <section className="card flex flex-col gap-3 p-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-11 w-11 flex-none place-items-center rounded-full border border-gold/40 bg-gold/[0.08] text-goldBright">
              <Icon name="key" size={20} />
            </span>
            <b className="text-base2 font-bold text-ink">{d.reason}</b>
          </div>
          <p className="m-0 text-meta leading-[1.9] text-ink2">{d.allowed}</p>
          <p className="m-0 rounded-[9px] border border-gold/40 bg-gold/[0.06] px-3 py-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">
            {d.honest}
          </p>
        </section>

        <section className="card flex flex-col gap-2 p-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">{d.codeLabel}</span>
            <input
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setErr('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
              }}
              placeholder={d.codePlaceholder}
              aria-label={d.codeLabel}
              aria-invalid={Boolean(err)}
              aria-describedby={err ? 'kids-code-error' : undefined}
              className="h-11 w-full rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink placeholder:text-ink3 focus:border-gold"
            />
          </label>
          {err ? (
            <p id="kids-code-error" className="m-0 text-[calc(10.5px*var(--ui-scale,1))] text-danger">
              {err}
            </p>
          ) : null}
          <button
            type="button"
            onClick={submit}
            className="h-11 w-full rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
          >
            {d.codeSubmit}
          </button>
          <Link to="/" className="text-center text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2 underline decoration-line underline-offset-4">
            {d.home}
          </Link>
        </section>
      </div>
    </Shell>
  );
}
