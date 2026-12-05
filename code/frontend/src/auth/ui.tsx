// Shared building blocks for every account screen: page shell, fields, notices and the one submit/error pattern.
import { useState, type FormEvent, type ReactNode } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { ApiError } from './api';
import { MIN_PASSWORD, passwordScore } from './validate';

export class FormError extends Error {}
/** Maps any thrown value to the user's language: a form rule, a known server code, or the generic message. */
export function useErrorText(): (e: unknown) => string {
  const { t } = useSettings();
  return (e) => {
    if (e instanceof FormError) return e.message;
    const k = 'err.' + (e instanceof ApiError ? e.code : '');
    const v = t(k);
    return v === k ? t('errGeneric') : v;
  };
}
/** Runs one async action with a busy flag and a single error message. Throw FormError for a form rule. */
export function useAction() {
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async (fn: () => Promise<void>) => {
    setErr(''); setBusy(true);
    try { await fn(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return { busy, err, run };
}
export function Notice({ kind, children }: { kind: 'ok' | 'error'; children: ReactNode }) {
  return <p className={'notice ' + kind} role={kind === 'error' ? 'alert' : 'status'}>{children}</p>;
}
export const ErrorNotice = ({ msg }: { msg: string }) => (msg ? <Notice kind="error">{msg}</Notice> : null);
export function Shell({ title, children, onSubmit }: { title: string; children: ReactNode; onSubmit?: () => void }) {
  useTitle(title);
  const submit = (e: FormEvent) => { e.preventDefault(); onSubmit?.(); };
  return (
    <form className="stack authform" onSubmit={submit} noValidate>
      <h1>{title}</h1>
      {children}
    </form>
  );
}
type FrameProps = { id: string; label: string; children: ReactNode };
function FieldFrame({ id, label, children }: FrameProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}
type FieldProps = { id: string; label: string; value: string; onChange: (v: string) => void; auto?: string; ltr?: boolean; max?: number; mode?: 'numeric' | 'text'; type?: string; invalid?: boolean; children?: ReactNode };
export function Field({ id, label, value, onChange, auto, ltr, max, mode, type, invalid, children }: FieldProps) {
  return (
    <FieldFrame id={id} label={label}>
      <input id={id} className="input" type={type} dir={ltr ? 'ltr' : undefined} autoComplete={auto} maxLength={max} inputMode={mode} value={value} aria-invalid={invalid} onChange={(e) => onChange(e.target.value)} />
      {children}
    </FieldFrame>
  );
}
export function SelectField({ id, label, value, onChange, options }: { id: string; label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <FieldFrame id={id} label={label}>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="" />
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </FieldFrame>
  );
}
export function PasswordMeter({ pw }: { pw: string }) {
  const { t } = useSettings();
  const sc = passwordScore(pw);
  return (
    <>
      <div className="meter" role="meter" aria-label={t('strength')} aria-valuemin={0} aria-valuemax={4} aria-valuenow={sc}>
        {[0, 1, 2, 3].map((i) => <i key={i} className={i < sc ? 'on s' + sc : ''} />)}
      </div>
      <span className="muted small-note">{t('strength')}: {t('s' + sc)}. {t('hint')}</span>
    </>
  );
}
type PasswordProps = { id: string; label: string; value: string; onChange: (v: string) => void; isNew?: boolean };
export function PasswordField({ id, label, value, onChange, isNew }: PasswordProps) {
  return (
    <Field id={id} label={label} type="password" ltr value={value} onChange={onChange} auto={isNew ? 'new-password' : 'current-password'}>
      {isNew && <PasswordMeter pw={value} />}
    </Field>
  );
}
export const EmailField = ({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) => (
  <Field id={id} label={label} type="email" ltr auto="email" value={value} onChange={onChange} />
);
/** Throws the form-rule message when the password is too short. */
export function requireNewPassword(pw: string, message: string) { if (pw.length < MIN_PASSWORD) throw new FormError(message); }
