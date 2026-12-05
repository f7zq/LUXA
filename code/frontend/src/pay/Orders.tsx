// My orders (mockup 30): status, cancel while pending, receipt upload or replace, renew, and the ready support
// message when the owner has set a channel. Nothing here decides a status; the list is the server's.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { Shell } from '../auth/ui';
import { cancelOrder, myOrders, payConfig, uploadReceipt, type MyOrder, type PayConfig } from './api';
import { formatEgp, helpLink, planTitle, receiptCheck, statusMeta } from './format';

export function Orders() {
  const { t, lang } = useSettings();
  useTitle(t('payOrdersT'));
  const [rows, setRows] = useState<MyOrder[] | null>(null);
  const [cfg, setCfg] = useState<PayConfig | null>(null);
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(() => {
    // the orders list is the page; the payment settings only decorate it, so a failure there must never blank it.
    myOrders()
      .then(setRows)
      .catch(() => setTimeout(() => myOrders().then(setRows).catch(() => { setRows([]); setNote(t('errGeneric')); }), 900));
    payConfig().then(setCfg).catch(() => setCfg(null));
  }, [t]);
  useEffect(() => { load(); }, [load]);

  const planOf = (code: string) => (cfg?.plans ?? []).find((p) => p.code === code) ?? null;
  const list = useMemo(() => {
    const all = rows ?? [];
    const needle = q.trim().toUpperCase();
    return needle ? all.filter((o) => o.ref_code.toUpperCase().includes(needle)) : all;
  }, [rows, q]);

  const attach = async (o: MyOrder, file: File | null) => {
    setNote('');
    const check = receiptCheck(file);
    if (!file || !check.ok) {
      setNote(t(check.error === 'size' ? 'payErrSize' : check.error === 'type' ? 'payErrType' : 'payErrEmpty'));
      return;
    }
    setBusy(o.id);
    try {
      await uploadReceipt(o.id, file, check.ext ?? 'jpg');
      load();
      setNote(t('saved'));
    } catch {
      setNote(t('errGeneric'));
    } finally {
      setBusy('');
    }
  };

  const cancel = async (o: MyOrder) => {
    if (!window.confirm(t('payCancelQ'))) return;
    setBusy(o.id);
    try { await cancelOrder(o.id); load(); } catch { setNote(t('errGeneric')); } finally { setBusy(''); }
  };

  const helpFor = (o: MyOrder) => helpLink(cfg?.support_contact ?? '', { ref_code: o.ref_code, amount: o.amount, plan_name: planOf(o.plan) ? planTitle(planOf(o.plan)!, lang, t) : o.plan },
    (v) => t('payHelpMsg').replace('{ref}', v.ref).replace('{plan}', v.plan).replace('{amount}', v.amount));

  if (!rows) return <Shell title={t('payOrdersT')}><p className="card muted">{t('loading')}</p></Shell>;

  return (
    <Shell title={t('payOrdersT')}>
      <p className="muted">{t('payOrdersSub')}</p>
      <div className="card stack">
        <label className="stack">
          <span className="muted tiny">{t('paySearchRef')}</span>
          <input className="input" dir="ltr" value={q} onChange={(e) => setQ(e.target.value)} placeholder="LX-…" autoComplete="off" />
        </label>
        <Link className="btn" to="/pay">{t('payNewOrder')}</Link>
        {note ? <p className="chip warn" role="status">{note}</p> : null}
      </div>

      {list.length === 0 ? <p className="card muted">{t('payOrdersEmpty')}</p> : null}

      {list.map((o) => {
        const meta = statusMeta(o.status);
        const help = helpFor(o);
        return (
          <div key={o.id} className="card stack">
            <div className="row between">
              <b>{planOf(o.plan) ? planTitle(planOf(o.plan)!, lang, t) : o.plan}</b>
              <span className={meta.tone === 'bad' ? 'chip warn' : 'chip'}>
                {t(o.status === 'pending' ? 'payStatusPending' : o.status === 'confirmed' ? 'payStatusConfirmed' : o.status === 'rejected' ? 'payStatusRejected' : 'payStatusCancelled')}
              </span>
            </div>
            <b className="payref" dir="ltr">{o.ref_code}</b>
            <div className="row between">
              <span className="muted tiny">{t('payAmount')}</span>
              <span><span dir="ltr">{formatEgp(o.amount)}</span>{'\u00a0'}{t('payEgp')}</span>
            </div>
            {o.target ? <p className="muted tiny">{t('payTargetLabel')}: <span dir="ltr">{o.target}</span></p> : null}
            {o.ref ? <p className="muted tiny">{t('payRefShown')}: <span dir="ltr">{o.ref}</span></p> : null}
            {o.status === 'rejected' && o.reject_reason ? <p className="muted">{t('payRejectReason')}: {o.reject_reason}</p> : null}

            {meta.canUpload && (
              <div className="stack">
                <span className="muted tiny">{t('payReceiptLabel')}</span>
                <input id={'receipt-' + o.id} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy === o.id} onChange={(e) => void attach(o, e.target.files?.[0] ?? null)} />
                <label className="btn ghost" htmlFor={'receipt-' + o.id}>{t('payPickFile')}</label>
              </div>
            )}
            <div className="payrow">
              {meta.canCancel && <button type="button" className="btn ghost" onClick={() => void cancel(o)} disabled={busy === o.id}>{t('payCancel')}</button>}
              {help ? <a className="btn ghost" href={help.href} target="_blank" rel="noopener noreferrer">{t('payHelp')}</a> : null}
              {o.status === 'confirmed' && <Link className="btn ghost" to="/pay">{t('payRenew')}</Link>}
            </div>
            {meta.canAskHelp && !help ? <p className="muted tiny">{t('payHelpNone')}</p> : null}
          </div>
        );
      })}

      {list.length > 0 && (
        <div className="card stack">
          <p className="muted tiny">{t('payRejectedNote')}</p>
          <p className="muted tiny">{t('payRightNote')}</p>
        </div>
      )}
    </Shell>
  );
}
