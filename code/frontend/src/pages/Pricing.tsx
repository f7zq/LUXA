// Pricing page (public): the real plans from the server, grouped the way the checkout groups them. No wallet number,
// no payment route on the page itself: the buttons lead to the account and the subscription screen.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { formatEgp, monthsLabel } from '../pay/format';
import { publicPlans, type PublicPlan } from './api';

const ORDER: PublicPlan['segment'][] = ['adult', 'under18', 'family'];
const TITLE: Record<PublicPlan['segment'], string> = { adult: 'pricingAdults', under18: 'pricingKids', family: 'pricingFamily' };

export function Pricing() {
  const { t } = useSettings();
  useTitle(t('pricingTitle'));
  const { status } = useAuth();
  const [plans, setPlans] = useState<PublicPlan[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    publicPlans().then((r) => { if (alive) setPlans(r.plans ?? []); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  const groups = useMemo(() => ORDER.map((seg) => ({ seg, rows: (plans ?? []).filter((p) => p.segment === seg) })).filter((g) => g.rows.length), [plans]);

  return (
    <div className="stack">
      <h1>{t('pricingTitle')}</h1>
      <p className="muted">{t('pricingIntro')}</p>
      {failed ? <div className="notice error" role="alert"><span>{t('errGeneric')}</span></div> : null}
      {plans && plans.length === 0 ? <p className="muted tiny">{t('pricingEmpty')}</p> : null}
      {groups.map((g) => (
        <section className="card stack" key={g.seg}>
          <h2>{t(TITLE[g.seg])}</h2>
          <ul className="lockplans">
            {g.rows.map((p) => (
              <li key={p.code}>
                <span>{p.name}</span>
                <span className="row between">
                  <span className="muted tiny">{monthsLabel(p.months, t)}</span>
                  <b dir="ltr">{formatEgp(p.price)}{'\u00a0'}{t('payEgp')}</b>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="muted tiny">{t('pricingNote')}</p>
      <p className="muted tiny">{t('pricingFree')}</p>
      <div className="row">
        {status === 'in'
          ? <Link className="btn primary" to="/pay">{t('pricingCta')}</Link>
          : <Link className="btn primary" to="/register">{t('pricingJoin')}</Link>}
        <Link className="btn ghost" to="/contact">{t('contact')}</Link>
      </div>
    </div>
  );
}
