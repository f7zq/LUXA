// Shared result screen for unit tests, exams and retries: the server-decided score, pass state and next step.
import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../settings';
import { testRetry, type Session, type SubmitResult } from './api';

export function TestResult({ r, session, onRetry, onRetryDay }: { r: SubmitResult; session: string; onRetry: (s: Session) => void; onRetryDay?: () => void }) {
  const { t } = useSettings();
  const nav = useNavigate();
  const passed = !!(r.done ?? r.passed ?? r.level_done);
  return (
    <div className="stack center">
      <h1>{r.kind === 'exam' ? t('examTitle') : r.kind === 'unit' ? t('unitTest') : t('trainTitle')}</h1>
      <div className="card resultcard">
        <div dir="ltr" className="bigscore">{r.score}%</div>
        <p className={passed ? 'ok-text' : 'muted'}>{passed ? t('examPassed') : t('examFailed')}</p>
        {r.breath ? <p className="notice">{t('breathBody')}</p> : null}
      </div>
      {!passed && r.kind === 'curriculum_day' && onRetryDay ? <button type="button" className="btn primary" onClick={onRetryDay}>{t('retryMissed')}</button> : null}
      {!passed && r.kind === 'unit' ? (
        <button type="button" className="btn ghost" onClick={() => testRetry(session).then(onRetry).catch(() => undefined)}>{t('retryMissed')}</button>
      ) : null}
      {r.next ? <button type="button" className="btn primary" onClick={() => nav('/learn/lesson/' + encodeURIComponent(r.next!))}>{t('nextLesson')}</button> : null}
      <Link className="btn" to="/learn">{t('backToMap')}</Link>
    </div>
  );
}
