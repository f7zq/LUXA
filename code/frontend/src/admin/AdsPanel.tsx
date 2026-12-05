// Ads from the panel. The owner's account and the AdSense units live here, one row per place, and the switch that turns
// the whole thing on. Nothing on this page renders an ad: it only says where one would go and whether it is allowed.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { ads, saveAds, saveAdSlot, blockAds, unblockAds, type AdsCfg, type AdSlotCfg } from './api';
import { isAalGate } from '../auth/api';

const PLACES = ['feed', 'games', 'lessons', 'board', 'drills', 'pages', 'chat'] as const;
const day = (iso: string | null): string => (iso ? iso.slice(0, 10) : '');

export function AdsPanel() {
  const { t } = useSettings();
  useTitle(t('adsTitle'));
  const { me } = useAuth();
  const staff = (me?.roles ?? []).some((r) => r === 'owner' || r === 'admin');
  const [cfg, setCfg] = useState<AdsCfg | null>(null);
  const [pub, setPub] = useState('');
  const [test, setTest] = useState(false);
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState('');
  const [denied, setDenied] = useState(false);
  const [who, setWho] = useState('');
  const [days, setDays] = useState('7');

  const load = useCallback(() => {
    ads().then((c) => { setCfg(c); setPub(c.publisher); setTest(c.test); setOn(c.enabled); })
      .catch((e: unknown) => { if (isAalGate(e)) setDenied(true); else setMsg(t('errGeneric')); });
  }, [t]);
  useEffect(() => { if (staff) load(); }, [staff, load]);

  const save = async () => {
    setMsg('');
    try { await saveAds(on, pub, test); setMsg(t('adsSaved')); load(); }
    catch { setMsg(t('adsPubBad')); }
  };
  const slot = async (s: AdSlotCfg, patch: Partial<AdSlotCfg>) => {
    const next = { ...s, ...patch };
    setMsg('');
    try { await saveAdSlot(next); load(); }
    catch { setMsg(t('errGeneric')); }
  };
  const block = async () => {
    if (!who.trim()) { setMsg(t('adsWhoFirst')); return; }
    setMsg('');
    try { await blockAds(who.trim(), Number(days) || 7); setWho(''); setMsg(t('adsBlockedOk')); load(); }
    catch { setMsg(t('adsNoUser')); }
  };

  if (!staff) return <div className="stack"><h1>{t('adsTitle')}</h1><p>{t('admOnly')}</p></div>;

  return (
    <div className="stack">
      <h1>{t('adsTitle')}</h1>
      <p className="muted tiny">{t('adsIntro')}</p>
      {denied ? <div className="notice error" role="alert"><span>{t('clPanelNeedAal')}</span></div> : null}
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}

      <div className="card stack">
        <div className="row between"><b>{t('adsGlobal')}</b><span className="chip" dir="ltr">{on ? t('adsOn') : t('adsOff')}</span></div>
        <label className="row between"><span>{t('adsEnable')}</span>
          <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />
        </label>
        <label className="stack"><span className="muted tiny">{t('adsPub')}</span>
          <input className="input" dir="ltr" value={pub} placeholder="ca-pub-0000000000000000" onChange={(e) => setPub(e.target.value.trim())} />
        </label>
        <label className="row between"><span className="muted tiny">{t('adsTest')}</span>
          <input type="checkbox" checked={test} onChange={(e) => setTest(e.target.checked)} />
        </label>
        <button type="button" className="btn primary" onClick={() => void save()}>{t('adsSave')}</button>
        <span className="muted tiny">{t('adsCsp')}</span>
      </div>

      <h2>{t('adsPlaces')}</h2>
      {(cfg?.slots ?? []).map((s) => (
        <div className="card stack" key={s.slot}>
          <div className="row between">
            <b>{t('adPlace.' + s.slot)}</b>
            <span className="chip" dir="ltr">{s.enabled ? t('adsOn') : t('adsOff')}</span>
          </div>
          <span className="muted tiny" dir="ltr">{s.slot}</span>
          <label className="row between"><span>{t('adsEnable')}</span>
            <input type="checkbox" checked={s.enabled} onChange={(e) => void slot(s, { enabled: e.target.checked })} />
          </label>
          <label className="stack"><span className="muted tiny">{t('adsUnit')}</span>
            <input className="input" dir="ltr" defaultValue={s.unit ?? ''} placeholder="1234567890"
              onBlur={(e) => { const v = e.target.value.trim(); if (v !== (s.unit ?? '')) void slot(s, { unit: v || null }); }} />
          </label>
          <div className="row">
            <label className="stack grow"><span className="muted tiny">{t('adsFrom')}</span>
              <input className="input" type="date" dir="ltr" defaultValue={day(s.starts)}
                onBlur={(e) => void slot(s, { starts: e.target.value || null })} />
            </label>
            <label className="stack grow"><span className="muted tiny">{t('adsTo')}</span>
              <input className="input" type="date" dir="ltr" defaultValue={day(s.ends)}
                onBlur={(e) => void slot(s, { ends: e.target.value || null })} />
            </label>
          </div>
          {PLACES.includes(s.slot as typeof PLACES[number]) ? (
            <label className="stack"><span className="muted tiny">{t('adsRepeat')}</span>
              <input className="input" type="number" min={1} max={20} dir="ltr" defaultValue={s.repeat}
                onBlur={(e) => void slot(s, { repeat: Math.min(20, Math.max(1, Number(e.target.value) || 1)) })} />
            </label>
          ) : null}
          {s.note ? <span className="muted tiny" dir="auto">{s.note}</span> : null}
        </div>
      ))}

      <h2>{t('adsBlocked')}</h2>
      <div className="card stack">
        <div className="row">
          <input className="input" value={who} placeholder={t('adsWho')} aria-label={t('adsWho')} onChange={(e) => setWho(e.target.value)} />
          <input className="input narrow" type="number" min={1} max={3650} value={days} aria-label={t('adsDays')} onChange={(e) => setDays(e.target.value)} />
          <button type="button" className="btn" onClick={() => void block()}>{t('adsBlockGo')}</button>
        </div>
        {(cfg?.blocks ?? []).length === 0 ? <span className="muted tiny">{t('adsNoBlocks')}</span> : null}
        {(cfg?.blocks ?? []).map((b) => (
          <div className="row between" key={b.user}>
            <span>{b.user}</span>
            <span className="row"><span className="muted tiny" dir="ltr">{day(b.until)}</span>
              <button type="button" className="btn ghost sm" onClick={() => void unblockAds(b.user).then(load).catch(() => setMsg(t('errGeneric')))}>{t('adsUnblock')}</button>
            </span>
          </div>
        ))}
      </div>
      <div className="panelend" />
    </div>
  );
}
