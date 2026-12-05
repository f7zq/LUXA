// Speed challenge: as many words as you can against a clock the server keeps. The page only shows the countdown and
// sends each choice; the run, the time and the right answers all live on the server.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { speedAnswer, speedFinish, speedStart, type SpeedRun, type SpeedResult } from './api';

export function Speed() {
  const { t } = useSettings();
  useTitle(t('speedTitle'));
  const [run, setRun] = useState<SpeedRun | null>(null);
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState<number | null>(null);
  const [res, setRes] = useState<SpeedResult | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    if (!run || res) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((new Date(run.ends_at).getTime() - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) { setRes(null); void speedFinish(run.run).then(setRes).catch(() => setErr(true)); }
    }, 500);
    return () => clearInterval(id);
  }, [run, res]);

  const start = () => { setErr(false); setRes(null); setI(0); setPicked(null); setRight(null); speedStart().then((r) => { setRun(r); setLeft(Math.round((new Date(r.ends_at).getTime() - Date.now()) / 1000)); }).catch(() => setErr(true)); };

  const choose = (choice: number) => {
    if (!run || picked !== null) return;
    const q = run.questions[i];
    setPicked(choice);
    speedAnswer(run.run, q.id, choice).then((r) => {
      setRight(r.right);
      setTimeout(() => {
        setPicked(null); setRight(null);
        if (i + 1 >= run.questions.length) void speedFinish(run.run).then(setRes).catch(() => setErr(true));
        else setI(i + 1);
      }, 500);
    }).catch(() => setErr(true));
  };

  if (err) return <div className="empty"><p>{t('loadFailed')}</p><button type="button" className="btn" onClick={start}>{t('retry')}</button></div>;

  return (
    <div className="stack">
      <div className="row between"><h1>{t('speedTitle')}</h1><Link className="btn ghost sm" to="/learn/train">{t('trainTitle')}</Link></div>
      {!run ? (
        <div className="card stack">
          <b>{t('speedIntro')}</b>
          <p className="muted">{t('speedHow')}</p>
          <button type="button" className="btn primary" onClick={start}>{t('speedStart')}</button>
        </div>
      ) : res ? (
        <div className="card stack">
          <b>{t('speedDone')}</b>
          <p>{t('speedScore')} <b dir="ltr">{res.score}</b></p>
          <p className="muted">{t('speedCorrect')} {res.correct} / {res.answered}</p>
          <p className="muted">{t('speedBest')} <span dir="ltr">{res.best ?? 0}</span></p>
          <button type="button" className="btn primary" onClick={start}>{t('speedAgain')}</button>
        </div>
      ) : (
        <div className="stack">
          <div className="row between"><span className="muted" dir="ltr">{i + 1} / {run.questions.length}</span><span className={'chip' + (left <= 10 ? ' warn' : '')} dir="ltr">{left}s</span></div>
          <div className="card stack">
            <b className="flashword" dir="ltr">{run.questions[i].w}</b>
          </div>
          <div className="stack">
            {run.questions[i].o.map((o, k) => (
              <button key={k} type="button" dir="auto"
                className={'btn' + (picked === null ? '' : k === right ? ' primary' : k === picked ? ' ghost' : ' ghost')}
                onClick={() => choose(k)}>{o}</button>
            ))}
          </div>
        </div>
      )}
      <div className="panelend" />
    </div>
  );
}
