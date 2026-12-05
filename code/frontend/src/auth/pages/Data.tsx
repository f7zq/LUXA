import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../../settings';
import { useToast } from '../../components/Toast';
import { useAuth } from '../AuthProvider';
import * as api from '../api';
import { ErrorNotice, Field, Shell, useAction } from '../ui';

const FILE_NAME = 'luxa-my-data.json';
function saveJson(data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = FILE_NAME;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function Data() {
  const { t } = useSettings();
  const { logout } = useAuth();
  const nav = useNavigate();
  const { toast } = useToast();
  const { busy, err, run } = useAction();
  const [word, setWord] = useState('');
  const [pw, setPw] = useState('');
  const download = () => run(async () => { saveJson(await api.exportData()); toast(t('exportDone')); });
  const erase = () => run(async () => { await api.deleteAccount(pw); nav('/', { replace: true }); await logout(); toast(t('deleted')); });
  return (
    <Shell title={t('dataTitle')}>
      <ErrorNotice msg={err} />
      <button type="button" className="btn" onClick={() => void download()}>{t('exportBtn')}</button>
      <div className="card stack">
        <h3>{t('deleteHead')}</h3>
        <p className="muted">{t('deleteBody')}</p>
        <Field id="dp" label={t('pwConfirm')} type="password" ltr auto="current-password" value={pw} onChange={setPw} />
        <Field id="dl" label={t('deleteType')} ltr auto="off" value={word} onChange={setWord} />
        <div className="row wrap">
          <button type="button" className="btn danger" disabled={busy || word !== 'DELETE' || pw === ''} onClick={() => void erase()}>{t('deleteBtn')}</button>
          <Link className="btn ghost" to="/account">{t('cancel')}</Link>
        </div>
      </div>
    </Shell>
  );
}
