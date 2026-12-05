// Student questions: a member asks, others answer, the asker marks the answer that helped, and everyone can vote.
// The server decides who may answer, vote or accept; the page only shows what it returns.
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { qAccept, qAnswer, qAsk, qGet, qList, qVote, type QDetail, type QRow } from './api';

export function Questions() {
  const { t, lang } = useSettings();
  const locale = lang === 'ar' ? 'ar-EG' : 'en-GB';
  useTitle(t('qTitle'));
  const { id } = useParams();
  const nav = useNavigate();
  const [rows, setRows] = useState<QRow[] | null>(null);
  const [open, setOpen] = useState<QDetail | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const loadList = useCallback(() => { qList().then((r) => setRows(r.items)).catch(() => setErr(t('loadFailed'))); }, [t]);
  useEffect(() => { loadList(); }, [loadList]);
  const loadOne = useCallback((qid: number) => { qGet(qid).then(setOpen).catch(() => setErr(t('loadFailed'))); }, [t]);
  useEffect(() => { const n = Number(id); if (id && Number.isFinite(n)) loadOne(n); }, [id, loadOne]);

  const ask = () => {
    if (title.trim().length < 3 || !body.trim() || busy) return;
    setBusy(true); setErr('');
    qAsk(title.trim(), body.trim()).then((r) => { setTitle(''); setBody(''); loadList(); nav('/learn/questions/' + r.id); })
      .catch(() => setErr(t('loadFailed'))).finally(() => setBusy(false));
  };
  const send = () => {
    if (!open || !reply.trim() || busy) return;
    setBusy(true); setErr('');
    qAnswer(open.id, reply.trim()).then(() => { setReply(''); loadOne(open.id); loadList(); })
      .catch(() => setErr(t('loadFailed'))).finally(() => setBusy(false));
  };
  const vote = (id: number, value: number) => { qVote(id, value).then(() => open && loadOne(open.id)).catch(() => setErr(t('loadFailed'))); };
  const accept = (id: number) => { qAccept(id).then(() => open && loadOne(open.id)).catch(() => setErr(t('loadFailed'))); };

  if (open) {
    return (
      <div className="stack">
        <div className="row between">
          <h1>{open.title}</h1>
          <button type="button" className="btn ghost sm" onClick={() => { setOpen(null); nav('/learn/questions'); loadList(); }}>{t('qBack')}</button>
        </div>
        <div className="card stack">
          <div className="row between"><span className="nameline"><b>{open.author.name}</b></span><span className="muted tiny" dir="ltr">{new Date(open.at).toLocaleDateString(locale)}</span></div>
          <p dir="auto">{open.body}</p>
        </div>
        {open.answers.length ? open.answers.map((a) => (
          <div key={a.id} className={'card stack' + (a.accepted ? ' accepted' : '')}>
            <div className="row between">
              <span className="nameline"><b>{a.author.name}</b>{a.accepted ? <span className="chip">{t('qAccepted')}</span> : null}</span>
              <span className="muted tiny" dir="ltr">{new Date(a.at).toLocaleDateString(locale)}</span>
            </div>
            <p dir="auto">{a.body}</p>
            <div className="row wrap">
              <button type="button" aria-pressed={a.voted === 1} className={'btn sm' + (a.voted === 1 ? ' primary' : ' ghost')} disabled={a.mine} onClick={() => vote(a.id, 1)}>{t('qUp')} <span dir="ltr">{a.score}</span></button>
              <button type="button" aria-pressed={a.voted === -1} className={'btn sm' + (a.voted === -1 ? ' primary' : ' ghost')} disabled={a.mine} onClick={() => vote(a.id, -1)}>{t('qDown')}</button>
              {open.mine && !a.accepted ? <button type="button" className="btn sm" onClick={() => accept(a.id)}>{t('qAcceptIt')}</button> : null}
            </div>
          </div>
        )) : <p className="card muted">{t('qNoAnswers')}</p>}
        {!open.mine && !open.closed ? (
          <div className="card stack">
            <b>{t('qYourAnswer')}</b>
            <textarea className="input" dir="auto" rows={4} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} aria-label={t('qYourAnswer')} />
            <button type="button" className="btn primary" disabled={!reply.trim() || busy} onClick={send}>{t('qSendAnswer')}</button>
          </div>
        ) : null}
        {err ? <div className="notice" role="status"><span>{err}</span></div> : null}
        <div className="panelend" />
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="row between"><h1>{t('qTitle')}</h1><Link className="btn ghost sm" to="/learn/train">{t('trainTitle')}</Link></div>
      <div className="card stack">
        <b>{t('qAsk')}</b>
        <input className="input" dir="auto" maxLength={140} value={title} placeholder={t('qTitlePh')} aria-label={t('qTitlePh')} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="input" dir="auto" rows={3} maxLength={2000} value={body} placeholder={t('qBodyPh')} aria-label={t('qBodyPh')} onChange={(e) => setBody(e.target.value)} />
        <button type="button" className="btn primary" disabled={title.trim().length < 3 || !body.trim() || busy} onClick={ask}>{t('qPost')}</button>
      </div>
      {err ? <div className="notice" role="status"><span>{err}</span></div> : null}
      {rows === null ? <div className="skeleton" /> : !rows.length ? <p className="card muted">{t('qEmpty')}</p> : rows.map((r) => (
        <button key={r.id} type="button" className="card row between qrow" onClick={() => nav('/learn/questions/' + r.id)}>
          <span className="nameline"><b>{r.title}</b>{r.accepted ? <span className="chip">{t('qSolved')}</span> : null}</span>
          <span className="muted tiny">{r.answers} {t('qAnswers')}</span>
        </button>
      ))}
      <div className="panelend" />
    </div>
  );
}
