import { useMemo, useState } from 'react';
import { DisabledNote } from '../ui/DisabledNote';
import { Link, useNavigate } from 'react-router-dom';
import { Brand } from '../ui/Brand';
import { PrefsSwitch } from '../ui/PrefsSwitch';
import { AccountSteps } from '../ui/AccountSteps';
import { HelpTip } from '../ui/HelpTip';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { LANGS, type LangCode } from '../locales';
import { passwordRules, contactValid, checkUsername, cleanUsername } from '../accountCrypto';
import { daysInMonth, isoFromParts, validBirthDate, ageYears } from '../birth';
import { readConsent, saveConsent } from '../consent';
import { TermsDialog } from '../ui/TermsDialog';

/* حساب جديد — الخطوة الأولى من ثلاث. كل حقل مطلوب: اللغة والنوع والاسم الأول واسم العائلة وتاريخ
   الميلاد (يوم/شهر/سنة) واسم المستخدم بادئة UR_ ووسيلة الاتصال وكلمة المرور وتأكيدها والبلد
   والمحافظة والموافقة على الشروط. من هو دون السن القانونية يحتاج إقرار ولي الأمر قبل الإنشاء.
   The page is built for this flow only: a single card over a quiet gold glow, with the step track
   on top and inline validation under every field. */
