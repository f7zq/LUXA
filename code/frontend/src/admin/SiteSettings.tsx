// Site settings (slice 9). Texts, switches and the support numbers, all server-read and written through one
// audited owner-only path. Two switches belong to their own panels and are shown here as state, not as controls.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { adminBanner, adminPages, saveBanner, setPage, setSiteNumber, setSiteText, siteSettings, type BannerCfg, type SiteSettings as S } from './api';
import { isAalGate } from '../auth/api';

type TextKey = keyof S['texts'];
type NumKey = keyof S['numbers'];
type SwitchKey = 'support_enabled' | 'support_thanks' | 'registration_open' | 'lang_enabled';

const TEXTS: { key: TextKey; label: string; long?: boolean }[] = [
  { key: 'site_title', label: 'siteName' },
  { key: 'site_tagline', label: 'siteTagline' },
  { key: 'founder_bio', label: 'siteFounderBio', long: true },
  { key: 'support_message', label: 'siteSupportMsg', long: true },
  { key: 'support_contact', label: 'siteSupportContact' },
];
const NUMBERS: { key: NumKey; label: string; max: number }[] = [
  { key: 'support_amount_low', label: 'siteAmountLow', max: 100000 },
  { key: 'support_amount_mid', label: 'siteAmountMid', max: 100000 },
  { key: 'support_amount_high', label: 'siteAmountHigh', max: 100000 },
  { key: 'support_free_min', label: 'siteFreeMin', max: 100000 },
  { key: 'support_free_max', label: 'siteFreeMax', max: 100000 },
  { key: 'ad_free_days', label: 'siteAdFree', max: 3650 },
];

