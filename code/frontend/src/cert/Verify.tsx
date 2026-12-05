// Public certificate verification. It answers valid or invalid and never lists, searches or names other members.
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { verifyCertificate } from './api';
import { codeGroups, levelLabel, verifyBlock, type VerifyResult } from './format';

export function CertVerify() {
  const { t } = useSettings();
  useTitle(t('verifyTitle'));
  const [sp] = useSearchParams();
  const [user, setUser] = useState(sp.get('u') ?? '');
  const [code, setCode] = useState(sp.get('c') ?? '');
  const [res, setRes] = useState<VerifyResult | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (u: string, c: string) => {
    const block = verifyBlock(u, c);
    if (block) { setNote(t(block)); return; }
    setBusy(true);
    try { setRes(await verifyCertificate(u.trim(), c.replace(/[^0-9a-fA-F]/g, '').toUpperCase())); setNote(''); }
    catch { setRes({ valid: false }); setNote(t('verifyInvalid')); }
    finally { setBusy(false); }
  }, [t]);

  // a link from a certificate carries both fields and verifies straight away
  useEffect(() => {
    const u = sp.get('u'); const c = sp.get('c');
    if (!u || !c) return undefined;
    const id = setTimeout(() => void run(u, c), 0);
    return () => clearTimeout(id);
  }, [sp, run]);

  return (
    <div className="stack">
      <h1>{t('verifyTitle')}</h1>
      <p className="muted tiny">{t('verifyIntro')}</p>
      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}

      <label className="stack" htmlFor="verify-user">
        <span className="muted tiny">{t('verifyUser')}</span>
        <input id="verify-user" className="input" value={user} onChange={(e) => setUser(e.target.value)} maxLength={40} autoComplete="off" />
      </label>
      <label className="stack" htmlFor="verify-code">
        <span className="muted tiny">{t('verifyCode')}</span>
        <input id="verify-code" className="input" value={code} onChange={(e) => setCode(e.target.value)} maxLength={11} autoComplete="off" dir="ltr" />
      </label>
      <button type="button" className="btn primary" onClick={() => void run(user, code)} disabled={busy}>{t('verifyRun')}</button>

      {res ? (
        res.valid ? (
          <div className="resultcard stack" role="status">
            <b className="ok-text">{t('verifyValid')}</b>
            <span className="muted tiny">{res.kind === 'grand' ? t('verifyKindGrand') : t('verifyKindLevel')}</span>
            {res.name ? <span>{`${t('verifyName')}: `}<b>{res.name}</b></span> : null}
            {res.kind === 'level' && res.level ? <span>{`${t('verifyFor')}: `}<b>{levelLabel(res.level, t)}</b></span> : null}
            {typeof res.mastery === 'number' ? <span>{`${t('verifyMastery')}: `}<span dir="ltr">{res.mastery}%</span></span> : null}
            {typeof res.levels_done === 'number' ? <span>{`${t('verifyLevels')}: `}<span dir="ltr">{res.levels_done}/{res.levels_total}</span></span> : null}
            {res.done_at ? <span>{`${t('verifyWhen')}: `}<span className="moddate" dir="ltr">{res.done_at.slice(0, 10)}</span></span> : null}
            <span className="muted tiny" dir="ltr">{codeGroups(code)}</span>
          </div>
        ) : <p className="card muted" role="status">{t('verifyInvalid')}</p>
      ) : null}
      <div className="panelend" />
    </div>
  );
}
