// Training drills: spelling, listen-and-write and sentence blanks. The server builds each question, keeps the answer and checks what was typed.
import { useRef, useState } from 'react';
import { useSettings } from '../settings';
import { drillNew, drillCheck, type Drill, type DrillKind, type DrillCheck } from './api';
import { speak } from './Quiz';

type Tab = DrillKind | 'speak';
const TABS: Tab[] = ['spelling', 'listen', 'sentence', 'speak'];
type Rec = { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start: () => void; stop: () => void };
const recCtor = (): (new () => Rec) | null => {
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

export function Drills() {
  const { t } = useSettings();
  const [kind, setKind] = useState<Tab>('spelling');
  const [mic, setMic] = useState(false);
  const [micErr, setMicErr] = useState(false);
  const rec = useRef<Rec | null>(null);
  const canMic = !!recCtor();
  const srv = (k: Tab): DrillKind => (k === 'speak' ? 'spelling' : k);
  const [d, setD] = useState<Drill | null>(null);
  const [typed, setTyped] = useState('');
  const [res, setRes] = useState<DrillCheck | null>(null);
  const [score, setScore] = useState({ ok: 0, all: 0 });
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);

  const next = (k: Tab) => {
    setBusy(true); setMicErr(false); setErr(false); setRes(null); setTyped('');
    drillNew(srv(k)).then((x) => { setD(x); if (x.say) speak(x.say); }).catch(() => setErr(true)).finally(() => setBusy(false));
  };
  const pick = (k: Tab) => { setKind(k); setD(null); setRes(null); setErr(false); };
  const listen = () => {
    const C = recCtor();
    if (!C || mic) { rec.current?.stop(); return; }
    const r = new C(); r.lang = 'en-US'; r.interimResults = false; rec.current = r; setMicErr(false); setMic(true);
    r.onresult = (e) => { const x = e.results[0]?.[0]?.transcript; if (x) setTyped(x.trim().replace(/[.,!?]+$/, '')); };
    r.onerror = () => { setMicErr(true); setMic(false); };
    r.onend = () => setMic(false);
    try { r.start(); } catch { setMicErr(true); setMic(false); }
  };
  const check = () => {
    if (!d || !typed.trim()) return;
    setBusy(true);
    drillCheck(d.id, typed).then((r) => { setRes(r); setScore((s) => ({ ok: s.ok + (r.ok ? 1 : 0), all: s.all + 1 })); }).catch(() => setErr(true)).finally(() => setBusy(false));
  };

  return (
    <div className="card stack">
      <b>{t('drillsTitle')}</b>
      <div className="seg" role="group" aria-label={t('drillsTitle')}>
        {TABS.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => pick(k)}>{t('drill_' + k)}</button>)}
      </div>
      {kind === 'speak' ? <p className="muted">{canMic ? t('speakNote') : t('speakNone')}</p> : null}
      {err ? <p className="muted" role="alert">{t('loadFailed')}</p> : null}
      {!d ? (
        <button type="button" className="btn primary" disabled={busy} onClick={() => next(kind)}>{t('drillStart')}</button>
      ) : (
        <div className="stack">
          {d.kind === 'spelling' ? <p><b>{d.ar}</b> <span dir="ltr" className="muted">{d.ipa}</span> <span className="chip">{d.letters}</span></p> : null}
          {d.kind === 'listen' ? <button type="button" className="btn" onClick={() => d.say && speak(d.say)}>{t('drillPlay')}</button> : null}
          {d.kind === 'sentence' ? <><p dir="ltr"><b>{d.sentence}</b></p><p className="muted">{d.ar}</p></> : null}
          <input className="input" dir="ltr" autoComplete="off" autoCapitalize="none" spellCheck={false} value={typed} disabled={!!res}
            onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !res) check(); }}
            placeholder={t('typeAnswer')} aria-label={t('typeAnswer')} />
          {kind === 'speak' && canMic && !res ? <button type="button" className="btn" aria-pressed={mic} onClick={listen}>{mic ? t('speakStop') : t('speakStart')}</button> : null}
          {micErr ? <p className="muted" role="alert">{t('speakFail')}</p> : null}
          {res ? (
            <>
              <div className={res.ok ? 'notice ok' : 'notice'} role="status">{res.ok ? t('drillRight') : t('drillWrong')} <b dir="ltr">{res.answer}</b></div>
              <button type="button" className="btn primary" disabled={busy} onClick={() => next(kind)}>{t('drillNext')}</button>
            </>
          ) : <button type="button" className="btn primary" disabled={busy || !typed.trim()} onClick={check}>{t('drillCheck')}</button>}
        </div>
      )}
      {score.all > 0 ? <p className="muted">{t('drillScore')}: {score.ok} / {score.all}</p> : null}
    </div>
  );
}
