import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { curriculumDayStart, curriculumDaySubmit, type Session, type SubmitResult } from './api';
import { Quiz } from './Quiz';
import { TestResult } from './TestResult';

export function CurriculumDayTest() {
  const { lang } = useSettings();
  const ar = lang === 'ar';
  useTitle(ar ? 'اختبار اليوم' : 'Daily assessment');
  const nav = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { let live = true; curriculumDayStart().then((r) => { if (live) setSession(r); }).catch(() => { if (live) setError(true); }); return () => { live = false; }; }, []);
  if (result && session) return <TestResult r={{ ...result, kind: 'curriculum_day' }} session={session.session} onRetry={() => undefined} onRetryDay={() => { setResult(null); setSession(null); void curriculumDayStart().then(setSession).catch(() => setError(true)); }} />;
  if (session) return <div className="stack"><h1>{ar ? 'اختبار اليوم' : 'Daily assessment'}</h1><p className="muted tiny">{ar ? 'تحتاج إلى 80٪ على الأقل لاجتياز اليوم. إذا لم تنجح، يمكنك إعادة الاختبار.' : 'You need at least 80% to pass the day. If you do not pass, you can try again.'}</p><Quiz session={session.session} questions={session.questions} submit={curriculumDaySubmit} onDone={setResult} /></div>;
  if (error) return <div className="card stack"><p>{ar ? 'لا يمكن بدء الاختبار الآن. تأكد من إكمال أنشطة اليوم وأن اليوم مفتوح.' : 'The assessment cannot start yet. Complete today’s activities and check that the day is unlocked.'}</p><button className="btn" onClick={() => nav('/learn')}>{ar ? 'العودة إلى الرحلة' : 'Back to journey'}</button></div>;
  return <div className="skeleton" />;
}
