// The live squad: one word a day, one sentence from each member, one vote. The server picks the word, checks the sentence and counts the votes.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { squadToday, squadSubmit, squadVote, type SquadDay } from './api';

export function Squad() {
  const { t } = useSettings();
  const [d, setD] = useState<SquadDay | null>(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => squadToday().then(setD).catch(() => setErr('loadFailed'));
  useEffect(() => { load(); }, []);
  const run = (f: () => Promise<unknown>, bad: string) => {
    setBusy(true); setErr('');
    f().then(() => { setText(''); return load(); }).catch(() => setErr(bad)).finally(() => setBusy(false));
  };
  if (!d || !d.found) return null;
  const sent = typeof d.mine === 'string';
  return (
    <div className="card stack">
      <b>{t('squadTitle')}</b>
      <p><span dir="ltr"><b>{d.word}</b></span> <span dir="ltr" className="muted">{d.ipa}</span> <span className="muted">{d.ar}</span></p>
      <p className="muted">{t('squadBot')}: <span dir="ltr">{d.bot}</span></p>
      {!sent ? (
        <>
          <input className="input" dir="ltr" maxLength={140} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)}
            placeholder={t('squadPlaceholder')} aria-label={t('squadPlaceholder')} />
          <button type="button" className="btn primary" disabled={busy || text.trim().length < 5} onClick={() => run(() => squadSubmit(text), 'squadBad')}>{t('squadSend')}</button>
          <p className="muted">{t('squadHidden')}</p>
        </>
      ) : (
        <>
          <p className="muted">{t('squadWriters')}: {d.writers}</p>
          {d.items?.map((x) => (
            <div key={x.username} className="row between">
              <span><b>{x.name}</b><br /><span dir="ltr">{x.body}</span></span>
              {x.mine ? <span className="chip">{x.votes}</span> : (
                <button type="button" className="btn" aria-pressed={x.voted} disabled={busy} onClick={() => run(() => squadVote(x.username), 'loadFailed')}>{x.voted ? t('squadVoted') : t('squadVote')} · {x.votes}</button>
              )}
            </div>
          ))}
        </>
      )}
      {err ? <p className="muted" role="alert">{t(err)}</p> : null}
    </div>
  );
}
