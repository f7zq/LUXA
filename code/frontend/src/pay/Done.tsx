// Order confirmation (mockup 29). It shows what the server returned, never a recomputed price.
import { Link, useLocation } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { Shell } from '../auth/ui';
import { formatEgp, planTitle } from './format';

type State = { order?: string; ref?: string; amount?: number; plan?: string; planEn?: string | null; months?: number; uploaded?: boolean; hours?: string } | null;

export function PayDone() {
  const { t, lang } = useSettings();
  useTitle(t('payDoneT'));
  const st = (useLocation().state ?? null) as State;
  if (!st?.ref) {
    return (
      <Shell title={t('payDoneT')}>
        <div className="card stack">
          <p className="muted">{t('payOrdersSub')}</p>
          <Link className="btn" to="/orders">{t('payOpenOrders')}</Link>
        </div>
      </Shell>
    );
  }
  const hours = st.hours ?? '24';
  return (
    <Shell title={t('payDoneT')}>
      <div className="card stack">
        <b>{t('payDoneT')}</b>
        <p className="muted">{t('payDoneSub')}</p>
        <p>{t('payDoneB').replace('{hours}', hours)}</p>
      </div>

      <div className="card stack">
        <span className="muted tiny">{t('payDoneRef')}</span>
        <b className="payref" dir="ltr">{st.ref}</b>
        <div className="row between">
          <span className="muted tiny">{t('payPlan')}</span>
          <span>{st.plan ? planTitle({ name: st.plan, name_en: st.planEn, months: st.months ?? 1 }, lang, t) : ''}</span>
        </div>
        <div className="row between">
          <span className="muted tiny">{t('payAmount')}</span>
          <span><span dir="ltr">{formatEgp(st.amount ?? 0)}</span>{'\u00a0'}{t('payEgp')}</span>
        </div>
        <div className="row between">
          <span className="muted tiny">{t('payStatus')}</span>
          <span className="chip">{t('payStatusPending')}</span>
        </div>
      </div>

      <div className="card stack">
        <b>{t('payWhatNext')}</b>
        <p className="muted">{t('payWhatNextB')}</p>
        {!st.uploaded && <p className="chip warn">{t('payUploadLater')}</p>}
        <Link className="btn" to="/orders">{t('payOpenOrders')}</Link>
        <Link className="btn ghost" to="/">{t('payBackHome')}</Link>
      </div>
    </Shell>
  );
}
