// One quiz runner for every scored session (lesson check, unit test, exam, placement).
// The server scores everything; this component only renders questions and collects answers.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import type { Question, SubmitResult } from './api';
import { testSubmit, testTouch, testLeave } from './api';

export function speak(text: string, lang = 'en-US') {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch { /* speech is a free browser extra; silence is fine */ }
}

export function optionsOf(q: Question): string[] {
  if (!q.options) return [];
  return Array.isArray(q.options) ? q.options : Object.values(q.options);
}

export function Quiz({ session, questions, onDone, submit = testSubmit }: { session: string; questions: Question[]; onDone: (r: SubmitResult) => void; submit?: (session: string, answers: Record<string, string>) => Promise<SubmitResult> }) {
  // The robot stands aside only while a test is being answered. This keeps that true for a long test and stops it the
  // moment the student leaves the page, so an abandoned test never closes the chat for the rest of the day.
  useEffect(() => {
    let alive = true;
    void testTouch(session).catch(() => undefined);
    const beat = setInterval(() => { if (alive) void testTouch(session).catch(() => undefined); }, 240000);
    return () => { alive = false; clearInterval(beat); void testLeave(session).catch(() => undefined); };
  }, [session]);

  const { t, lang } = useSettings();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const q = questions[i];
  if (!q) return null;
  const given = picked ?? (typed.trim() || null);

  const advance = async () => {
    if (!given || busy) return;
    const all = { ...answers, [q.id]: given };
    setAnswers(all);
    setPicked(null);
    setTyped('');
    if (i + 1 < questions.length) { setI(i + 1); return; }
    setBusy(true);
    setErr(false);
    try { onDone(await submit(session, all)); }
    catch { setErr(true); setAnswers({}); setI(0); }
    finally { setBusy(false); }
  };

  return (
    <div className="stack">
      <div className="row">
        <span className="chip" dir="ltr">{i + 1} / {questions.length}</span>
        {q.hint ? <span className="faint">{q.hint}</span> : null}
      </div>
      <div className="card">
        <p className="qtext" dir="auto">{q.q}</p>
        {lang === 'ar' && q.q_ar ? <p className="qtranslation" dir="rtl">{q.q_ar}</p> : null}
        {q.listen ? (
          <button type="button" className="btn mt3" onClick={() => speak(q.listen!)}>{t('listen')}</button>
        ) : null}
      </div>
      {q.typed ? (
        <input className="input" dir="ltr" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t('typeAnswer')} aria-label={t('typeAnswer')} />
      ) : (
        <div className="stack">
          {optionsOf(q).map((o) => (
            <button key={o} type="button" className="btn opt" dir="ltr" aria-pressed={picked === o}
              onClick={() => setPicked(o)}>{o}</button>
          ))}
        </div>
      )}
      {err ? <p className="notice" role="alert">{t('loadFailed')}</p> : null}
      <button type="button" className="btn primary" disabled={!given || busy} onClick={advance}>
        {i + 1 < questions.length ? t('next') : t('check')}
      </button>
    </div>
  );
}
