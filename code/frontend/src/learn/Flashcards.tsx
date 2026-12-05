// Flashcards: a standalone card section over the word bank. The member marks each word known or not, and the server
// keeps the mark so the next deck leaves the known words out.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { flashDeck, flashMark, flashThemes, type FlashCard, type FlashMeta } from './api';

export function Flashcards() {
  const { t } = useSettings();
  useTitle(t('flashTitle'));
  const [deck, setDeck] = useState<FlashCard[] | null>(null);
  const [meta, setMeta] = useState<FlashMeta | null>(null);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);
  const [level, setLevel] = useState('');
  const [theme, setTheme] = useState('');
  const [err, setErr] = useState(false);

  const load = useCallback((lv: string, th: string) => {
    setDeck(null); setI(0); setFlipped(false); setErr(false);
    flashDeck(lv, th).then((r) => { setDeck(r.items); setKnown(r.known); }).catch(() => setErr(true));
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load('', ''); flashThemes().then(setMeta).catch(() => {}); }, [load]);

  if (err) return <div className="empty"><p>{t('loadFailed')}</p><button type="button" className="btn" onClick={() => load(level, theme)}>{t('retry')}</button></div>;
  if (!deck) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;

  const card = deck[i];
  const mark = (k: boolean) => {
    if (!card) return;
    setFlipped(false);
    flashMark(card.word, k).then((r) => setKnown(r.known)).catch(() => setErr(true));
    setI(i + 1);
  };

  return (
    <div className="stack">
      <div className="row between"><h1>{t('flashTitle')}</h1><Link className="btn ghost sm" to="/learn/train">{t('trainTitle')}</Link></div>
      <div className="row wrap">
        <span className="flashfilter">
        <select className="input" aria-label={t('flashLevel')} value={level} onChange={(e) => { setLevel(e.target.value); load(e.target.value, theme); }}>
          <option value="">{t('flashAllLevels')}</option>
          {(meta?.levels ?? []).map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        </span>
        <span className="flashfilter">
        <select className="input" aria-label={t('flashTheme')} value={theme} onChange={(e) => { setTheme(e.target.value); load(level, e.target.value); }}>
          <option value="">{t('flashAllThemes')}</option>
          {(meta?.themes ?? []).map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        </span>
      </div>
      {!deck.length ? <p className="card muted">{t('flashEmpty')}</p> : !card ? (
        <div className="card stack">
          <b>{t('flashDone')}</b>
          <p className="muted">{t('flashDoneBody')}</p>
          <button type="button" className="btn primary" onClick={() => load(level, theme)}>{t('flashAgain')}</button>
        </div>
      ) : (
        <div className="stack">
          <p className="muted tiny" dir="ltr">{i + 1} / {deck.length}</p>
          <div className="flashwrap">
            <button type="button" className={'flashcard' + (flipped ? ' flipped' : '')} aria-label={t('flashFlip')} onClick={() => setFlipped(!flipped)}>
              <span className="flashface front">
                <b dir="ltr" className="flashword">{card.word}</b>
                {card.ipa ? <span className="muted" dir="ltr">{card.ipa}</span> : null}
                {card.pos ? <span className="muted tiny" dir="ltr">{card.pos}</span> : null}
                <span className="muted tiny">{t('flashTap')}</span>
              </span>
              <span className="flashface back">
                <b dir="auto">{card.ar}</b>
                {card.def ? <span className="muted" dir="ltr">{card.def}</span> : null}
                {card.ex.length ? <span className="muted tiny" dir="ltr">{String((card.ex[0] as Record<string, unknown>)?.en ?? card.ex[0])}</span> : null}
              </span>
            </button>
          </div>
          <div className="row">
            <button type="button" className="btn primary" onClick={() => mark(true)}>{t('flashKnow')}</button>
            <button type="button" className="btn ghost" onClick={() => mark(false)}>{t('flashBack')}</button>
          </div>
          <p className="muted tiny">{t('flashKnownCount')} {known}</p>
        </div>
      )}
      <div className="panelend" />
    </div>
  );
}
