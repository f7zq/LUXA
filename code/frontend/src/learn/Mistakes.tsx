// Mistake doctor: the student's own mistakes with the correction, from api.mistakes_list (migration 004). Export is a paid feature, later.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { mistakesList, type MistakeRow } from './api';

export function Mistakes() {
  const { t } = useSettings();
  useTitle(t('mistakesTitle'));
  const [rows, setRows] = useState<MistakeRow[] | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let on = true;
    mistakesList().then((r) => on && setRows(r)).catch(() => on && setErr(true));
    return () => { on = false; };
  }, []);

  if (err) return <div className="empty"><p>{t('loadFailed')}</p><button type="button" className="btn" onClick={() => location.reload()}>{t('retry')}</button></div>;
  if (!rows) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;

  return (
    <div className="stack">
      <h1>{t('mistakesTitle')}</h1>
      <p className="muted">{t('mistakesIntro')}</p>
      {rows.length === 0 ? <div className="empty"><p>{t('mistakesEmpty')}</p></div> : rows.map((m, k) => (
        <div key={m.item_id + m.at + k} className="card">
          <div dir="ltr" className="start">
            <b>{m.word ?? m.item_id}</b>
            {m.given ? <span className="muted"> ← {m.given}</span> : null}
          </div>
          {m.ar ? <div className="faint tiny mt1">{m.ar}</div> : null}
        </div>
      ))}
      <button type="button" className="btn ghost" disabled title={t('paidFeature')}>{t('exportCards')}</button>
      <Link className="btn" to="/learn/train">{t('trainTitle')}</Link>
    </div>
  );
}
