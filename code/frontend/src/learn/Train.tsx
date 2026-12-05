// Practice center: the weakest words with a practice session over them, review entry, and the mistakes list.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { weakest, weakestPractice, type Session, type SubmitResult, type Weakest } from './api';
import { Quiz } from './Quiz';
import { TestResult } from './TestResult';
import { AdEvery } from '../ads/AdSlot';
import { Fragment } from 'react';
import { Drills } from './Drills';
import { Squad } from './Squad';

export function Train() {
  const { t } = useSettings();
  useTitle(t('trainTitle'));
  const [w, setW] = useState<Weakest | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [done, setDone] = useState<SubmitResult | null>(null);
  const [err, setErr] = useState(false);
  const [tab, setTab] = useState<'review' | 'quick' | 'challenges' | 'progress'>('review');

  useEffect(() => {
    let on = true;
    weakest().then((r) => on && setW(r)).catch(() => on && setErr(true));
    return () => { on = false; };
  }, []);

  if (err) return <div className="empty"><p>{t('loadFailed')}</p><button type="button" className="btn" onClick={() => location.reload()}>{t('retry')}</button></div>;
  if (done && session) return <TestResult r={done} session={session.session} onRetry={setSession} />;
  if (session) return <Quiz session={session.session} questions={session.questions} onDone={setDone} />;
  if (!w) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;

  return (
    <div className="stack">
      <h1>{t('trainTitle')}</h1>
      <nav className="section-tabs" aria-label={t('trainTitle')}>
        {(['review', 'quick', 'challenges', 'progress'] as const).map((key) => <button key={key} type="button" className={'section-tab' + (tab === key ? ' active' : '')} aria-pressed={tab === key} onClick={() => setTab(key)}>{t('trainTab' + key[0].toUpperCase() + key.slice(1))}</button>)}
      </nav>
      {tab === 'review' ? <>
      <div className="card stack">
        <b>{t('weakestWords')}</b>
        {w.words.length === 0 ? <p className="muted">{t('mistakesEmpty')}</p> : (
          <>
            {w.words.map((x, i) => (
              <Fragment key={x.item_id}>
                <div className="row between">
                  <span dir="ltr"><b>{x.word}</b></span>
                  <span className="muted">{x.ar}</span>
                </div>
                <AdEvery slot="drills" index={i} />
              </Fragment>
            ))}
            <button type="button" className="btn primary" onClick={() => weakestPractice().then(setSession).catch(() => setErr(true))}>{t('trainWeakest')}</button>
          </>
        )}
      </div>
      <Link className="btn ghost" to="/learn/review">{t('reviewNow')}</Link>
      </> : null}
      {tab === 'quick' ? <Drills /> : null}
      {tab === 'challenges' ? <div className="stack"><Squad /><div className="card stack"><b>{t('trainQuickLinks')}</b><Link className="btn" to="/learn/cards">{t('flashTitle')}</Link><Link className="btn" to="/learn/speed">{t('speedTitle')}</Link><Link className="btn" to="/learn/questions">{t('qTitle')}</Link></div></div> : null}
      {tab === 'progress' ? <div className="stack">{w.skill ? <div className="card"><b>{t('weakestSkill')}:</b> <span dir="ltr">{w.skill}</span></div> : null}<Link className="btn" to="/learn/level-test">{t('compTitle')}</Link><Link className="btn" to="/learn/mistakes">{t('mistakesTitle')}</Link></div> : null}
    </div>
  );
}
