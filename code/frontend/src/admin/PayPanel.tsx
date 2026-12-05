// Owner queue for manual payments (mockups 31 and 32). Every action is a server function: this panel only shows
// what the server returned and asks the owner to confirm. Activation is always his click.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { receiptObjectUrl } from '../pay/api';
import { formatEgp, planTitle } from '../pay/format';
import { adminPlans, findUser, manualPay, payConfirm, payEvents, payOrders, payReject, type AdminPlan, type FoundUser, type PayEvent, type PayOrder } from './api';
import { isAalGate } from '../auth/api';

const day = (iso: string | null) => (iso ? iso.slice(0, 10) : '');

export function PayPanel() {
  const { t, lang } = useSettings();
  useTitle(t('adminPayTitle'));
  const { me } = useAuth();
  const isOwner = !!me?.roles?.includes('owner');
  const [rows, setRows] = useState<PayOrder[] | null>(null);
  const [denied, setDenied] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [reason, setReason] = useState('');
  const [openId, setOpenId] = useState('');
  const [img, setImg] = useState('');
  const [events, setEvents] = useState<Record<string, PayEvent[]>>({});
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<FoundUser[] | null>(null);
  const [pick, setPick] = useState<FoundUser | null>(null);
  const [mPlan, setMPlan] = useState('');
  const [mRef, setMRef] = useState('');
  const [mNote, setMNote] = useState('');
  const [confirmPlan, setConfirmPlan] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    Promise.all([payOrders(), adminPlans().catch(() => [] as AdminPlan[])])
      .then(([r, pl]) => { setRows(r); setPlans(pl); setDenied(false); })
      .catch((e: unknown) => { setRows([]); if (isAalGate(e)) setDenied(true); else setNote(t('errGeneric')); });
  }, [t]);
  useEffect(() => { if (isOwner) load(); }, [isOwner, load]);

  const stats = useMemo(() => {
    const all = rows ?? [];
    const today = new Date().toISOString().slice(0, 10);
    const doneToday = all.filter((o) => o.status === 'confirmed' && day(o.decided_at) === today);
    return { pending: all.filter((o) => o.status === 'pending').length, doneToday: doneToday.length, egpToday: doneToday.reduce((s, o) => s + o.amount, 0) };
  }, [rows]);

  const closeViewer = () => {
    if (img) URL.revokeObjectURL(img);
    setImg('');
    setOpenId('');
  };

  const open = async (o: PayOrder) => {
    setNote('');
    setOpenId(o.id);
    try {
      const url = await receiptObjectUrl(o.id);
      setImg(url);
      const ev = await payEvents(o.id).catch(() => [] as PayEvent[]);
      setEvents((m) => ({ ...m, [o.id]: ev }));
    } catch {
      setNote(t('adminPayNoReceipt'));
      setOpenId('');
    }
  };

  const confirm = async (o: PayOrder) => {
    if (!window.confirm(t('adminPayConfirmQ').replace('{ref}', o.ref_code))) return;
    setBusy(o.id);
    try { await payConfirm(o.id, confirmPlan[o.id] || null); closeViewer(); load(); setNote(t('saved')); } catch { setNote(t('errGeneric')); } finally { setBusy(''); }
  };

  const search = async () => {
    if (q.trim().length < 2) { setFound([]); return; }
    setBusy('find');
    try { setFound(await findUser(q.trim())); } catch (e) { setFound(null); setNote(isAalGate(e) ? t('adminPayNeedAal') : t('adminPayFindFail')); } finally { setBusy(''); }
  };

  const record = async () => {
    if (!pick) { setNote(t('adminPayPickFirst')); return; }
    if (!mPlan) { setNote(t('adminPayPickFirst')); return; }
    setBusy('manual');
    try {
      const r = await manualPay(pick.id, mPlan, mRef, mNote);
      setNote(t('adminPayDone').replace('{user}', r.for).replace('{plan}', r.plan).replace('{date}', r.expires_at.slice(0, 10)));
      setPick(null); setMRef(''); setMNote(''); setFound(null); setQ('');
      load();
    } catch (e) {
      setNote(String((e as Error).message || '').includes('already used') ? t('adminPayRef') : t('errGeneric'));
    } finally { setBusy(''); }
  };

  const reject = async (o: PayOrder) => {
    if (!reason.trim()) { setNote(t('adminPayReasonReq')); return; }
    setBusy(o.id);
    try { await payReject(o.id, reason.trim()); setReason(''); closeViewer(); load(); setNote(t('saved')); } catch { setNote(t('errGeneric')); } finally { setBusy(''); }
  };

  if (!isOwner) return <p className="card muted">{t('adminPayOnly')}</p>;
  if (!rows) return <p className="card muted">{t('loading')}</p>;
  if (denied) return <p className="card muted">{t('adminPayNeedAal')}</p>;

  return (
    <div className="stack">
      <div className="row wrap">
        <span className="chip">{`${t('adminPayPending')}:\u00a0`}<b dir="ltr">{stats.pending}</b></span>
        <span className="chip">{`${t('adminPayDoneToday')}:\u00a0`}<b dir="ltr">{stats.doneToday}</b></span>
        <span className="chip">{`${t('adminPayEgpToday')}:\u00a0`}<b dir="ltr">{formatEgp(stats.egpToday)}</b></span>
      </div>
      <p className="muted tiny">{t('adminPayProofNote')}</p>
      {note ? <p className="chip warn" role="status">{note}</p> : null}
      <div className="card stack">
        <b>{t('adminPayManual')}</b>
        <label className="stack">
          <span className="muted tiny">{t('adminPayFind')}</span>
          <div className="payrow">
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} maxLength={60} placeholder={t('adminPayFind')} />
            <button type="button" className="btn ghost" onClick={() => void search()} disabled={busy === 'find'}>{t('adminPaySearch')}</button>
          </div>
        </label>
        {found && found.length === 0 ? <p className="muted tiny">{t('adminPayNoUser')}</p> : null}
        {found && found.length > 0 && (
          <div className="stack">
            <span className="muted tiny">{t('adminPayPick')}</span>
            {found.map((u) => (
              <button key={u.id} type="button" className={pick?.id === u.id ? 'btn primary' : 'btn ghost'} onClick={() => setPick(u)}>
                <span dir="ltr">{u.username}</span>{' · '}{u.name}{u.kids ? ' · ' + t('adminPayKids') : ''}{' · '}{u.plan ? `${u.plan}${u.expired ? ' (' + t('adminPayExpired') + ')' : ''}` : t('adminPayNone')}
              </button>
            ))}
          </div>
        )}
        {pick && (
          <div className="stack">
            <label className="stack">
              <span className="muted tiny">{t('adminPayPlan')}</span>
              <select className="input" value={mPlan} onChange={(e) => setMPlan(e.target.value)}>
                <option value="">—</option>
                {plans.filter((p) => p.active !== false).map((p) => (
                  <option key={p.code} value={p.code}>{`${planTitle(p, lang, t)} · ${p.months === 12 ? t('adminPayYear') : p.months === 2 ? t('adminPayMonths2') : t('adminPayMonth')} · ${formatEgp(p.price)}`}</option>
                ))}
              </select>
            </label>
            <label className="stack">
              <span className="muted tiny">{t('adminPayRef')}</span>
              <input className="input" value={mRef} onChange={(e) => setMRef(e.target.value)} maxLength={40} dir="ltr" />
            </label>
            <label className="stack">
              <span className="muted tiny">{t('adminPayNote')}</span>
              <input className="input" value={mNote} onChange={(e) => setMNote(e.target.value)} maxLength={200} />
            </label>
            <button type="button" className="btn primary" onClick={() => void record()} disabled={busy === 'manual'}>{t('adminPayRecord')}</button>
          </div>
        )}
      </div>
      {rows.length === 0 ? <p className="card muted">{t('adminPayEmpty')}</p> : null}

      {rows.map((o) => (
        <div key={o.id} className="card stack">
          <div className="row between">
            <b dir="ltr">{o.user ?? '—'}</b>
            <span className={o.status === 'rejected' ? 'chip warn' : 'chip'}>
              {t(o.status === 'pending' ? 'payStatusPending' : o.status === 'confirmed' ? 'payStatusConfirmed' : o.status === 'rejected' ? 'payStatusRejected' : 'payStatusCancelled')}
            </span>
          </div>
          <span>{plans.find((p) => p.code === o.plan) ? planTitle(plans.find((p) => p.code === o.plan)!, lang, t) : o.plan}</span>
          <b className="payref" dir="ltr">{o.ref_code}</b>
          <div className="row between">
            <span className="muted tiny">{t('adminPayAmount')}</span>
            <span><span dir="ltr">{formatEgp(o.amount)}</span>{'\u00a0'}{t('payEgp')}</span>
          </div>
          {o.target ? <p className="muted tiny">{t('payTargetLabel')}: <span dir="ltr">{o.target}</span></p> : null}
          {o.ref ? <p className="muted tiny">{t('payRefShown')}: <span dir="ltr">{o.ref}</span></p> : null}
          {o.attempts > 0 ? <span className="chip warn">{`${t('adminPayPriorReject')}:\u00a0`}<b dir="ltr">{o.attempts}</b></span> : null}
          {o.status === 'pending' ? <p className="muted tiny">{o.receipt ? t('adminPayHasReceipt') : t('adminPayNoReceipt')}</p> : null}

          {o.status === 'pending' && (
            <>
              <div className="payrow">
                {o.receipt && <button type="button" className="btn ghost" onClick={() => void open(o)}>{t('adminPayOpenReceipt')}</button>}
                <button type="button" className="btn primary" onClick={() => void confirm(o)} disabled={busy === o.id}>{t('adminPayConfirm')}</button>
              </div>
              <label className="stack">
                <span className="muted tiny">{t('adminPayChoose')}</span>
                <select className="input" value={confirmPlan[o.id] ?? ''} onChange={(e) => setConfirmPlan((m) => ({ ...m, [o.id]: e.target.value }))}>
                  <option value="">{o.plan}</option>
                  {plans.filter((p) => p.active !== false && p.code !== o.plan).map((p) => (
                    <option key={p.code} value={p.code}>{planTitle(p, lang, t)}</option>
                  ))}
                </select>
              </label>
              <label className="stack">
                <span className="muted tiny">{t('adminPayReason')}</span>
                <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
              </label>
              <button type="button" className="btn danger" onClick={() => void reject(o)} disabled={busy === o.id}>{t('adminPayReject')}</button>
            </>
          )}

          {openId === o.id && (
            <div className="stack" role="dialog" aria-modal="true">
              <b>{t('adminPayReceiptTitle')}</b>
              {img ? <img src={img} alt={t('adminPayReceiptTitle')} className="receiptimg" /> : <p className="muted">{t('loading')}</p>}
              <p className="muted tiny">{t('adminPayKeepNote').replace('{days}', String(o.keep_days))}</p>
              {img ? <a className="btn ghost" href={img} download={o.ref_code + '.jpg'}>{t('adminPayDownload')}</a> : null}
              {(events[o.id] ?? []).length > 0 && (
                <div className="stack">
                  {events[o.id].map((e, i) => (
                    <p key={i} className="muted tiny">{e.action} · {e.at.slice(0, 16).replace('T', ' ')}{e.reason ? ' · ' + e.reason : ''}</p>
                  ))}
                </div>
              )}
              <button type="button" className="btn ghost" onClick={closeViewer}>{t('close')}</button>
            </div>
          )}
        </div>
      ))}

      <button type="button" className="btn ghost" onClick={load}>{t('botRefresh')}</button>
      <div className="panelend" />
    </div>
  );
}
