// One search over the dictionary, the lessons and the library. The server ranks and categorises; the page shows
// what came back, the suggestions when nothing did, and never a result it made up.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { searchAll, type SearchRes } from './api';

const KIND_KEY: Record<string, string> = { word: 'searchWord', lesson: 'searchLesson', story: 'searchLibrary', dialogue: 'searchLibrary', article: 'searchLibrary' };

export function Search() {
  const { t } = useSettings();
  useTitle(t('searchTitle'));
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [res, setRes] = useState<SearchRes | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) return;
    const mine = ++seq.current;
    const id = setTimeout(() => {
      setBusy(true);
      searchAll(query)
        .then((r) => { if (mine === seq.current) { setRes(r); setFailed(false); } })
        .catch(() => { if (mine === seq.current) { setRes(null); setFailed(true); } })
        .finally(() => { if (mine === seq.current) setBusy(false); });
    }, 300);
    return () => clearTimeout(id);
  }, [q]);

  const onType = (v: string) => {
    setQ(v);
    if (v.trim().length < 2) { setRes(null); setBusy(false); }
    const next = new URLSearchParams(params);
    if (v.trim()) next.set('q', v.trim()); else next.delete('q');
    setParams(next, { replace: true });
  };

  return (
    <div className="stack">
      <h1>{t('searchTitle')}</h1>
      <p className="muted">{t('searchIntro')}</p>
      <input className="input" value={q} onChange={(e) => onType(e.target.value)} placeholder={t('searchPh')} aria-label={t('searchPh')} dir="auto" autoComplete="off" />
      {busy ? <p className="faint small-note" role="status">{t('loading')}</p> : null}
      {failed ? <div className="notice error" role="alert"><span>{t('errGeneric')}</span></div> : null}
      {res && res.correction ? <p className="muted small-note">{t('searchDidYouMean')} <bdi dir="ltr">{res.correction}</bdi></p> : null}
      {res && !busy ? (
        res.items.length
          ? <p className="faint small-note" role="status">{t('searchCount').replace('{n}', String(res.items.length))}</p>
          : <p className="muted">{t('searchEmpty')}</p>
      ) : null}
      {res ? res.items.map((hit, i) => (
        <Link className="card cardlink stack" key={hit.href + i} to={hit.href}>
          <div className="row between">
            <b dir="auto">{hit.title}</b>
            <span className="chip">{t(KIND_KEY[hit.kind] ?? 'searchTitle')}</span>
          </div>
          {hit.excerpt ? <span className="muted" dir="auto">{hit.excerpt}</span> : null}
        </Link>
      )) : null}
      {res && res.items.length === 0 && res.suggestions.length ? (
        <div className="row wrap">
          <span className="faint small-note">{t('searchTry')}</span>
          {res.suggestions.map((s, i) => (
            <button key={s.href + i} type="button" className="chip" onClick={() => onType(s.title)}>{s.title}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