export function SiteSettings() {
  const { t } = useSettings();
  useTitle(t('siteTitle'));
  const { me } = useAuth();
  const isOwner = !!me?.roles?.includes('owner');
  const [s, setS] = useState<S | null>(null);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [nums, setNums] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [denied, setDenied] = useState(false);
  const [bn, setBn] = useState<BannerCfg | null>(null);
  const [pg, setPg] = useState<{ privacy: string; terms: string } | null>(null);

  const load = useCallback(() => {
    siteSettings().then((v) => {
      setS(v);
      setTexts(Object.fromEntries(Object.entries(v.texts).map(([k, x]) => [k, x ?? ''])));
      setNums(Object.fromEntries(Object.entries(v.numbers).map(([k, x]) => [k, String(x)])));
    }).catch((e: unknown) => { if (isAalGate(e)) setDenied(true); else setNote(t('errGeneric')); });
  }, [t]);
  useEffect(() => { if (isOwner) load(); }, [isOwner, load]);
  useEffect(() => { if (isOwner) adminBanner().then(setBn).catch(() => setBn(null)); }, [isOwner]);
  useEffect(() => { if (isOwner) adminPages().then(setPg).catch(() => setPg(null)); }, [isOwner]);

  const savePage = async (kind: 'privacy' | 'terms') => {
    if (!pg) return;
    setNote('');
    try { await setPage(kind, pg[kind]); setNote(t('pgSaved')); } catch { setNote(t('errGeneric')); }
  };

  const saveBn = async () => {
    if (!bn) return;
    if (bn.href !== '' && !/^\/[A-Za-z0-9/_-]{0,60}$/.test(bn.href)) { setNote(t('bnrBadHref')); return; }
    setNote('');
    try { await saveBanner(bn); setNote(t('bnrSaved')); } catch { setNote(t('errGeneric')); }
  };

  const saveText = async (key: string) => {
    setNote('');
    try { await setSiteText(key, texts[key] ?? ''); setNote(t('siteSaved')); load(); } catch { setNote(t('errGeneric')); }
  };
  const saveNumber = async (key: string) => {
    const n = Number(nums[key]);
    if (!Number.isInteger(n) || n < 0) { setNote(t('siteBadNumber')); return; }
    setNote('');
    try { await setSiteNumber(key, n); setNote(t('siteSaved')); load(); } catch { setNote(t('errGeneric')); }
  };
  const flip = async (key: SwitchKey, on: boolean) => {
    setNote('');
    try { await setSiteText(key, on ? '0' : '1'); setNote(t('siteSaved')); load(); } catch { setNote(t('errGeneric')); }
  };
  const setPeriod = async (v: string) => {
    setNote('');
    try { await setSiteText('support_period', v); setNote(t('siteSaved')); load(); } catch { setNote(t('errGeneric')); }
  };

  if (!isOwner) return <p className="card muted">{t('siteOnly')}</p>;
  if (denied) return <p className="card muted">{t('siteNeedAal')}</p>;
  if (!s) return <p className="card muted">{t('loading')}</p>;

  const switches: { key: SwitchKey; label: string; on: boolean }[] = [
    { key: 'support_enabled', label: 'siteSupportOpen', on: s.switches.support_enabled },
    { key: 'support_thanks', label: 'siteSupportWall', on: s.switches.support_thanks },
    { key: 'registration_open', label: 'siteRegister', on: s.switches.registration_open },
    { key: 'lang_enabled', label: 'siteLangOn', on: s.switches.lang_enabled },
  ];

  return (
    <div className="stack">
      <h1>{t('siteTitle')}</h1>
      {note ? <p className="chip warn" role="status">{note}</p> : null}

      <div className="card stack">
        <b>{t('siteTexts')}</b>
        {TEXTS.map((x) => (
          <label className="stack" key={x.key} htmlFor={'st-' + x.key}>
            <span className="muted tiny">{t(x.label)}</span>
            {x.long ? (
              <textarea id={'st-' + x.key} className="input" rows={3} value={texts[x.key] ?? ''} onChange={(e) => setTexts({ ...texts, [x.key]: e.target.value })} />
            ) : (
              <input id={'st-' + x.key} className="input" value={texts[x.key] ?? ''} maxLength={500} onChange={(e) => setTexts({ ...texts, [x.key]: e.target.value })} />
            )}
            <button type="button" className="btn primary" onClick={() => void saveText(x.key)}>{t('siteSave')}</button>
          </label>
        ))}
        <Link className="btn ghost" to="/support">{t('siteOpenSupport')}</Link>
      </div>

      <div className="card stack">
        <b>{t('siteSwitches')}</b>
        {switches.map((x) => (
          <button key={x.key} type="button" className={x.on ? 'btn primary' : 'btn ghost'} aria-pressed={x.on} onClick={() => void flip(x.key, x.on)}>
            {t(x.label) + ' — ' + (x.on ? t('siteOn') : t('siteOff'))}
          </button>
        ))}
        <label className="stack" htmlFor="st-period">
          <span className="muted tiny">{t('siteSupportPeriod')}</span>
          <select id="st-period" className="input" value={s.switches.support_period} onChange={(e) => void setPeriod(e.target.value)}>
            <option value="once">{t('sitePeriodOnce')}</option>
            <option value="month">{t('sitePeriodMonth')}</option>
            <option value="both">{t('sitePeriodBoth')}</option>
          </select>
        </label>
        <p className="muted tiny">{t('siteOtherPanels')}</p>
        <div className="row between"><span className="muted tiny">{t('siteBot')}</span><b>{s.switches.bot_enabled ? t('siteOn') : t('siteOff')}</b></div>
        <div className="row between"><span className="muted tiny">{t('sitePay')}</span><b>{s.switches.pay_enabled ? t('siteOn') : t('siteOff')}</b></div>
      </div>

      <div className="card stack">
        <b>{t('pgTitle')}</b>
        <p className="muted tiny">{t('pgBody')}</p>
        {!pg ? <div className="skeleton" /> : (
          <>
            {(['privacy', 'terms'] as const).map((k) => (
              <label className="stack" key={k} htmlFor={'pg-' + k}>
                <span className="muted tiny">{t('pg_' + k)}</span>
                <textarea id={'pg-' + k} className="input" rows={6} maxLength={8000} value={pg[k]}
                  onChange={(e) => setPg({ ...pg, [k]: e.target.value })} />
                <span className="row between">
                  <span className="muted tiny" dir="ltr">{pg[k].length + ' / 8000'}</span>
                  <button type="button" className="btn ghost" onClick={() => void savePage(k)}>{t('siteSave')}</button>
                </span>
              </label>
            ))}
          </>
        )}
      </div>

      <div className="card stack">
        <b>{t('bnrTitle')}</b>
        <p className="muted tiny">{t('bnrBody')}</p>
        {!bn ? <div className="skeleton" /> : (
          <>
            <label className="stack" htmlFor="bn-title-ar">
              <span className="muted tiny">{t('bnrTitleAr')}</span>
              <input id="bn-title-ar" className="input" value={bn.title_ar} maxLength={120}
                onChange={(e) => setBn({ ...bn, title_ar: e.target.value })} />
            </label>
            <label className="stack" htmlFor="bn-title-en">
              <span className="muted tiny">{t('bnrTitleEn')}</span>
              <input id="bn-title-en" className="input" dir="ltr" value={bn.title_en} maxLength={120}
                onChange={(e) => setBn({ ...bn, title_en: e.target.value })} />
            </label>
            <label className="stack" htmlFor="bn-body-ar">
              <span className="muted tiny">{t('bnrTextAr')}</span>
              <input id="bn-body-ar" className="input" value={bn.body_ar} maxLength={300}
                onChange={(e) => setBn({ ...bn, body_ar: e.target.value })} />
            </label>
            <label className="stack" htmlFor="bn-body-en">
              <span className="muted tiny">{t('bnrTextEn')}</span>
              <input id="bn-body-en" className="input" dir="ltr" value={bn.body_en} maxLength={300}
                onChange={(e) => setBn({ ...bn, body_en: e.target.value })} />
            </label>
            <label className="stack" htmlFor="bn-href">
              <span className="muted tiny">{t('bnrHref')}</span>
              <input id="bn-href" className="input" dir="ltr" value={bn.href} maxLength={61}
                onChange={(e) => setBn({ ...bn, href: e.target.value })} />
            </label>
            <div className="row wrap">
              <label className="stack" htmlFor="bn-from">
                <span className="muted tiny">{t('bnrFrom')}</span>
                <input id="bn-from" className="input" type="date" dir="ltr" value={bn.from}
                  onChange={(e) => setBn({ ...bn, from: e.target.value })} />
              </label>
              <label className="stack" htmlFor="bn-to">
                <span className="muted tiny">{t('bnrTo')}</span>
                <input id="bn-to" className="input" type="date" dir="ltr" value={bn.to}
                  onChange={(e) => setBn({ ...bn, to: e.target.value })} />
              </label>
            </div>
            <button type="button" className={bn.active ? 'btn primary' : 'btn ghost'} aria-pressed={bn.active}
              onClick={() => setBn({ ...bn, active: !bn.active })}>
              {t('bnrActive') + ' — ' + (bn.active ? t('siteOn') : t('siteOff'))}
            </button>
            <span className="muted tiny">{t('bnrAccent')}</span>
            <div className="row wrap">
              {(['gold', 'navy', 'green', 'rose'] as const).map((a) => (
                <button key={a} type="button" className={'btn sm' + (bn.accent === a ? ' primary' : ' ghost')}
                  aria-pressed={bn.accent === a} onClick={() => setBn({ ...bn, accent: a })}>
                  {t('bnrAccent_' + a)}
                </button>
              ))}
            </div>
            <button type="button" className="btn primary" onClick={() => void saveBn()}>{t('siteSave')}</button>
          </>
        )}
      </div>

      <div className="card stack">
        <b>{t('siteNumbers')}</b>
        {NUMBERS.map((x) => (
          <label className="stack" key={x.key} htmlFor={'sn-' + x.key}>
            <span className="muted tiny">{t(x.label)}</span>
            <div className="row between">
              <input id={'sn-' + x.key} className="input" dir="ltr" inputMode="numeric" value={nums[x.key] ?? '0'}
                onChange={(e) => setNums({ ...nums, [x.key]: e.target.value.replace(/[^0-9]/g, '') })} />
              <button type="button" className="btn ghost" onClick={() => void saveNumber(x.key)}>{t('siteSave')}</button>
            </div>
          </label>
        ))}
      </div>

      <div className="card stack">
        <b>{t('siteLog')}</b>
        {s.audit.length ? s.audit.map((a) => (
          <div className="row between" key={a.key + a.at}>
            <span className="muted tiny" dir="ltr">{a.key}</span>
            <span className="muted tiny" dir="ltr">{a.new === null || a.new === '' ? '—' : a.new}</span>
            <span className="muted tiny moddate" dir="ltr">{a.at.slice(0, 10)}</span>
          </div>
        )) : <p className="muted tiny">{t('siteLogEmpty')}</p>}
      </div>
      <div className="panelend" />
    </div>
  );
}
