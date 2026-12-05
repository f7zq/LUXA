// The comprehensive level test: questions from every level in one sitting. The result is a starting recommendation, not
// a lock; the server grades it and keeps the unit exam as the only gate for progress.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { compStart, compSubmit, type CompResult, type Session } from './api';
import { speak } from './Quiz';

export function LevelTest() {
  const { t } = useSettings();
  useTitle(t('compTitle'));
  const [session, setSession] = useState<Session | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [i, setI] = useState(0);
  const [res, setRes] = useState<CompResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);

  const start = () => {
    setErr(false); setRes(null); setAnswers({}); setI(0); setBusy(true);
    compStart().then(setSession).catch(() => setErr(true)).finally(() => setBusy(false));
  };

  if (err) return <div className="empty"><p>{t('loadFailed')}</p><button type="button" className="btn" onClick={start}>{t('retry')}</button></div>;

  if (res) {
    return (
      <div className="stack">
        <h1>{t('compDone')}</h1>
        <div className="card stack">
          <span className="muted">{t('compRecommended')}</span>
          <b className="bigscore" dir="ltr">{res.recommended}</b>
          {res.recommended !== res.my_level ? <p className="muted">{t('compDifferent')}</p> : null}
        </div>
        <div className="card stack">
          <b>{t('compBreakdown')}</b>
          {res.levels.map((l) => (
            <div key={l.level} className="row between">
              <span className="nowrap" dir="ltr">{l.level}</span>
              <span className="row grow">
                <span className="grow"><progress className="bar" max={100} value={l.pct} aria-label={l.level} /></span>
                <span className="muted tiny nowrap" dir="ltr">{l.right}/{l.total}</span>
              </span>
            </div>
          ))}
        </div>
        <button type="button" className="btn primary" onClick={start}>{t('compAgain')}</button>
        <Link className="btn ghost" to="/learn/train">{t('trainTitle')}</Link>
        <div className="panelend" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="stack">
        <div className="row between"><h1>{t('compTitle')}</h1><Link className="btn ghost sm" to="/learn/train">{t('trainTitle')}</Link></div>
        <div className="card stack">
          <b>{t('compIntro')}</b>
          <p className="muted">{t('compHow')}</p>
          <button type="button" className="btn primary" disabled={busy} onClick={start}>{t('compStart')}</button>
        </div>
        <div className="panelend" />
      </div>
    );
  }

  const q = session.questions[i];
  const pick = (v: string) => setAnswers({ ...answers, [q.id]: v });
  const next = () => {
    if (i + 1 < session.questions.length) { setI(i + 1); return; }
    setBusy(true);
    compSubmit(session.session, answers).then(setRes).catch(() => setErr(true)).finally(() => setBusy(false));
  };
  const opts = Array.isArray(q.options) ? q.options : Object.values(q.options ?? {});
  const given = (answers[q.id] ?? '').trim();

  return (
    <div className="stack">
      <div className="row between"><h1 className="flush">{t('compTitle')}</h1><span className="chip" dir="ltr">{i + 1} / {session.questions.length}</span></div>
      <div className="card stack">
        <b dir="auto">{q.q}</b>
        {q.listen ? <button type="button" className="btn mt3" onClick={() => speak(q.listen!)}>{t('listen')}</button> : null}
        {q.typed ? (
          <input className="input" dir="ltr" value={answers[q.id] ?? ''} onChange={(e) => pick(e.target.value)}
            placeholder={t('typeAnswer')} aria-label={t('typeAnswer')} />
        ) : (
          <div className="stack">
            {opts.map((o, k) => (
              <button key={k} type="button" dir="auto" aria-pressed={answers[q.id] === o}
                className={'btn' + (answers[q.id] === o ? ' primary' : '')} onClick={() => pick(o)}>{o}</button>
            ))}
          </div>
        )}
      </div>
      <button type="button" className="btn primary" disabled={!given || busy} onClick={next}>
        {i + 1 < session.questions.length ? t('next') : t('compFinish')}
      </button>
      <div className="panelend" />
    </div>
  );
}
