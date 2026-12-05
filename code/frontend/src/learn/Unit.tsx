// One unit: its activities with open/done state from the server, then the unit test entry.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { learnUnit, testStart, type ActivityRow, type Session, type SubmitResult } from './api';
import { Quiz } from './Quiz';
import { TestResult } from './TestResult';

export function Unit() {
  const { t } = useSettings();
  const { level = '', unit = '' } = useParams();
  useTitle(unit);
  const nav = useNavigate();
  const [rows, setRows] = useState<ActivityRow[] | null>(null);
  const [err, setErr] = useState(false);
  const [test, setTest] = useState<Session | null>(null);
  const [done, setDone] = useState<SubmitResult | null>(null);

  useEffect(() => {
    let on = true;
    learnUnit(level, unit).then((r) => on && setRows(r)).catch(() => on && setErr(true));
    return () => { on = false; };
  }, [level, unit]);

  if (err) return <div className="empty"><p>{t('loadFailed')}</p><button type="button" className="btn" onClick={() => location.reload()}>{t('retry')}</button></div>;
  if (done && test) return <TestResult r={done} session={test.session} onRetry={(s) => { setDone(null); setTest(s); }} />;
  if (test) return <Quiz session={test.session} questions={test.questions} onDone={setDone} />;
  if (!rows) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;

  const allDone = rows.filter((r) => r.mandatory).every((r) => r.done);
  return (
    <div className="stack">
      <h1>{unit}</h1>
      {rows.map((r) => (
        <div key={r.activity_id} className="card row between">
          <div className="grow">
            <b dir="auto">{r.title}</b>
            <div className="faint tiny">{r.mandatory ? t('mandatory') : t('optional')} · {r.ctype}</div>
          </div>
          {r.done ? <span className="chip">{t('doneMark')}</span>
            : r.open ? <button type="button" className="btn primary" onClick={() => nav('/learn/lesson/' + encodeURIComponent(r.activity_id))}>{t('startLesson')}</button>
            : <span className="faint">{t('locked')}</span>}
        </div>
      ))}
      <button type="button" className="btn primary" disabled={!allDone}
        onClick={() => testStart('unit', level, unit).then(setTest).catch(() => setErr(true))}>
        {t('unitTest')}
      </button>
      <Link className="btn" to="/learn">{t('backToMap')}</Link>
    </div>
  );
}
