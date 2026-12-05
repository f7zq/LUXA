// The support page. It never invents an amount, a period or a payment route: everything it shows comes from the
// server's settings, and while the owner has the page closed it says so and stops.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { supportConfig, supportIntent, type SupportConfig, type SupportIntent } from './api';
import Robot3D from '../components/Robot3D';

export function Support() {
  const { t } = useSettings();
  const { me } = useAuth();
  useTitle(t('supportTitle'));
  const [cfg, setCfg] = useState<SupportConfig | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [free, setFree] = useState('');
  const [period, setPeriod] = useState<'once' | 'month' | null>(null);
  const [note, setNote] = useState('');
  const [done, setDone] = useState<SupportIntent | null>(null);

  useEffect(() => {
    let alive = true;
    supportConfig()
      .then((c) => { if (alive) setCfg(c); })
      .catch(() => { if (alive) setNote(t('errGeneric')); });
    return () => { alive = false; };
  }, [t]);

  // the chosen amount and period are derived, not stored: the owner's list decides the default
  const chosen = amount ?? (cfg && cfg.amounts.length ? cfg.amounts[Math.floor(cfg.amounts.length / 2)] : null);
  const chosenPeriod: 'once' | 'month' = period ?? (cfg?.period === 'month' ? 'month' : 'once');

  const send = async () => {
    const value = chosen ?? Number(free);
    if (!value || value <= 0) { setNote(t('supportBadAmount')); return; }
    try { setDone(await supportIntent(value, chosenPeriod)); setNote(''); }
    catch { setNote(t('errGeneric')); }
    finally { /* nothing to release */ }
  };

  return (
    <div className="stack">
      <Robot3D size="small" mood="greet" alt={t('botName')} />
      <h1>{t('supportTitle')}</h1>
      <p className="muted tiny">{t('supportIntro')}</p>
      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}

      {!cfg ? <p className="card muted">{t('loading')}</p> : null}

      {cfg && !cfg.enabled ? (
        <div className="card stack">
          <b>{t('supportClosed')}</b>
          <p className="muted tiny">{t('supportClosedBody')}</p>
        </div>
      ) : null}

      {cfg && cfg.enabled ? (
        <>
          {cfg.message ? (
            <div className="card stack">
              <b>{t('supportNote')}</b>
              <p>{cfg.message}</p>
            </div>
          ) : null}

          {done ? (
            <div className="card stack" role="status">
              <b className="ok-text">{t('supportSent')}</b>
              <span className="row between"><span className="muted tiny">{t('supportRef')}</span><b dir="ltr">{done.ref}</b></span>
              <span className="row between"><span className="muted tiny">{t('supportPick')}</span><b dir="ltr">{done.amount}</b></span>
              <span className="row between"><span className="muted tiny">{t('supportPeriod')}</span><b>{done.period === 'month' ? t('supportMonthly') : t('supportOnce')}</b></span>
            </div>
          ) : (
            <div className="card stack">
              <b>{t('supportPick')}</b>
              {cfg.amounts.length ? (
                <div className="row wrap">
                  {cfg.amounts.map((a) => (
                    <button key={a} type="button" className={chosen === a && !free ? 'btn primary' : 'btn'} aria-pressed={chosen === a && !free} onClick={() => { setAmount(a); setFree(''); }}>
                      <span dir="ltr">{a}</span>
                    </button>
                  ))}
                </div>
              ) : <p className="muted tiny">{t('supportNoAmounts')}</p>}

              {cfg.free_min > 0 || cfg.free_max > 0 ? (
                <label className="stack" htmlFor="support-free">
                  <span className="muted tiny">{t('supportFree')}</span>
                  <input id="support-free" className="input" dir="ltr" inputMode="numeric" value={free}
                    onChange={(e) => { setFree(e.target.value.replace(/[^0-9]/g, '')); setAmount(null); }} />
                </label>
              ) : null}

              {cfg.period === 'both' ? (
                <div className="row">
                  <button type="button" className={chosenPeriod === 'once' ? 'btn primary' : 'btn'} aria-pressed={chosenPeriod === 'once'} onClick={() => setPeriod('once')}>{t('supportOnce')}</button>
                  <button type="button" className={chosenPeriod === 'month' ? 'btn primary' : 'btn'} aria-pressed={chosenPeriod === 'month'} onClick={() => setPeriod('month')}>{t('supportMonthly')}</button>
                </div>
              ) : null}

              {cfg.ad_free_days > 0 ? <p className="muted tiny">{t('supportAdFree').replace('{days}', String(cfg.ad_free_days))}</p> : null}
              {cfg.thanks_wall ? <p className="muted tiny">{t('supportWall')}</p> : null}
              <p className="muted tiny">{t('supportHowPay')}</p>

              {me ? (
                <button type="button" className="btn primary" onClick={() => void send()}>{t('supportThanks')}</button>
              ) : <Link className="btn primary" to="/login">{t('supportNeedLogin')}</Link>}
            </div>
          )}

          {cfg.contact ? (
            <div className="card stack">
              <span className="muted tiny">{t('supportContact')}</span>
              <span dir="ltr">{cfg.contact}</span>
            </div>
          ) : null}
        </>
      ) : null}
      <div className="panelend" />
    </div>
  );
}
