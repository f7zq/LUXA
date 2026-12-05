// Daily word review: due words from the server (capped by the owner setting), remember/forgot moves them on the ladder.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { reviewAnswer, reviewDue, type ReviewAnswer, type ReviewDue } from './api';
import { speak } from './Quiz';

export function Review() {
  const { t } = useSettings();
  useTitle(t('reviewTitle'));
  const [due, setDue] = useState<ReviewDue | null>(null);
  const [i, setI] = useState(0);
  const [show, setShow] = useState(false);
  const [stubborn, setStubborn] = useState<ReviewAnswer | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let on = true;
    reviewDue().then((r) => on && setDue(r)).catch(() => on && setErr(true));
    return () => { on = false; };
  }, []);

  if (err) return <div className="empty"><p>{t('loadFailed')}</p><button type="button" className="btn" onClick={() => location.reload()}>{t('retry')}</button></div>;
  if (!due) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;

  const items = due.items;
  if (items.length === 0) {
    return <div className="empty"><h1>{t('reviewTitle')}</h1><p className="muted">{t('reviewEmpty')}</p><Link className="btn" to="/learn">{t('backToMap')}</Link></div>;
  }
  if (i >= items.length) {
    return <div className="empty"><h1>{t('reviewDone')}</h1><Link className="btn primary" to="/learn">{t('backToMap')}</Link></div>;
  }
  const it = items[i];

  const answer = (correct: boolean) => {
    reviewAnswer(it.item_id, correct)
      .then((r) => {
        if (r.stubborn) { setStubborn(r); return; }
        setStubborn(null); setShow(false); setI(i + 1);
      })
      .catch(() => setErr(true));
  };

  if (stubborn?.card) {
    const c = stubborn.card;
    return (
      <div className="stack">
        <h1>{t('stubbornTitle')}</h1>
        <p className="muted">{t('stubbornBody')}</p>
        <div className="card center stack">
          <b dir="ltr" className="bigscore">{c.word}</b>
          {c.ipa ? <span className="muted" dir="ltr">{c.ipa}</span> : null}
          <b className="qtext">{c.ar}</b>
          {c.explanation ? <p className="muted">{c.explanation}</p> : null}
          {c.example ? <p dir="ltr" className="muted">{c.example}</p> : null}
        </div>
        <button type="button" className="btn primary" onClick={() => { setStubborn(null); setShow(false); setI(i + 1); }}>{t('next')}</button>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="row between">
        <h1 className="flush">{t('reviewTitle')}</h1>
        <span className="chip" dir="ltr">{i + 1} / {items.length}</span>
      </div>
      <div className="card center stack">
        <span className="faint">{t('reviewWord')}</span>
        <b dir="ltr" className="bigscore">{it.word}</b>
        <span className="muted" dir="ltr">{it.ipa ?? ''} <button type="button" className="chip" onClick={() => speak(it.word)}>{t('listen')}</button></span>
        {show ? <b className="qtext">{it.ar}</b>
          : <button type="button" className="btn ghost" onClick={() => setShow(true)}>{t('tapMeaning')}</button>}
      </div>
      <div className="row">
        <button type="button" className="btn danger grow" disabled={!show} onClick={() => answer(false)}>{t('forgot')}</button>
        <button type="button" className="btn primary grow" disabled={!show} onClick={() => answer(true)}>{t('remembered')}</button>
      </div>
      <p className="faint center tiny">{t('reviewWord')}: <span dir="ltr">{due.total_due}</span> · {t('dailyGoal')}: <span dir="ltr">{due.cap}</span></p>
    </div>
  );
}
