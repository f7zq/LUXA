// Payment settings (mockup 33). The wallet number and the instructions live in app.settings_text and reach this panel
// only (owner + second factor): the customer's checkout no longer shows the number at all. Prices are edited per plan
// through api.admin_plan_set.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { formatEgp, maskWallet } from '../pay/format';
import { adminPayConfig, adminPlans, adminCapacityMode, setAdminCapacityMode, setPlan, setSettingText, type AdminPlan, type CapacityMode } from './api';
import { isAalGate } from '../auth/api';

type Fields = { enabled: string; wallet: string; instructions: string; hours: string; keep: string; support: string };

export function PaySettings() {
  const { t, lang } = useSettings();
  useTitle(t('adminPaySettings'));
  const { me } = useAuth();
  const isOwner = !!me?.roles?.includes('owner');
  const [f, setF] = useState<Fields | null>(null);
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [denied, setDenied] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [capacity, setCapacity] = useState<CapacityMode>('free');
  const [capacityBusy, setCapacityBusy] = useState(false);

  const load = useCallback(() => {
    Promise.all([adminPlans()])
      .then(([pl]) => { setPlans(pl); setPrices(Object.fromEntries(pl.map((p) => [p.code, String(p.price)]))); })
      .catch((e: unknown) => { if (isAalGate(e)) setDenied(true); else setNote(t('errGeneric')); });
  }, [t]);
  useEffect(() => { if (isOwner) load(); }, [isOwner, load]);
  useEffect(() => { if (isOwner) adminCapacityMode().then((r) => setCapacity(r.mode)).catch(() => setNote(t('errGeneric'))); }, [isOwner, t]);

  // the settings come from the owner-only call: the customer's checkout no longer carries the wallet number
  useEffect(() => {
    if (!isOwner) return;
    adminPayConfig().then((c) => setF({
      enabled: c.enabled ? '1' : '0', wallet: c.wallet ?? '', instructions: c.instructions ?? '',
      hours: c.review_hours ?? '24', keep: c.keep_days ?? '3', support: c.support_contact ?? '',
    })).catch((e: unknown) => { if (isAalGate(e)) setDenied(true); else setNote(t('errGeneric')); });
  }, [t, isOwner]);

  const save = async (key: string, value: string) => {
    setNote('');
    try { await setSettingText(key, value); setNote(t('saved')); } catch { setNote(t('errGeneric')); }
  };

  const savePlan = async (p: AdminPlan) => {
    const price = Number(prices[p.code]);
    if (!Number.isInteger(price) || price < 1 || price > 100000) { setNote(t('adminPayPriceBad')); return; }
    setNote('');
    try { await setPlan(p.code, price, p.active); setNote(t('saved')); load(); } catch { setNote(t('errGeneric')); }
  };

  /** Opens or closes one plan for customers. The price is untouched. */
  const togglePlan = async (p: AdminPlan) => {
    const price = Number(prices[p.code]);
    if (!Number.isInteger(price) || price < 1 || price > 100000) { setNote(t('adminPayPriceBad')); return; }
    setNote('');
    try { await setPlan(p.code, price, !p.active); setNote(t('saved')); load(); } catch { setNote(t('errGeneric')); }
  };

  if (!isOwner) return <p className="card muted">{t('adminPayOnly')}</p>;
  if (denied) return <p className="card muted">{t('adminPayNeedAal')}</p>;
  if (!f) return <p className="card muted">{t('loading')}</p>;

  return (
    <div className="stack">
      <p className="muted tiny">{t('adminPayProofNote')}</p>
      {note ? <p className="chip warn" role="status">{note}</p> : null}

      <div className="card stack">
        <b>{lang === 'ar' ? 'سعة تشغيل الموقع' : 'Site capacity profile'}</b>
        <p className="muted tiny">{lang === 'ar' ? 'حوّل إلى الوضع الموسّع بعد ترقية الاستضافة والتخزين فعليًا. هذا المفتاح يغيّر قيود LUXA التطبيقية فقط ولا يرفع حدود مزوّد الخدمة.' : 'Switch to expanded only after upgrading hosting and storage with the provider. This changes LUXA application limits only; it cannot raise provider quotas.'}</p>
        <div className="row between"><span>{lang === 'ar' ? 'الوضع الحالي' : 'Current mode'}</span><b>{capacity === 'expanded' ? (lang === 'ar' ? 'موسّع' : 'Expanded') : (lang === 'ar' ? 'مجاني' : 'Free')}</b></div>
        <button type="button" className="btn primary" disabled={capacityBusy} onClick={() => { const next: CapacityMode = capacity === 'free' ? 'expanded' : 'free'; if (!window.confirm(lang === 'ar' ? (next === 'expanded' ? 'هل تمت ترقية الاستضافة والتخزين بالفعل؟' : 'إرجاع إعدادات الموقع إلى الوضع المجاني؟') : (next === 'expanded' ? 'Have hosting and storage actually been upgraded?' : 'Return the site settings to free mode?'))) return; setCapacityBusy(true); setAdminCapacityMode(next).then((r) => { setCapacity(r.mode); setNote(lang === 'ar' ? 'تم تحديث وضع سعة الموقع.' : 'Site capacity mode updated.'); }).catch(() => setNote(t('errGeneric'))).finally(() => setCapacityBusy(false)); }}>{capacityBusy ? (lang === 'ar' ? 'جارٍ الحفظ…' : 'Saving…') : capacity === 'free' ? (lang === 'ar' ? 'تفعيل الوضع الموسّع' : 'Enable expanded mode') : (lang === 'ar' ? 'العودة للوضع المجاني' : 'Return to free mode')}</button>
      </div>

      <div className="card stack">
        <b>{t('adminPaySwitch')}</b>
        <p className="muted tiny">{t('adminPaySwitchNote')}</p>
        <button type="button" className={f.enabled === '1' ? 'btn danger' : 'btn primary'} onClick={() => { const v = f.enabled === '1' ? '0' : '1'; setF({ ...f, enabled: v }); void save('pay_enabled', v); }}>
          {t(f.enabled === '1' ? 'adminPayTurnOff' : 'adminPayTurnOn')}
        </button>
      </div>

      <div className="card stack">
        <b>{t('adminPayWallet')}</b>
        <div className="row between">
          <b dir="ltr">{reveal ? f.wallet : maskWallet(f.wallet)}</b>
          <button type="button" className="btn ghost" onClick={() => setReveal((v) => !v)}>{t(reveal ? 'payWalletHide' : 'payWalletShow')}</button>
        </div>
        {reveal && (
          <>
            <input className="input" dir="ltr" value={f.wallet} onChange={(e) => setF({ ...f, wallet: e.target.value })} placeholder="01xxxxxxxxx" />
            <button type="button" className="btn primary" onClick={() => void save('pay_wallet_number', f.wallet.trim())}>{t('adminPaySave')}</button>
          </>
        )}
        <p className="muted tiny">{t('payWalletNote')}</p>
      </div>

      <div className="card stack">
        <b>{t('adminPayInstructions')}</b>
        <textarea className="input" rows={3} value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} />
        <button type="button" className="btn primary" onClick={() => void save('pay_instructions_ar', f.instructions)}>{t('adminPaySave')}</button>
      </div>

      <div className="card stack">
        <b>{t('adminPaySupport')}</b>
        <input className="input" dir="ltr" value={f.support} onChange={(e) => setF({ ...f, support: e.target.value })} placeholder="+20… / @handle / https://t.me/…" />
        <button type="button" className="btn primary" onClick={() => void save('support_contact', f.support.trim())}>{t('adminPaySave')}</button>
        <p className="muted tiny">{t('adminPaySupportNote')}</p>
      </div>

      <div className="card stack">
        <b>{t('adminPayHours')}</b>
        <input className="input" dir="ltr" inputMode="numeric" value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} />
        <button type="button" className="btn primary" onClick={() => void save('pay_review_hours', f.hours.trim())}>{t('adminPaySave')}</button>
      </div>

      <div className="card stack">
        <b>{t('adminPayKeep')}</b>
        <input className="input" dir="ltr" inputMode="numeric" value={f.keep} onChange={(e) => setF({ ...f, keep: e.target.value })} />
        <button type="button" className="btn primary" onClick={() => void save('receipt_keep_days_after_view', f.keep.trim())}>{t('adminPaySave')}</button>
        <p className="muted tiny">{t('adminPayKeepNote').replace('{days}', f.keep)}</p>
      </div>

      <div className="card stack">
        <b>{t('adminPayPlans')}</b>
        <p className="muted tiny">{t('adminPayPlansNote')}</p>
        {plans.map((p) => (
          <div key={p.code} className="stack">
            <span>{p.name}{p.segment === 'adult' ? ' — ' + (p.months === 1 ? t('payMonth1') : p.months === 2 ? t('payMonth2') : t('payMonth12')) : ''}</span>
            <div className="row between">
              <input className="input" dir="ltr" inputMode="numeric" value={prices[p.code] ?? ''} onChange={(e) => setPrices({ ...prices, [p.code]: e.target.value })} />
              <button type="button" className="btn ghost" onClick={() => void savePlan(p)}>{t('adminPaySave')}</button>
            </div>
            <div className="row between">
              <span className="muted tiny">{t('payEgp')}: <span dir="ltr">{formatEgp(p.price)}</span> · {p.active ? t('adminPayPlanOn') : t('adminPayPlanOff')}</span>
              <button type="button" className="btn ghost sm" onClick={() => void togglePlan(p)}>{p.active ? t('adminPayPlanClose') : t('adminPayPlanOpen')}</button>
            </div>
          </div>
        ))}
      </div>
      <div className="panelend" />
    </div>
  );
}
