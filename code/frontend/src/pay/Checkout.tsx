// Checkout (mockup 28): plan, payment details, proof of transfer, send. One page, because the order has to exist
// before a receipt can attach to it. Every price and the review window come from the server.
// The owner's wallet number is shown in full here (his decision, 4 Dec 1:29 AM, replacing the earlier hide): the
// number comes from the server at payment time, is printed as plain text with a copy button, and is never masked.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { Shell } from '../auth/ui';
import { ApiError } from '../auth/api';
import { createOrder, myOrders, payConfig, uploadReceipt, type PayConfig } from './api';
import { cleanRef, formatEgp, monthsLabel, planGroups, receiptCheck, shortPlanLabel } from './format';

export function Checkout() {
  const { t } = useSettings();
  useTitle(t('payTitle'));
  const nav = useNavigate();
  const [cfg, setCfg] = useState<PayConfig | null>(null);
  const [failed, setFailed] = useState(false);
  const [plan, setPlan] = useState('');
  const [target, setTarget] = useState('');
  const [ref, setRef] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    payConfig().then((c) => { setCfg(c); if (c.plans?.length) setPlan(c.plans[0].code); }).catch(() => setFailed(true));
  }, []);

  const groups = useMemo(() => planGroups(cfg?.plans ?? []), [cfg]);
  const chosen = (cfg?.plans ?? []).find((p) => p.code === plan) ?? null;
  const needsTarget = !!chosen && chosen.segment !== 'adult';
  const hours = cfg?.review_hours ?? '24';
  const wallet = (cfg?.wallet ?? '').trim();
  const [copied, setCopied] = useState(false);
  const copyWallet = async () => {
    try { await navigator.clipboard.writeText(wallet); } catch { return; }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const submit = async () => {
    setErr('');
    if (!chosen) return;
    if (needsTarget && !target.trim()) { setErr(t('payTargetRequired')); return; }
    const check = receiptCheck(file);
    if (file && !check.ok) { setErr(t(check.error === 'size' ? 'payErrSize' : check.error === 'type' ? 'payErrType' : 'payErrEmpty')); return; }
    if (!file && !ref.trim()) { setErr(t('payRefRequired')); return; }
    setBusy(true);
    try {
      const made = await createOrder(chosen.code, needsTarget ? target.trim() : null, ref.trim() ? cleanRef(ref) : null);
      let uploaded = false;
      if (file && check.ext) {
        try {
          await uploadReceipt(made.order, file, check.ext);
          uploaded = true;
        } catch {
          uploaded = false; // the order exists: the done screen offers a retry and the orders page
        }
      }
      nav('/pay/done', { replace: true, state: { order: made.order, ref: made.ref, amount: made.amount, plan: chosen.name, planEn: chosen.name_en ?? null, months: chosen.months, uploaded, hours } });
    } catch (e) {
      const msg = e instanceof ApiError ? e.message + ' ' + e.code : '';
      if (/pending|one_pending|duplicate/i.test(msg)) {
        const mine = await myOrders().catch(() => []);
        const open = mine.find((o) => o.status === 'pending') ?? null;
        setErr(t('payPendingExists').replace('{ref}', open?.ref_code ?? ''));
      } else {
        setErr(t('errGeneric'));
      }
    } finally {
      setBusy(false);
    }
  };

  if (failed) return <Shell title={t('payTitle')}><p className="card muted">{t('errGeneric')}</p></Shell>;
  if (!cfg) return <Shell title={t('payTitle')}><p className="card muted">{t('loading')}</p></Shell>;
  if (!cfg.enabled) {
    return (
      <Shell title={t('payTitle')}>
        <div className="card stack">
          <b>{t('payClosedT')}</b>
          <p className="muted">{t('payClosedB')}</p>
          <Link className="btn ghost" to="/account">{t('account')}</Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell title={t('payTitle')}>
      <p className="muted">{t('paySub')}</p>

      <div className="card stack">
        <b>{t('payStep1')}</b>
        <p className="muted tiny">{t('payStep1Note')}</p>
        {groups.map((g) => (
          <div key={g.segment} className="stack">
            <span className="muted tiny">{t(g.segment === 'adult' ? 'paySegAdult' : g.segment === 'under18' ? 'paySegUnder18' : 'paySegFamily')}</span>
            <div className="stack">
              {g.plans.map((p) => (
                <button
                  key={p.code}
                  type="button"
                  className="plancard"
                  aria-pressed={p.code === plan}
                  onClick={() => setPlan(p.code)}
                >
                  <span className="planname">{shortPlanLabel(p, t, monthsLabel(p.months, t))}</span>
                  <span className="planprice">
                    <b dir="ltr">{formatEgp(p.price)}</b>{'\u00a0'}{t('payEgp')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
        {needsTarget && (
          <label className="stack">
            <span>{t('payTargetLabel')}</span>
            <input className="input" dir="ltr" value={target} onChange={(e) => setTarget(e.target.value)} autoComplete="off" />
            <span className="muted tiny">{t('payTargetNote')}</span>
          </label>
        )}
      </div>

      <div className="card stack">
        <b>{t('payStep2')}</b>
        <p className="muted tiny">{t('payStep2Note')}</p>
        {wallet ? (
          <div className="stack">
            <span className="muted tiny">{t('payWalletLabel')}</span>
            <b dir="ltr" className="pay-wallet">{wallet}</b>
            <button type="button" className="btn ghost" onClick={() => void copyWallet()}>{copied ? t('payCopied') : t('payCopy')}</button>
          </div>
        ) : null}
        {cfg.instructions ? (
          <div className="stack">
            <span className="muted tiny">{t('payInstructions')}</span>
            <p>{cfg.instructions}</p>
          </div>
        ) : null}
      </div>

      <div className="card stack">
        <b>{t('payStep3')}</b>
        <div className="stack">
          <span>{t('payReceiptLabel')}</span>
          <input id="pay-receipt" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <label className="btn ghost" htmlFor="pay-receipt">{t('payPickFile')}</label>
          <span className="muted tiny">{file ? file.name : t('payNoFile')}</span>
          <span className="muted tiny">{t('payReceiptNote')}</span>
        </div>
        <label className="stack">
          <span>{t('payRefLabel')}</span>
          <input className="input" dir="ltr" placeholder={t('payRefPh')} value={ref} onChange={(e) => setRef(e.target.value)} autoComplete="off" />
        </label>
        {err ? <p className="chip warn" role="alert">{err}</p> : null}
        <button type="button" className="btn" onClick={() => void submit()} disabled={busy}>
          {t(busy ? 'paySending' : 'paySubmit')}
        </button>
        <p className="muted tiny">{t('payReviewNote').replace('{hours}', hours)}</p>
        <Link className="btn ghost" to="/orders">{t('payOpenOrders')}</Link>
      </div>
    </Shell>
  );
}