export function Signup() {
  const { t, lang, setLang } = useI18n();
  const d = t.accountFlow;
  const nav = useNavigate();
  const { s, registerAccount } = useStore();

  const [gender, setGender] = useState<'' | 'female' | 'male'>('');
  const [first, setFirst] = useState('');
  const [family, setFamily] = useState('');
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [username, setUsername] = useState('');
  const [kind, setKind] = useState<'email' | 'phone'>('email');
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [country, setCountry] = useState('');
  const [gov, setGov] = useState('');
  const [agreed, setAgreed] = useState(() => readConsent() !== null);
  const [termsOpen, setTermsOpen] = useState(false);
  const [guardian, setGuardian] = useState(false);
  const [busy, setBusy] = useState(false);

  type Field = 'gender' | 'name' | 'birth' | 'username' | 'contact' | 'password' | 'confirm' | 'country' | 'terms' | 'guardian' | 'account';
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const clear = (f: Field) => setErrors((e) => (e[f] ? { ...e, [f]: undefined } : e));

  const fmt = useMemo(() => new Intl.NumberFormat(lang, { useGrouping: false }), [lang]);
  const months = useMemo(
    () => Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(2020, i, 1))),
    [lang],
  );
  /* One clock reading for the whole form: the year list is built from it once instead of every render. */
  const now = useMemo(() => new Date(), []);
  const years = useMemo(() => Array.from({ length: now.getFullYear() - 1899 }, (_, i) => now.getFullYear() - i), [now]);
  const dayCount = daysInMonth(Number(year), Number(month));
  const iso = isoFromParts(day, month, year);
  const minor = validBirthDate(iso) && ageYears(iso) < 18;

  const uname = checkUsername(username);
  const unameText = username === '' ? '' : uname === 'ok' ? d.usernameOk : uname === 'reserved' ? d.usernameReserved : d.usernameInvalid;
  const rules = passwordRules(password);

  const field = (bad?: string) =>
    'h-10 w-full rounded-[10px] border bg-field px-3 text-[calc(13px*var(--ui-scale,1))] text-ink outline-none focus:border-gold ' +
    (bad ? 'border-danger' : 'border-line');

  function validate(): boolean {
    const next: Partial<Record<Field, string>> = {};
    if (!gender) next.gender = d.genderRequired;
    if (!first.trim() || !family.trim()) next.name = d.nameRequired;
    if (!validBirthDate(iso)) next.birth = d.birthRequired;
    if (uname !== 'ok') next.username = uname === 'reserved' ? d.usernameReserved : d.usernameInvalid;
    if (!contactValid(contact, kind)) next.contact = d.invalidContact;
    if (!rules.every(Boolean)) next.password = d.invalidPassword;
    if (confirm !== password || !confirm) next.confirm = t.auth.resetNew.errMatch;
    if (!country.trim() || !gov.trim()) next.country = d.countryRequired;
    if (!agreed) next.terms = d.termsRequired;
    if (minor && !guardian) next.guardian = d.guardianRequired;
    if (s.account) next.account = d.exists;
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      await registerAccount(contact, kind, password, {
        username: cleanUsername(username),
        gender: gender as 'female' | 'male',
        firstName: first.trim(),
        familyName: family.trim(),
        birthDate: iso,
        country: country.trim(),
        governorate: gov.trim(),
        guardianConsent: minor ? guardian : false,
      });
      /* Ticking the box is the agreement itself, so the moment is recorded here when the terms page has not
         already recorded one. */
      if (!readConsent()) saveConsent();
      setPassword('');
      setConfirm('');
      nav('/verify');
    } catch {
      setErrors({ account: d.exists });
    } finally {
      setBusy(false);
    }
  }

  const errText = (f: Field) => (errors[f] ? <p role="alert" className="m-0 text-[calc(10.5px*var(--ui-scale,1))] text-danger">{errors[f]}</p> : null);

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
          <AccountSteps current={1} />
          <h1 className="m-0 mt-4 text-center text-title font-bold text-ink">{t.auth.register.title}</h1>
          <p className="m-0 mt-1.5 text-center text-[calc(11.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.signupSub}</p>

          <form onSubmit={submit} className="mt-4 flex flex-col gap-3.5" noValidate>
            <label className="flex flex-col gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">
              {d.langLabel}
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as LangCode)}
                className={field() + ' appearance-none'}
              >
                {LANGS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native}
                  </option>
                ))}
              </select>
            </label>

            <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
              <legend className="mb-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">{d.gender}</legend>
              <div className="flex gap-2">
                {(['female', 'male'] as const).map((g) => (
                  <button
                    type="button"
                    key={g}
                    aria-pressed={gender === g}
                    onClick={() => {
                      setGender(g);
                      clear('gender');
                    }}
                    className={
                      'h-10 flex-1 rounded-[10px] border text-[calc(12.5px*var(--ui-scale,1))] font-semibold ' +
                      (gender === g ? 'border-gold bg-gold/10 font-bold text-goldBright' : (errors.gender ? 'border-danger bg-surface2 text-ink2' : 'border-line bg-surface2 text-ink2'))
                    }
                  >
                    {d[g]}
                  </button>
                ))}
              </div>
              {errText('gender') ?? <p className="m-0 text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.genderHint}</p>}
            </fieldset>

            <div className="flex gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">
                {d.firstName}
                <input
                  value={first}
                  onChange={(e) => {
                    setFirst(e.target.value);
                    clear('name');
                  }}
                  autoComplete="given-name"
                  className={field(errors.name)}
                />
              </label>
              <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">
                {d.familyName}
                <input
                  value={family}
                  onChange={(e) => {
                    setFamily(e.target.value);
                    clear('name');
                  }}
                  autoComplete="family-name"
                  className={field(errors.name)}
                />
              </label>
            </div>
            {errText('name')}

            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">{d.birth}</legend>
              <div className="flex gap-2">
                <label className="flex min-w-0 flex-1 flex-col gap-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">
                  <span className="flex items-center gap-1">
                    {d.dayLabel}
                    <HelpTip label={d.dayLabel} text={d.dayHelp} />
                  </span>
                  <select
                    value={day}
                    onChange={(e) => {
                      setDay(e.target.value);
                      clear('birth');
                    }}
                    className={field(errors.birth) + ' appearance-none px-2'}
                  >
                    <option value="">—</option>
                    {Array.from({ length: dayCount }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={String(n)}>
                        {fmt.format(n)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex min-w-0 flex-[1.4] flex-col gap-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">
                  <span className="flex items-center gap-1">
                    {d.monthLabel}
                    <HelpTip label={d.monthLabel} text={d.monthHelp} />
                  </span>
                  <select
                    value={month}
                    onChange={(e) => {
                      setMonth(e.target.value);
                      clear('birth');
                    }}
                    className={field(errors.birth) + ' appearance-none px-2'}
                  >
                    <option value="">—</option>
                    {months.map((name, i) => (
                      <option key={name} value={String(i + 1)}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex min-w-0 flex-1 flex-col gap-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">
                  <span className="flex items-center gap-1">
                    {d.yearLabel}
                    <HelpTip label={d.yearLabel} text={d.yearHelp} />
                  </span>
                  <select
                    value={year}
                    onChange={(e) => {
                      setYear(e.target.value);
                      clear('birth');
                    }}
                    className={field(errors.birth) + ' appearance-none px-2'}
                  >
                    <option value="">—</option>
                    {years.map((y) => (
                      <option key={y} value={String(y)}>
                        {fmt.format(y)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {errText('birth')}
            </fieldset>

            <label className="flex flex-col gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">
              {d.username}
              <span
                className={
                  'flex items-center overflow-hidden rounded-[10px] border bg-field focus-within:border-gold ' +
                  (errors.username ? 'border-danger' : 'border-line')
                }
                dir="ltr"
              >
                <input
                  value={username}
                  onChange={(e) => {
                    setUsername(cleanUsername(e.target.value.replace(/\s/g, '')));
                    clear('username');
                  }}
                  autoComplete="username"
                  maxLength={20}
                  className="h-10 min-w-0 flex-1 bg-transparent pe-3 text-[calc(13px*var(--ui-scale,1))] text-ink outline-none"
                />
              </span>
              {errText('username') ?? (
                <span role="status" className={'text-[calc(10.5px*var(--ui-scale,1))] ' + (uname === 'ok' ? 'text-ok' : 'text-ink3')}>
                  {unameText || d.usernameRules}
                  {uname === 'ok' ? ' · ' + d.usernameOkNote : ''}
                </span>
              )}
            </label>

            <div className="flex flex-col gap-1.5">
              <span className="text-[calc(11px*var(--ui-scale,1))] text-ink2">{d.contactLabel}</span>
              <div className="flex gap-2" role="group" aria-label={d.contactLabel}>
                {(['email', 'phone'] as const).map((k) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={kind === k}
                    onClick={() => {
                      setKind(k);
                      setContact('');
                      clear('contact');
                    }}
                    className={
                      'h-9 flex-1 rounded-full border text-[calc(12px*var(--ui-scale,1))] ' +
                      (kind === k ? 'border-gold text-goldBright' : 'border-line text-ink3')
                    }
                  >
                    {d[k]}
                  </button>
                ))}
              </div>
              <input
                value={contact}
                onChange={(e) => {
                  setContact(e.target.value);
                  clear('contact');
                }}
                type={kind === 'email' ? 'email' : 'tel'}
                autoComplete={kind === 'email' ? 'email' : 'tel'}
                dir="ltr"
                aria-label={d[kind]}
                className={field(errors.contact)}
                placeholder={kind === 'email' ? 'name@example.com' : '+201000000000'}
              />
              {errText('contact') ?? (kind === 'phone' ? <p className="m-0 text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.phoneHint}</p> : null)}
            </div>

            <label className="flex flex-col gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">
              {t.auth.register.password}
              <span className="relative">
                <input
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clear('password');
                  }}
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  className={field(errors.password) + ' pe-11'}
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  aria-label={showPw ? t.auth.login.hidePassword : t.auth.login.showPassword}
                  aria-pressed={showPw}
                  className="absolute end-1 top-0 grid h-10 w-10 hit44 place-items-center text-ink2"
                >
                  <Icon name={showPw ? 'eyeOff' : 'eye'} size={16} />
                </button>
              </span>
              {errText('password') ?? (
                <ul className="m-0 flex list-none flex-col gap-0.5 p-0" aria-live="polite">
                  {d.ruleList.map((label, i) => (
                    <li
                      key={label}
                      className={
                        'flex items-center gap-1 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] ' +
                        (rules[i] ? 'text-ok' : 'text-ink3')
                      }
                    >
                      <span aria-hidden="true">{rules[i] ? '✓' : '○'}</span>
                      {label}
                    </li>
                  ))}
                </ul>
              )}
              <span className="flex gap-1" aria-hidden="true">
                {rules.map((ok, i) => (
                  <span key={i} className={'h-1 flex-1 rounded-full ' + (ok ? 'bg-gold' : 'bg-surface3')} />
                ))}
              </span>
            </label>

            <label className="flex flex-col gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">
              {d.confirmPassword}
              <span className="relative">
                <input
                  value={confirm}
                  onChange={(e) => {
                    setConfirm(e.target.value);
                    clear('confirm');
                  }}
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  className={field(errors.confirm) + ' pe-11'}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  aria-label={showConfirm ? t.auth.login.hideConfirmPassword : t.auth.login.showConfirmPassword}
                  aria-pressed={showConfirm}
                  className="absolute end-1 top-0 grid h-10 w-10 hit44 place-items-center text-ink2"
                >
                  <Icon name={showConfirm ? 'eyeOff' : 'eye'} size={16} />
                </button>
              </span>
              {errText('confirm') ??
                (confirm && confirm === password ? <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ok">✓</span> : null)}
            </label>

            <div className="flex gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">
                {t.welcome.countryLabel}
                <input
                  value={country}
                  onChange={(e) => {
                    setCountry(e.target.value);
                    clear('country');
                  }}
                  autoComplete="country-name"
                  className={field(errors.country)}
                />
              </label>
              <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink2">
                {t.welcome.govLabel}
                <input
                  value={gov}
                  onChange={(e) => {
                    setGov(e.target.value);
                    clear('country');
                  }}
                  className={field(errors.country)}
                />
              </label>
            </div>
            {errText('country')}

            <div>
              <label className="flex items-start gap-2 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink3">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => {
                    clear('terms');
                    if (e.target.checked) setTermsOpen(true);
                    else setAgreed(false);
                  }}
                  className="mt-1 h-4 w-4 shrink-0 accent-gold"
                />
                <span>
                  {t.auth.register.consentLead}{' '}
                  <button
                    type="button"
                    onClick={() => setTermsOpen(true)}
                    className="tap24 underline underline-offset-4"
                  >
                    {t.auth.register.termsLabel}
                  </button>{' '}
                  {t.auth.register.privacyLabel}
                </span>
              </label>
              {errText('terms')}
              {/* the button below stays locked until this box is ticked, so the page says why instead of
                  leaving a dead control */}
              {!agreed ? <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.termsRequired}</p> : null}
            </div>

            {minor ? (
              <div className="rounded-[12px] border border-gold/40 bg-gold/5 p-3">
                <b className="block text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldBright">{d.guardianTitle}</b>
                <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink2">{d.guardianNote}</p>
                <label className="mt-2 flex items-start gap-2 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink2">
                  <input
                    type="checkbox"
                    checked={guardian}
                    onChange={(e) => {
                      setGuardian(e.target.checked);
                      clear('guardian');
                    }}
                    className="mt-1 h-4 w-4 accent-gold"
                  />
                  <span>{d.guardianCheck}</span>
                </label>
                {errText('guardian')}
              </div>
            ) : null}

            {errText('account')}
            <button
              type="submit"
              disabled={busy || !agreed || (minor && !guardian)}
              className="h-12 rounded-[10px] bg-goldgrad text-[calc(13px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn disabled:opacity-50"
            >
              {busy ? d.busy : t.auth.register.submit}
            </button>
            {!busy && (!agreed || (minor && !guardian)) ? (
              <DisabledNote text={!agreed ? t.whyOff.needAgree : t.whyOff.needGuardian} />
            ) : null}
          </form>

          <p className="mt-4 text-center text-[calc(11px*var(--ui-scale,1))] text-ink3">
            {t.auth.register.haveAccount}{' '}
            <Link to="/login" className="hit44 tap24 text-goldBright">
              {t.auth.register.signIn}
            </Link>
          </p>
        </div>
      </main>

      {termsOpen ? (
        <TermsDialog
          onClose={() => setTermsOpen(false)}
          onAccept={() => {
            setTermsOpen(false);
            setAgreed(true);
          }}
        />
      ) : null}
    </div>
  );
}
