// The dictionary page: the word of the week, then a lookup that answers as you type. The server decides what a word
// is and whether it exists; the page never guesses a meaning and never invents a suggestion.
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { speak } from '../learn/Quiz';
import { dictionaryLookup, wordOfWeek, type DictItem, type Lookup, type WeekWord } from './api';

export function Dictionary() {
  const { t } = useSettings();
  useTitle(t('dictTitle'));
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('w') ?? '');
  const [res, setRes] = useState<Lookup | null>(null);
  const [week, setWeek] = useState<WeekWord | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    let alive = true;
    wordOfWeek().then((w) => { if (alive) setWeek(w); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const word = q.trim();
    if (word.length < 2) return;
    const mine = ++seq.current;
    const id = setTimeout(() => {
      setBusy(true);
      dictionaryLookup(word)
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
    if (v.trim()) next.set('w', v.trim()); else next.delete('w');
    setParams(next, { replace: true });
  };

  const row = (it: DictItem, key: string) => (
    <div className="card stack" key={key}>
      <div className="row between">
        <b dir="ltr" className="bigscore">{it.word}</b>
        <span className="row">
          {it.level ? <span className="chip">{t('dictLevel')}: <bdi dir="ltr">{it.level}</bdi></span> : null}
          <button type="button" className="chip" onClick={() => speak(it.word)}>{t('listen')}</button>
        </span>
      </div>
      <span className="muted" dir="auto">{it.ar ?? ''} {it.pos ? <span className="faint">· {it.pos}</span> : null} {it.ipa ? <span className="faint" dir="ltr">· {it.ipa}</span> : null}</span>
      {it.expl ? <p className="muted">{it.expl}</p> : null}
      {it.examples && it.examples.length ? (
        <div className="stack tight">
          <span className="faint small-note">{t('dictExamples')}</span>
          <ul className="plain stack tight">
            {it.examples.slice(0, 3).map((ex, i) => (
              <li key={i} className="muted">
                <span dir="ltr">{ex.en}</span>
                {ex.ar ? <span className="faint"> — {ex.ar}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="stack">
      <h1>{t('dictTitle')}</h1>
      <p className="muted">{t('dictIntro')}</p>
      <input className="input" value={q} onChange={(e) => onType(e.target.value)} placeholder={t('dictPh')} aria-label={t('dictPh')} dir="auto" autoComplete="off" />
      {busy ? <p className="faint small-note" role="status">{t('loading')}</p> : null}
      {failed ? <div className="notice error" role="alert"><span>{t('errGeneric')}</span></div> : null}
      {res && !busy ? (
        res.items.length
          ? <p className="faint small-note" role="status">{t('dictResults').replace('{n}', String(res.items.length))}</p>
          : <p className="muted">{t('dictNoResult')}</p>
      ) : null}
      {res ? res.items.map((it) => row(it, it.word)) : null}
      {week && week.found ? (
        <section className="card stack">
          <span className="chip">{t('dictWotw')}</span>
          <div className="row between">
            <b dir="ltr" className="bigscore">{week.word}</b>
            <button type="button" className="chip" onClick={() => speak(week.word ?? '')}>{t('listen')}</button>
          </div>
          <span className="muted" dir="auto">{week.ar ?? ''} {week.pos ? <span className="faint">· {week.pos}</span> : null}</span>
          {week.expl ? <p className="muted">{week.expl}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
