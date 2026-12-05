// Adaptive placement: rounds from the server; 4+ right moves up, 2 or fewer moves down, otherwise the level is set.
// "One level easier" is available right after a result and the server refuses harder.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { placementEasier, testStart, type Session, type SubmitResult } from './api';
import { Quiz } from './Quiz';

export function Placement() {
  const { t } = useSettings();
  useTitle(t('placementTitle'));
  const nav = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [round, setRound] = useState(1);
  const [level, setLevel] = useState('A1');
  const [err, setErr] = useState(false);

  useEffect(() => {
    testStart('placement', 'A1').then(setSession).catch(() => setErr(true));
  }, []);

  const onDone = (r: SubmitResult) => {
    if (r.done) { setResult(r); return; }
    const nl = r.next_level ?? 'A1';
    setLevel(nl); setRound(round + 1); setSession(null);
    testStart('placement', nl).then(setSession).catch(() => setErr(true));
  };

  if (err) return <div className="empty"><p>{t('loadFailed')}</p><button type="button" className="btn" onClick={() => location.reload()}>{t('retry')}</button></div>;

  if (result) {
    return (
      <div className="stack center">
        <h1>{t('placementDone')}</h1>
        <div className="card resultcard">
          <span className="muted">{t('placementResult')}</span>
          <div dir="ltr" className="bigscore">{result.level}</div>
        </div>
        <button type="button" className="btn ghost"
          onClick={() => placementEasier().then(() => nav('/learn')).catch(() => undefined)}>{t('placementEasier')}</button>
        <button type="button" className="btn primary" onClick={() => nav('/learn')}>{t('placementGo')}</button>
      </div>
    );
  }

  if (!session) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;
  return (
    <div className="stack">
      <div className="row between">
        <h1 className="flush">{t('placementTitle')}</h1>
        <span className="chip">{t('placementRound')} <span dir="ltr">{round}</span> · <span dir="ltr">{level}</span></span>
      </div>
      <Quiz session={session.session} questions={session.questions} onDone={onDone} />
      <Link className="btn" to="/learn">{t('backToMap')}</Link>
    </div>
  );
}
