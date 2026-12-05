// The blocked-words list: the owner or an admin adds and removes words; the server applies the list to posts, comments and chat.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { wordsList, wordAdd, wordRemove, type BlockedWord } from './api';

export function Words() {
  const { t } = useSettings();
  const [list, setList] = useState<BlockedWord[] | null>(null);
  const [w, setW] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => { wordsList().then(setList).catch(() => setNote(t('modRefused'))); }, [t]);

  const add = () => {
    if (w.trim().length < 2) { setNote(t('wordsShort')); return; }
    wordAdd(w.trim()).then((r) => { setList(r); setW(''); setNote(''); }).catch(() => setNote(t('modRefused')));
  };
  const del = (id: number) => { wordRemove(id).then(setList).catch(() => setNote(t('modRefused'))); };

  return (
    <div className="card stack">
      <b>{t('wordsTitle')}</b>
      <p className="small-note">{t('wordsNote')}</p>
      <div className="row">
        <input className="input grow" value={w} maxLength={40} onChange={(e) => setW(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} placeholder={t('wordsPh')} aria-label={t('wordsPh')} />
        <button type="button" className="btn ghost" onClick={add}>{t('wordsAdd')}</button>
      </div>
      {note ? <p className="muted tiny" role="status">{note}</p> : null}
      {list && list.length === 0 ? <p className="muted tiny">{t('wordsEmpty')}</p> : null}
      <div className="row wrap">
        {(list ?? []).map((x) => (
          <span key={x.id} className="chip">
            <span dir="auto">{x.word}</span>
            <button type="button" className="btn ghost sm" aria-label={t('wordsRemove')} onClick={() => del(x.id)}>x</button>
          </span>
        ))}
      </div>
    </div>
  );
}
