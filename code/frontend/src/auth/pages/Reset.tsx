import { useState } from 'react';
import { useSettings } from '../../settings';
import * as api from '../api';
import { EmailField, ErrorNotice, FormError, Notice, Shell, useAction } from '../ui';
import { EMAIL_RE } from '../validate';

export function Reset() {
  const { t } = useSettings();
  const { busy, err, run } = useAction();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const submit = () => run(async () => {
    if (!EMAIL_RE.test(email)) throw new FormError(t('errEmail'));
    try { await api.requestReset(email.trim()); setSent(true); }
    catch (e) { if (e instanceof api.ApiError && e.status === 429) throw e; setSent(true); } // same answer whether or not the email exists
  });
  return (
    <Shell title={t('resetTitle')} onSubmit={() => void submit()}>
      <p className="muted">{t('resetBody')}</p>
      <EmailField id="rem" label={t('email')} value={email} onChange={setEmail} />
      <ErrorNotice msg={err} />
      {sent && <Notice kind="ok">{t('resetSent')}</Notice>}
      <button type="submit" className="btn primary" disabled={busy}>{t('sendLink')}</button>
    </Shell>
  );
}
