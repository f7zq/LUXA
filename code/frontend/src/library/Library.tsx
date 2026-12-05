// The library list: published items only (the server already hides drafts from members), filtered by kind.
// Nothing is counted or sorted here; the order is the server's.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { libraryList, type LibItem } from './api';

const KINDS = [null, 'story', 'dialogue', 'article'] as const;
const KIND_KEY: Record<string, string> = { story: 'libKindStory', dialogue: 'libKindDialogue', article: 'libKindArticle' };

export function Library() {
  const { t } = useSettings();
  useTitle(t('libTitle'));
  const [kind, setKind] = useState<string | null>(null);
  const [items, setItems] = useState<LibItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    libraryList(kind)
      .then((r) => { if (alive) { setItems(r.items ?? []); setFailed(false); } })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [kind]);

  return (
    <div className="stack">
      <h1>{t('libTitle')}</h1>
      <p className="muted">{t('libIntro')}</p>
      <div className="row wrap" role="group" aria-label={t('libTitle')}>
        {KINDS.map((k) => (
          <button key={k ?? 'all'} type="button" className="chip" aria-pressed={kind === k} onClick={() => { setItems(null); setKind(k); }}>
            {k ? t(KIND_KEY[k]) : t('libAll')}
          </button>
        ))}
      </div>
      {failed ? <div className="notice error" role="alert"><span>{t('errGeneric')}</span></div> : null}
      {items === null && !failed ? <div className="stack"><div className="skeleton" /><div className="skeleton" /></div> : null}
      {items && items.length === 0 ? <p className="muted">{t('libEmpty')}</p> : null}
      {items ? items.map((it) => (
        <Link className="card cardlink stack" key={it.slug} to={'/library/' + encodeURIComponent(it.slug)}>
          <div className="row between">
            <b dir="auto">{it.title}</b>
            <span className="chip">{t(KIND_KEY[it.kind] ?? 'libTitle')}</span>
          </div>
          {it.title_en ? <span className="muted" dir="ltr">{it.title_en}</span> : null}
          <span className="faint small-note">
            {it.level ? t('libLevel').replace('{l}', it.level) : ''}
            {it.level && it.minutes ? ' · ' : ''}
            {it.minutes ? t('libMinutes').replace('{n}', String(it.minutes)) : ''}
            {!it.published ? ' · ' + t('libDraft') : ''}
          </span>
        </Link>
      )) : null}
    </div>
  );
}
