import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../../settings';
import * as api from '../api';
import { ErrorNotice, Field, Shell, useAction } from '../ui';

export function Security() {
  const { t } = useSettings();
  const { err, run } = useAction();
  const [factor, setFactor] = useState<api.Factor | null | undefined>(undefined);
  const [enroll, setEnroll] = useState<api.Enroll | null>(null);
  const [code, setCode] = useState('');
  const [left, setLeft] = useState<number | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const load = useCallback(() => run(async () => {
    setFactor(api.verifiedTotp(await api.getUser()) ?? null);
    setLeft(await api.recoveryLeft());
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [load]);
  const start = () => run(async () => { setEnroll(await api.mfaEnroll()); });
  const confirm = () => run(async () => { await api.mfaVerify(enroll!.id, code.trim()); setEnroll(null); setCode(''); await load(); });
  const turnOff = () => run(async () => { await api.mfaUnenroll(factor!.id); await load(); });
  const makeCodes = () => run(async () => { setCodes(await api.makeRecoveryCodes()); setLeft(await api.recoveryLeft()); });
  return (
    <Shell title={t('secTitle')} onSubmit={() => void confirm()}>
      <p className="muted">{t('secBody')}</p>
      <ErrorNotice msg={err} />
      <div className="card row between"><span>{t('secTitle')}</span><span className="chip">{factor ? t('secOn') : t('secOff')}</span></div>
      {factor === null && !enroll && <button type="button" className="btn primary" onClick={() => void start()}>{t('enable2fa')}</button>}
      {factor && <button type="button" className="btn" onClick={() => void turnOff()}>{t('turnOff')}</button>}
      {enroll && (
        <div className="card stack">
          <p>{t('scanCode')}</p>
          {enroll.svg && <img className="qr" src={enroll.svg} alt="QR" width={160} height={160} />}
          <p className="muted small-note">{t('secretLabel')}: <code dir="ltr">{enroll.secret}</code></p>
          <Field id="c6" label={t('code6')} ltr mode="numeric" max={6} auto="one-time-code" value={code} onChange={(v) => setCode(v.replace(/\D/g, ''))} />
          <button type="submit" className="btn primary">{t('verify')}</button>
        </div>
      )}
      {factor && (
        <div className="card stack">
          <h3>{t('recoveryTitle')}</h3>
          <p className="muted">{t('recoveryBody')}</p>
          <p>{t('recoveryLeft')}: {left ?? '-'}</p>
          <button type="button" className="btn" onClick={() => void makeCodes()}>{t('makeCodes')}</button>
          {codes.length > 0 && <><p>{t('yourCodes')}</p><ul dir="ltr" className="codes">{codes.map((c) => <li key={c}><code>{c}</code></li>)}</ul></>}
        </div>
      )}
    </Shell>
  );
}
