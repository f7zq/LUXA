// My certificates (mockup 09). The server decides eligibility, mastery and the code; this page draws them.
// The image is rendered in the browser from the same values — no file is produced or stored on the server.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { myCertificates } from './api';
import { PrintButton } from '../components/PrintButton';
import { codeGroups, levelLabel, levelState, pct, shortDate, stateKey, verifyHref, type Certs } from './format';

/** The shared .meter is four segments, so mastery is drawn as four steps rather than a width (no inline styles: the CSP forbids them). */
const segs = (n: number) => Math.round(pct(n) / 25);
const tone = (n: number) => (pct(n) >= 85 ? 's4' : pct(n) >= 60 ? 's3' : pct(n) >= 35 ? 's2' : 's1');
function Meter({ value }: { value: number }) {
  const on = segs(value);
  return (
    <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct(value)}>
      {[0, 1, 2, 3].map((i) => <i key={i} className={i < on ? 'on ' + tone(value) : ''} />)}
    </div>
  );
}

type Tokens = { bg: string; surface: string; gold: string; goldInk: string; text: string; soft: string };

/** The palette for the canvas comes from the live tokens, so the image always matches the page. */
function tokens(): Tokens {
  const cs = getComputedStyle(document.documentElement);
  const v = (k: string, fallback: string) => cs.getPropertyValue(k).trim() || fallback;
  return { bg: v('--brand-navy', 'black'), surface: v('--surface', 'black'), gold: v('--brand-gold', 'gold'), goldInk: v('--gold-ink', 'black'), text: v('--text', 'white'), soft: v('--gold-soft', 'ivory') };
}

/** Draws one certificate and hands the PNG to the browser as a download. Nothing leaves the device. */
function downloadImage(t: (k: string) => string, name: string, title: string, subtitle: string, code: string, date: string, cream: boolean) {
  const c = document.createElement('canvas');
  c.width = 1000; c.height = 640;
  const g = c.getContext('2d');
  if (!g) return;
  const k = tokens();
  g.fillStyle = cream ? k.soft : k.bg;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = k.gold; g.lineWidth = 6; g.strokeRect(28, 28, c.width - 56, c.height - 56);
  g.fillStyle = cream ? k.goldInk : k.gold;
  g.font = '700 34px sans-serif'; g.textAlign = 'center';
  g.fillText('LUXA', c.width / 2, 110);
  g.font = '600 24px sans-serif';
  g.fillText(title, c.width / 2, 180);
  g.fillStyle = cream ? k.goldInk : k.text;
  g.font = '700 44px sans-serif';
  g.fillText(name, c.width / 2, 300);
  g.font = '400 24px sans-serif';
  g.fillText(subtitle, c.width / 2, 360);
  g.font = '600 26px sans-serif';
  g.fillText(t('certCode') + ': ' + codeGroups(code), c.width / 2, 460);
  g.font = '400 22px sans-serif';
  g.fillText(date, c.width / 2, 505);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = 'luxa-certificate-' + (title.replace(/\s+/g, '-') || 'level') + '.png';
  a.click();
}

export function Certificates() {
  const { t } = useSettings();
  useTitle(t('certTitle'));
  const { me } = useAuth();
  const [data, setData] = useState<Certs | null>(null);
  const [note, setNote] = useState('');

  const load = useCallback(() => {
    myCertificates()
      .then(setData)
      .catch(() => setData({ levels: [], grand: { eligible: false, levels_total: 0, levels_done: 0, mastery: 0, done_at: null, code: '' } }));
  }, []);
  useEffect(() => { void load(); }, [load]);

  const copy = async (code: string) => {
    try { await navigator.clipboard.writeText(code); setNote(t('certCopied')); } catch { setNote(t('certCopied')); }
  };

  if (!data) return <p className="card muted">{t('loading')}</p>;
  const name = me?.display_name || me?.username || '';
  const grand = data.grand;

  return (
    <div className="stack">
      <h1>{t('certTitle')}</h1>
      <div className="row wrap"><PrintButton label={t('certPdf')} /></div>
      <p className="muted tiny">{t('certIntro')}</p>
      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}

      <div className={'card stack' + (me?.premium ? ' premium-card' : '')}>
        <div className="row between">
          <b>{t('certGrand')}</b>
          <span className={grand.eligible ? 'chip' : 'chip warn'}>{t(stateKey(grand.eligible ? 'earned' : grand.levels_done > 0 ? 'progress' : 'empty'))}</span>
        </div>
        <p className="muted tiny">{t('certGrandNote')}</p>
        <div className="row between">
          <span className="muted tiny">{t('certMastery')}</span>
          <span><span dir="ltr">{pct(grand.mastery)}%</span></span>
        </div>
        <Meter value={grand.mastery} />
        <span className="muted tiny">{`${t('certLevelDone')}: `}<b dir="ltr">{grand.levels_done}/{grand.levels_total}</b></span>
        {grand.eligible ? (
          <>
            <span className="muted tiny">{`${t('certCode')}: `}<b className="payref" dir="ltr">{codeGroups(grand.code)}</b></span>
            <div className="row wrap">
              <button type="button" className="btn ghost" onClick={() => void copy(grand.code)}>{t('certCopy')}</button>
              <button type="button" className="btn ghost" onClick={() => downloadImage(t, name, t('certGrand'), `${t('certLevelDone')}: ${grand.levels_done}/${grand.levels_total}`, grand.code, shortDate(grand.done_at), true)}>{t('certDownload')}</button>
              <PrintButton label={t('certPdf')} />
              <Link className="btn ghost" to={verifyHref(me?.username ?? '', grand.code)}>{t('certVerifyLink')}</Link>
            </div>
          </>
        ) : <p className="muted tiny">{t('certNotYet')}</p>}
      </div>

      <b>{t('certLevels')}</b>
      {data.levels.map((l) => {
        const st = levelState(l);
        return (
          <div key={l.level} className="card stack">
            <div className="row between">
              <b>{levelLabel(l.level, t)}</b>
              <span className={st === 'earned' ? 'chip' : 'chip warn'}>{t(stateKey(st))}</span>
            </div>
            <div className="row between">
              <span className="muted tiny">{t('certMastery')}</span>
              <span><span dir="ltr">{pct(l.mastery)}%</span></span>
            </div>
            <Meter value={l.mastery} />
            <span className="muted tiny">{`${t('certUnits')}: `}<b dir="ltr">{l.units_passed}/{l.units_total}</b></span>
            {l.eligible ? (
              <>
                <span className="muted tiny">{`${t('certDoneAt')}: `}<span className="moddate" dir="ltr">{shortDate(l.done_at)}</span></span>
                <span className="muted tiny">{`${t('certCode')}: `}<b className="payref" dir="ltr">{codeGroups(l.code)}</b></span>
                <div className="row wrap">
                  <button type="button" className="btn ghost" onClick={() => void copy(l.code)}>{t('certCopy')}</button>
                  <button type="button" className="btn ghost" onClick={() => downloadImage(t, name, levelLabel(l.level, t), t('certTitle'), l.code, shortDate(l.done_at), false)}>{t('certDownload')}</button>
                  <PrintButton label={t('certPdf')} />
                  <Link className="btn ghost" to={verifyHref(me?.username ?? '', l.code)}>{t('certVerifyLink')}</Link>
                </div>
              </>
            ) : <p className="muted tiny">{t('certNotYet')}</p>}
          </div>
        );
      })}
      <div className="panelend" />
    </div>
  );
}
