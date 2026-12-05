// One library item: the Arabic body first, then the English one. A draft is only reachable for staff, and the
// server is what decides that, not this page.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { libraryItem, type LibFull } from './api';
import { ShareButton } from '../components/ShareButton';
import { PrintButton } from '../components/PrintButton';

export function LibraryItem() {
  const { t } = useSettings();
  const { slug = '' } = useParams();
  const [item, setItem] = useState<LibFull | null>(null);
  const [failed, setFailed] = useState(false);
  useTitle(item?.found && item.title ? item.title : t('libTitle'));

  useEffect(() => {
    let alive = true;
    libraryItem(slug)
      .then((r) => { if (alive) setItem(r); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [slug]);

  if (failed) return <div className="stack"><div className="notice error" role="alert"><span>{t('errGeneric')}</span></div><Link className="btn" to="/library">{t('libBack')}</Link></div>;
  if (!item) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;
  if (!item.found) return <div className="stack"><h1>{t('libTitle')}</h1><p className="muted">{t('libMissing')}</p><Link className="btn" to="/library">{t('libBack')}</Link></div>;

  return (
    <div className="stack">
      <Link className="btn ghost sm" to="/library">{t('libBack')}</Link>
      <h1 dir="auto">{item.title}</h1>
      <div className="row wrap">
        <ShareButton title={item.title ?? t('libTitle')} />
        <PrintButton className="btn ghost sm" />
      </div>
      {item.title_en ? <p className="muted" dir="ltr">{item.title_en}</p> : null}
      <p className="faint small-note">
        {item.level ? t('libLevel').replace('{l}', item.level) : ''}
        {item.level && item.minutes ? ' · ' : ''}
        {item.minutes ? t('libMinutes').replace('{n}', String(item.minutes)) : ''}
        {!item.published ? ' · ' + t('libDraft') : ''}
      </p>
      {item.body ? <div className="card stack" dir="auto"><p className="qtext">{item.body}</p></div> : null}
      {item.body_en ? (
        <div className="card stack" dir="ltr">
          <span className="chip">{t('libReadEn')}</span>
          <p className="qtext">{item.body_en}</p>
        </div>
      ) : null}
    </div>
  );
}
