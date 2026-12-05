import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '../../settings';
import { useAuth } from '../AuthProvider';
import * as api from '../api';
import { ErrorNotice, Field, FormError, SelectField, Shell, useAction } from '../ui';
import { USERNAME_RE, isBirthYear, isKidYear } from '../validate';

const COUNTRIES = ['EG', 'SA', 'AE', 'KW', 'QA', 'BH', 'OM', 'JO', 'LB', 'PS', 'IQ', 'SY', 'YE', 'SD', 'LY', 'TN', 'DZ', 'MA', 'US', 'GB', 'DE', 'FR', 'TR'];
const AVATARS = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'];
export function Welcome() {
  const { t, lang } = useSettings();
  const { reload } = useAuth();
  const nav = useNavigate();
  const { busy, err, run } = useAction();
  const [name, setName] = useState('');
  const [display, setDisplay] = useState('');
  const [year, setYear] = useState('');
  const [country, setCountry] = useState('');
  const [gov, setGov] = useState('');
  const [hide, setHide] = useState(false);
  const [avatar, setAvatar] = useState('a1');
  const [avail, setAvail] = useState<boolean | null>(null);
  const nameOk = USERNAME_RE.test(name);
  const regions = new Intl.DisplayNames([lang], { type: 'region' });
  useEffect(() => {
    if (!nameOk) return;
    const id = setTimeout(() => { api.usernameAvailable(name).then(setAvail).catch(() => setAvail(null)); }, 400);
    return () => { clearTimeout(id); setAvail(null); };
  }, [name, nameOk]);
  const save = () => run(async () => {
    const birthYear = Number(year);
    if (!nameOk) throw new FormError(t('badName'));
    if (!isBirthYear(birthYear)) throw new FormError(t('badBirth'));
    if (!country || !gov.trim()) throw new FormError(t('needCountry'));
    await api.completeProfile({ username: name, display: display.trim() || name, birthYear, country, gov: gov.trim(), hide, avatar });
    await reload();
    nav('/', { replace: true });
  });
  return (
    <Shell title={t('welcomeTitle')} onSubmit={() => void save()}>
      <Field id="un" label={t('username')} ltr auto="username" max={20} value={name} onChange={(v) => setName(v.toLowerCase())} invalid={name !== '' && !nameOk}>
        {name !== '' && !nameOk && <span className="err" role="alert">{t('badName')}</span>}
        {nameOk && avail === true && <span className="ok-text">{t('available')}</span>}
        {nameOk && avail === false && <span className="err" role="alert">{t('taken')}</span>}
      </Field>
      <Field id="dn" label={t('displayName')} max={40} value={display} onChange={setDisplay} />
      <Field id="by" label={t('birthYear')} ltr mode="numeric" max={4} value={year} onChange={(v) => setYear(v.replace(/\D/g, ''))}>
        {isKidYear(year) && <span className="notice ok small-note">{t('kidsNote')}</span>}
      </Field>
      <div className="row">
        <div className="grow"><SelectField id="co" label={t('country')} value={country} onChange={setCountry} options={COUNTRIES.map((c) => [c, regions.of(c) ?? c])} /></div>
        <div className="grow"><Field id="go" label={t('governorate')} max={40} value={gov} onChange={setGov} /></div>
      </div>
      <div className="setrow"><span id="hl">{t('hideLoc')}</span><button type="button" role="switch" aria-checked={hide} aria-labelledby="hl" className="switch" onClick={() => setHide(!hide)} /></div>
      <fieldset className="avatars"><legend>{t('avatar')}</legend>
        {AVATARS.map((a) => <button key={a} type="button" className="avatar" aria-pressed={avatar === a} aria-label={a} onClick={() => setAvatar(a)}><span className={'av ' + a} /></button>)}
      </fieldset>
      <ErrorNotice msg={err} />
      <button type="submit" className="btn primary" disabled={busy}>{t('save')}</button>
    </Shell>
  );
}
