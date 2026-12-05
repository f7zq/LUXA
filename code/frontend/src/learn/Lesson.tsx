// The 3-step lesson: explanation card, two practice questions with instant Arabic feedback, then the 80% check.
// Correct answers never reach the browser before answering: practice feedback and the check verdict come from the server.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { favToggle, learnOpen, learnStart, noteSet, practiceAnswer, practiceStart, type LessonCard, type Session, type SubmitResult } from './api';
import { Quiz, optionsOf, speak } from './Quiz';
import Robot3D from '../components/Robot3D';

type Step = 'card' | 'practice' | 'check' | 'result';

export function Lesson() {
  const { t, lang } = useSettings();
  const { activity = '' } = useParams();
  const nav = useNavigate();
  const [card, setCard] = useState<LessonCard | null>(null);
  const [step, setStep] = useState<Step>('card');
  const [session, setSession] = useState<Session | null>(null);
  const [qi, setQi] = useState(0);
  const [fb, setFb] = useState<{ ok: boolean; answer: string; explanation: string } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [note, setNote] = useState('');
  const [fav, setFav] = useState(false);
  const [err, setErr] = useState(false);
  useTitle(card ? String(card.payload.title ?? card.payload.word ?? '') : '');

  useEffect(() => {
    let on = true;
    learnOpen(activity).then((c) => { if (on) { setCard(c); setNote(c.note ?? ''); setFav(c.fav); } }).catch(() => on && setErr(true));
    return () => { on = false; };
  }, [activity]);

  if (err) return <div className="empty"><p>{t('loadFailed')}</p><Link className="btn" to="/learn">{t('backToMap')}</Link></div>;
  if (!card) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;

  const p = card.payload as Record<string, string | undefined>;
  const word = p.word, ar = p.ar, ipa = p.ipa, expl = p.ar_expl, ex = (card.payload.ex as { en?: string } | undefined)?.en;

  const startPractice = () => {
    practiceStart(activity).then((s) => { setSession(s); setQi(0); setFb(null); setStep('practice'); }).catch(() => setErr(true));
  };
  const startCheck = () => {
    learnStart(activity).then((s) => { setSession(s); setStep('check'); }).catch(() => setErr(true));
  };
  const answerPractice = (given: string) => {
    const q = session!.questions[qi];
    practiceAnswer(session!.session, q.id, given).then((r) => setFb(r)).catch(() => setErr(true));
  };
  const nextPractice = () => {
    setFb(null); setPicked(null); setTyped('');
    if (qi + 1 < (session?.questions.length ?? 0)) setQi(qi + 1);
    else startCheck();
  };

  if (step === 'result' && result) {
    const passed = !!result.done;
    return (
      <div className="stack center">
        <Robot3D size="small" mood={passed ? 'celebrate' : 'think'} alt={t('botName')} />
        <h1>{passed ? t('resultWell') : t('resultRetry')}</h1>
        <div className="card row jc-center">
          <span><b dir="ltr" className="bigscore">{result.review?.filter((r) => r.ok).length ?? 0} / {result.review?.length ?? 0}</b> {t('rightAnswers')}</span>
          <span><b dir="ltr" className="bigscore">{result.score}%</b></span>
        </div>
        {result.breath ? <p className="notice">{t('breathBody')}</p> : null}
        {passed && result.next ? <button type="button" className="btn primary" onClick={() => nav('/learn/lesson/' + encodeURIComponent(result.next!))}>{t('nextLesson')}</button> : null}
        {!passed ? <button type="button" className="btn primary" onClick={() => { setResult(null); setStep('card'); }}>{t('retry')}</button> : null}
        <Link className="btn" to="/learn">{t('backToMap')}</Link>
      </div>
    );
  }

  if (step === 'check' && session) {
    return (
      <div className="stack">
        <h2 className="faint">{t('checkStep')}</h2>
        <Quiz session={session.session} questions={session.questions} onDone={(r) => { setResult(r); setStep('result'); }} />
      </div>
    );
  }

  if (step === 'practice' && session) {
    const q = session.questions[qi];
    const opts = optionsOf(q);
    const given = picked ?? (typed.trim() || null);
    return (
      <div className="stack">
        <h2 className="faint">{t('practiceStep')} <span dir="ltr">{qi + 1} / {session.questions.length}</span></h2>
        <div className="card">
          <p className="qtext" dir="auto">{q.q}</p>
          {lang === 'ar' && q.q_ar ? <p className="qtranslation" dir="rtl">{q.q_ar}</p> : null}
          {q.listen ? <button type="button" className="btn mt3" onClick={() => speak(q.listen!)}>{t('listen')}</button> : null}
          {q.hint ? <p className="faint">{q.hint}</p> : null}
        </div>
        {fb ? (
          <div className={fb.ok ? 'notice ok' : 'notice'} role="status">
            <div className="stack tight">
              <b>{fb.ok ? t('correct') : t('wrong')}</b>
              {!fb.ok ? <span>{t('theAnswer')}: <b dir="ltr">{fb.answer}</b></span> : null}
              <span className="muted">{fb.explanation}</span>
            </div>
          </div>
        ) : q.typed ? (
          <input className="input" dir="ltr" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t('typeAnswer')} aria-label={t('typeAnswer')} />
        ) : (
          <div className="stack">
            {opts.map((o) => (
              <button key={o} type="button" className="btn opt" dir="ltr" aria-pressed={picked === o}
                onClick={() => setPicked(o)}>{o}</button>
            ))}
          </div>
        )}
        {fb ? (
          <button type="button" className="btn primary" onClick={nextPractice}>{t('next')}</button>
        ) : (
          <button type="button" className="btn primary" disabled={!given} onClick={() => answerPractice(given!)}>{t('check')}</button>
        )}
      </div>
    );
  }

  return (
    <div className="stack">
      <h2 className="faint">{t('explainCard')}</h2>
      <div className="card center stack">
        <Robot3D size="small" mood="greet" alt={t('botName')} />
        {word ? (
          <>
            <b dir="ltr" className="bigscore">{word}</b>
            <span className="muted" dir="ltr">{ipa ?? ''} <button type="button" className="chip" onClick={() => speak(word)}>{t('listen')}</button></span>
            <b className="qtext">{ar}</b>
          </>
        ) : (
          <b dir="auto" className="bigscore">{p.title}</b>
        )}
        {expl ? <p className="muted">{expl}</p> : null}
        {ex ? <p dir="ltr" className="muted">{ex}</p> : null}
      </div>
      <Link className="btn ghost" to={`/bot?activity=${encodeURIComponent(activity)}`}>{t('botAskLesson')}</Link>
      <div className="card stack">
        <div className="row between">
          <b>{t('saveNote')}</b>
          <button type="button" className="chip" onClick={() => { favToggle(activity).then(setFav).catch(() => undefined); }}>{fav ? t('favRemove') : t('favAdd')}</button>
        </div>
        <textarea className="input" rows={2} value={note} placeholder={t('notePh')} onChange={(e) => setNote(e.target.value)} />
        <button type="button" className="btn ghost" onClick={() => noteSet(activity, note).catch(() => undefined)}>{t('saveNote')}</button>
      </div>
      <button type="button" className="btn primary" onClick={startPractice}>{t('practiceStep')}</button>
    </div>
  );
}
