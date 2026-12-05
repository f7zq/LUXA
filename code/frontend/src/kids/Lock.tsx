// The kids lock (owner's decision, relayed 4 Dec 12:33 AM): a newly registered kids account sees this over the whole
// site until the kids package is active on that account, by payment or by the owner's approval from the panel.
// The server computes `locked` in api.me(); this screen only shows what the server said and how the lock lifts, and
// it never offers the child a payment route (a kids account never pays: his guardian does, from the guardian's own
// account, or the owner assigns the package).
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useAuth } from '../auth/AuthProvider';
import { formatEgp } from '../pay/format';
import { lockInfo, type LockInfo } from './api';

export function KidsLock() {
  const { t } = useSettings();
  const { me, logout } = useAuth();
  const [info, setInfo] = useState<LockInfo | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    lockInfo().then((r) => { if (alive) setInfo(r); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  return (
    <div className="lockwrap">
      <div className="lockcard card stack">
        <span className="lockmark" aria-hidden="true">L</span>
        <h1>{t('kdLockTitle')}</h1>
        <p>{t('kdLockBody')}</p>
        {me?.display_name ? <p className="muted tiny">{t('kdLockHello').replace('{name}', me.display_name)}</p> : null}
        {failed ? <div className="notice error" role="alert"><span>{t('errGeneric')}</span></div> : null}
        {info && info.plans.length ? (
          <div className="stack">
            <b>{t('kdPlansTitle')}</b>
            <p className="muted tiny">{t('kdPlansNote')}</p>
            <ul className="lockplans">
              {info.plans.map((p) => (
                <li key={p.code}>
                  <span>{p.name}</span>
                  <b dir="ltr" className="lockprice">{formatEgp(p.price)}{'\u00a0'}{t('payEgp')}</b>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <button type="button" className="btn ghost" onClick={() => void logout()}>{t('kdSignOut')}</button>
      </div>
    </div>
  );
}
