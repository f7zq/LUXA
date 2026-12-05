// Community controls for the owner panel: clubs, the weekly discussion, the stories queue, member of the month,
// honorary titles, the expert mark and the question of the day. Members are named by @username; the server resolves it.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { communitySet, communityState, questionSet, type CommState } from './api';

export function CommunityAdmin() {
  const { t, lang } = useSettings();
  const { me } = useAuth();
  useTitle(t('cmAdminTitle'));
  const [st, setSt] = useState<CommState | null>(null);
  const [msg, setMsg] = useState('');
  const [slug, setSlug] = useState('');
  const [clubName, setClubName] = useState('');
  const [topic, setTopic] = useState('');
  const [mName, setMName] = useState('');
  const [mNote, setMNote] = useState('');
  const [tName, setTName] = useState('');
  const [tText, setTText] = useState('');
  const [eName, setEName] = useState('');
  const [eField, setEField] = useState('');
  const [qq, setQq] = useState('');
  const [qOpts, setQOpts] = useState(['', '', '']);
  const [qAns, setQAns] = useState(0);

  const load = useCallback(() => communityState().then((r) => { setSt(r); }).catch(() => setSt(null)), []);
  useEffect(() => { void load(); }, [load]);

  const roles = me?.roles ?? [];
  const staff = roles.some((r) => r === 'owner' || r === 'admin' || r === 'moderator');
  if (!staff) return <div className="stack"><h1>{t('cmAdminTitle')}</h1><p>{t('admOnly')}</p></div>;

  const run = async (f: () => Promise<unknown>) => {
    try { await f(); setMsg(t('cmAdmDone')); await load(); } catch (e) {
      setMsg(String((e as Error)?.message ?? '').includes('unknown member') ? t('cmAdmBadName') : t('errGeneric'));
    }
  };
  const when = (iso: string) => new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' });
  const opts = qOpts.map((o) => o.trim()).filter(Boolean);

  return (
    <div className="stack">
      <h1>{t('cmAdminTitle')}</h1>
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}

      <div className="card stack">
        <b>{t('cmClubs')}</b>
        <input className="input" value={slug} placeholder={t('cmAdmClubSlug')} aria-label={t('cmAdmClubSlug')} onChange={(e) => setSlug(e.target.value)} />
        <input className="input" value={clubName} placeholder={t('cmAdmClubName')} aria-label={t('cmAdmClubName')} onChange={(e) => setClubName(e.target.value)} />
        <button type="button" className="btn primary" disabled={!slug.trim() || !clubName.trim()} onClick={() => run(() => communitySet('club', slug.trim(), clubName.trim()))}>{t('cmAdmCreate')}</button>
        <ul className="plainlist">
          {(st?.clubs ?? []).map((c) => <li key={c.slug} className="row between"><span>{c.name_ar}</span><span className="muted tiny">{c.members + ' ' + t('cmMembers')}</span></li>)}
        </ul>
      </div>

      <div className="card stack">
        <b>{t('cmDiscussion')}</b>
        {st?.discussion ? <p className="muted tiny">{st.discussion.topic + ' · ' + when(st.discussion.starts_at)}</p> : null}
        <input className="input" value={topic} placeholder={t('cmAdmTopic')} aria-label={t('cmAdmTopic')} onChange={(e) => setTopic(e.target.value)} />
        <button type="button" className="btn primary" disabled={!topic.trim()} onClick={() => run(() => communitySet('discussion', topic.trim()))}>{t('cmAdmSchedule')}</button>
      </div>

      <div className="card stack">
        <b>{t('cmAdmPending')}</b>
        {st && !st.pending.length ? <p className="muted tiny">{t('cmAdmNone')}</p> : null}
        {(st?.pending ?? []).map((s) => (
          <div key={s.id} className="row between">
            <span><b>{s.title}</b><span className="muted tiny">{s.author.name}</span></span>
            <button type="button" className="btn sm" onClick={() => run(() => communitySet('story', String(s.id)))}>{t('cmAdmApprove')}</button>
          </div>
        ))}
      </div>

      <div className="card stack">
        <b>{t('cmMom')}</b>
        {st?.month ? <p className="muted tiny">{st.month.member.name + ' · ' + st.month.month.slice(0, 7)}{st.month.note ? ' · ' + st.month.note : ''}</p> : null}
        <input className="input" value={mName} placeholder={t('cmAdmMonthName')} aria-label={t('cmAdmMonthName')} onChange={(e) => setMName(e.target.value)} />
        <input className="input" value={mNote} placeholder={t('cmAdmNote')} aria-label={t('cmAdmNote')} onChange={(e) => setMNote(e.target.value)} />
        <button type="button" className="btn primary" disabled={!mName.trim()} onClick={() => run(() => communitySet('month', null, mNote.trim() || null, mName.trim()))}>{t('cmAdmMonthGo')}</button>
      </div>

      <div className="card stack">
        <b>{t('cmTitles')}</b>
        <input className="input" value={tName} placeholder={t('cmAdmTitleName')} aria-label={t('cmAdmTitleName')} onChange={(e) => setTName(e.target.value)} />
        <input className="input" value={tText} placeholder={t('cmAdmTitleText')} aria-label={t('cmAdmTitleText')} onChange={(e) => setTText(e.target.value)} />
        <button type="button" className="btn primary" disabled={!tName.trim() || !tText.trim()} onClick={() => run(() => communitySet('title', tText.trim(), null, tName.trim()))}>{t('cmAdmTitleGo')}</button>
        <ul className="plainlist">
          {(st?.titles ?? []).map((x, i) => <li key={i} className="row between"><span>{x.title}</span><span className="muted tiny">{x.member.name}</span></li>)}
        </ul>
      </div>

      <div className="card stack">
        <b>{t('cmExpertIn')}</b>
        <input className="input" value={eName} placeholder={t('cmAdmExpertName')} aria-label={t('cmAdmExpertName')} onChange={(e) => setEName(e.target.value)} />
        <input className="input" value={eField} placeholder={t('cmAdmExpertIn')} aria-label={t('cmAdmExpertIn')} onChange={(e) => setEField(e.target.value)} />
        <button type="button" className="btn primary" disabled={!eName.trim()} onClick={() => run(() => communitySet('expert', eField.trim() || null, null, eName.trim()))}>{t('cmAdmExpertGo')}</button>
        <ul className="plainlist">
          {(st?.experts ?? []).map((x, i) => <li key={i} className="row between"><span>{x.member.name}</span><span className="muted tiny">{x.expert_in}</span></li>)}
        </ul>
      </div>

      <div className="card stack">
        <b>{t('cmQuestion')}</b>
        {st?.question ? <p className="muted tiny">{st.question.question + ' · ' + st.question.options[st.question.answer]}</p> : null}
        <input className="input" value={qq} placeholder={t('cmAdmQ')} aria-label={t('cmAdmQ')} onChange={(e) => setQq(e.target.value)} />
        {qOpts.map((o, i) => (
          <input key={i} className="input" value={o} maxLength={60} placeholder={t('cmAdmOpt') + ' ' + (i + 1)} aria-label={t('cmAdmOpt') + ' ' + (i + 1)} onChange={(e) => setQOpts(qOpts.map((x, j) => (j === i ? e.target.value : x)))} />
        ))}
        <div className="row between">
          <span className="muted tiny">{t('cmAdmAnswer')}</span>
          <select className="input" value={qAns} aria-label={t('cmAdmAnswer')} onChange={(e) => setQAns(Number(e.target.value))}>
            {opts.map((o, i) => <option key={i} value={i}>{o}</option>)}
          </select>
        </div>
        <button type="button" className="btn primary" disabled={!qq.trim() || opts.length < 2 || qAns >= opts.length} onClick={() => run(() => questionSet(qq.trim(), opts, qAns))}>{t('cmAdmQGo')}</button>
      </div>
      <div className="panelend" />
    </div>
  );
}
