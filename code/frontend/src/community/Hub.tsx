// Community hub: the question of the day, the weekly discussion hour, interest clubs, the suggestion box, success
// stories and member of the month. Every number comes from the server; the page only hides what the server would refuse.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { publicProfile } from '../profile/api';
import * as api from './api';

const when = (iso: string, lang: string) =>
  new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' });

export function Hub() {
  const { t, lang } = useSettings();
  const { me } = useAuth();
  useTitle(t('hubTitle'));
  const [q, setQ] = useState<api.Question | null | undefined>(undefined);
  const [d, setD] = useState<api.Discussion | null | undefined>(undefined);
  const [clubs, setClubs] = useState<api.Club[] | null>(null);
  const [sug, setSug] = useState<api.Suggestion[] | null>(null);
  const [stories, setStories] = useState<api.Story[] | null>(null);
  const [mom, setMom] = useState<api.Month | null>(null);
  const [fresh, setFresh] = useState(false);
  const [msg, setMsg] = useState('');
  const [sugText, setSugText] = useState('');
  const [sOpen, setSOpen] = useState(false);
  const [sTitle, setSTitle] = useState('');
  const [sBody, setSBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState<'question' | 'discussion' | 'clubs' | 'ideas' | 'stories'>('question');

  const loadQ = useCallback(() => api.question().then(setQ).catch(() => setQ(null)), []);
  const loadD = useCallback(() => api.discussion().then(setD).catch(() => setD(null)), []);
  const loadClubs = useCallback(() => api.clubs().then(setClubs).catch(() => setClubs([])), []);
  const loadSug = useCallback(() => api.suggestions().then(setSug).catch(() => setSug([])), []);
  const loadStories = useCallback(() => api.stories().then(setStories).catch(() => setStories([])), []);
  const loadMom = useCallback(() => api.memberOfMonth().then(setMom).catch(() => setMom(null)), []);

  useEffect(() => {
    void loadQ(); void loadD(); void loadClubs(); void loadSug(); void loadStories(); void loadMom();
  }, [loadQ, loadD, loadClubs, loadSug, loadStories, loadMom]);

  useEffect(() => {
    if (!me?.username) return undefined;
    let on = true;
    publicProfile(me.username).then((r) => { if (on && r.found && (r.counters?.lessons ?? 0) === 0) setFresh(true); }).catch(() => undefined);
    return () => { on = false; };
  }, [me?.username]);

  const pick = async (i: number) => {
    try { setQ(await api.answer(i)); } catch { setMsg(t('errGeneric')); }
  };
  const toggleClub = async (c: api.Club) => {
    try {
      const n = c.joined ? await api.clubLeave(c.slug) : await api.clubJoin(c.slug);
      setClubs((a) => (a ?? []).map((x) => (x.slug === c.slug ? { ...x, joined: !c.joined, members: n } : x)));
    } catch (e) {
      const m = String((e as Error)?.message ?? '');
      setMsg(m.includes('full') ? t('cmClubFull') : t('errGeneric'));
    }
  };
  const sendSug = async () => {
    const body = sugText.trim();
    if (body.length < 3) { setMsg(t('cmSugShort')); return; }
    setBusy(true);
    try {
      await api.suggest(body);
      setSugText(''); setMsg(t('cmSuggested')); await loadSug();
    } catch (e) {
      setMsg(String((e as Error)?.message ?? '').includes('limit') ? t('cmSugLimit') : t('errGeneric'));
    } finally { setBusy(false); }
  };
  const voteOn = async (s: api.Suggestion) => {
    try {
      const n = s.voted ? await api.unvote(s.id) : await api.vote(s.id);
      setSug((a) => (a ?? []).map((x) => (x.id === s.id ? { ...x, voted: !s.voted, votes: n } : x)));
    } catch { setMsg(t('errGeneric')); }
  };
  const sendStory = async () => {
    if (sTitle.trim().length < 3 || sBody.trim().length < 20) { setMsg(t('cmStoryShort')); return; }
    setBusy(true);
    try {
      await api.addStory(sTitle.trim(), sBody.trim());
      setSTitle(''); setSBody(''); setSOpen(false); setMsg(t('cmStorySent')); await loadStories();
    } catch (e) {
      setMsg(String((e as Error)?.message ?? '').includes('week') ? t('cmStoryWeek') : t('errGeneric'));
    } finally { setBusy(false); }
  };

  const total = Object.values(q?.counts ?? {}).reduce((a, b) => a + b, 0);
  const statusKey = (s: string) => (s === 'seen' ? 'cmStatusSeen' : s === 'done' ? 'cmStatusDone' : s === 'no' ? 'cmStatusNo' : 'cmStatusNew');

  return (
    <div className="stack">
      <h1>{t('hubTitle')}</h1>
      <p className="muted">{t('hubIntro')}</p>
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}
      <nav className="section-tabs" aria-label={t('hubTitle')}>
        {(['question', 'discussion', 'clubs', 'ideas', 'stories'] as const).map((key) => <button key={key} type="button" className={'section-tab' + (section === key ? ' active' : '')} aria-pressed={section === key} onClick={() => setSection(key)}>{t('hubTab' + key[0].toUpperCase() + key.slice(1))}</button>)}
      </nav>

      {fresh ? (
        <div className="card stack">
          <b>{t('hubWelcomeT')}</b>
          <p className="muted tiny">{t('hubWelcomeB')}</p>
          <ol className="steps">
            <li><Link to="/learn">{t('hubStep1')}</Link></li>
            <li><Link to="/learn/train">{t('hubStep2')}</Link></li>
            <li><Link to="/community">{t('hubStep3')}</Link></li>
          </ol>
          <Link className="btn primary" to="/learn">{t('hubGo')}</Link>
        </div>
      ) : null}

      {section === 'question' ? <div className="card stack">
        <b>{t('cmQuestion')}</b>
        {q === undefined ? <div className="skeleton" /> : null}
        {q === null ? <p className="muted tiny">{t('cmQuestionNone')}</p> : null}
        {q ? (
          <>
            <p className="qtext">{q.question}</p>
            {q.my_choice === null ? (
              <div className="stack">
                {q.options.map((o, i) => (
                  <button key={i} type="button" className="btn ghost" onClick={() => pick(i)}>{o}</button>
                ))}
              </div>
            ) : (
              <div className="stack">
                <span className="muted tiny">{t('cmAnswered')}</span>
                {q.options.map((o, i) => (
                  <div key={i} className="qrow">
                    <div className="row between">
                      <span className="row"><b>{o}</b>{i === q.answer ? <span className="chip solid">{t('cmRight')}</span> : null}{i === q.my_choice ? <span className="chip">{t('cmYourChoice')}</span> : null}</span>
                      <span className="muted tiny" dir="ltr">{api.share(q.counts, i) + '%'}</span>
                    </div>
                    <span className="meter" aria-hidden="true">{Array.from({ length: 10 }).map((_, k) => <i key={k} className={k < Math.round(api.share(q.counts, i) / 10) ? 'on s3' : ''} />)}</span>
                  </div>
                ))}
                <span className="muted tiny">{total + ' ' + t('cmVotesN')}{q.my_choice !== q.answer ? ' · ' + t('cmWrong') + ': ' + q.options[q.answer ?? 0] : ''}</span>
              </div>
            )}
          </>
        ) : null}
      </div> : null}

      {section === 'discussion' ? <div className="card stack">
        <b>{t('cmDiscussion')}</b>
        {d === undefined ? <div className="skeleton" /> : null}
        {d === null ? <p className="muted tiny">{t('cmDiscussionNone')}</p> : null}
        {d ? (
          <>
            <div className="row between"><span>{d.topic}</span>{d.live ? <span className="chip solid">{t('cmLive')}</span> : null}</div>
            <span className="muted tiny">{when(d.starts_at, lang)}{d.post_id ? ' · ' + d.comments + ' ' + t('cmComments') : ''}</span>
            {d.post_id ? <Link className="btn ghost sm" to="/community">{t('cmOpenThread')}</Link> : null}
          </>
        ) : null}
      </div> : null}

      {section === 'clubs' ? <div className="card stack">
        <b>{t('cmClubs')}</b>
        {clubs === null ? <div className="skeleton" /> : null}
        {clubs && !clubs.length ? <p className="muted tiny">{t('cmClubsNone')}</p> : null}
        <ul className="clublist">
          {(clubs ?? []).map((c) => (
            <li key={c.slug} className="clubrow">
              <span className="grow">
                <b>{lang === 'ar' ? c.name_ar : c.name_en}</b>
                <span className="muted tiny">{c.members + ' ' + t('cmMembers')}{c.about ? ' · ' + c.about : ''}</span>
              </span>
              <button type="button" className={'btn sm' + (c.joined ? ' ghost' : ' primary')} aria-pressed={c.joined} onClick={() => toggleClub(c)}>{c.joined ? t('cmLeave') : t('cmJoin')}</button>
            </li>
          ))}
        </ul>
      </div> : null}

      {section === 'ideas' ? <div className="card stack">
        <b>{t('cmSuggest')}</b>
        <div className="row">
          <input className="input" value={sugText} maxLength={api.MAX_SUGGESTION} placeholder={t('cmSuggestPh')} aria-label={t('cmSuggestPh')} onChange={(e) => setSugText(e.target.value)} />
          <button type="button" className="btn primary" disabled={busy} onClick={sendSug}>{t('cmSend')}</button>
        </div>
        {sug === null ? <div className="skeleton" /> : null}
        <ul className="suglist">
          {(sug ?? []).map((s) => (
            <li key={s.id} className="sugrow">
              <button type="button" className={'votebtn' + (s.voted ? ' on' : '')} aria-pressed={s.voted} aria-label={t('cmVotesN')} onClick={() => voteOn(s)}>
                <span dir="ltr">{s.votes}</span>
              </button>
              <span className="grow">
                <span>{s.body}</span>
                <span className="muted tiny">{s.author.name}{s.mine ? ' · ' + t('cmMine') : ''} · {t(statusKey(s.status))}</span>
              </span>
            </li>
          ))}
        </ul>
      </div> : null}

      {section === 'stories' ? <div className="stack">
      <div className="card stack">
        <div className="row between">
          <b>{t('cmStories')}</b>
          {sOpen ? <button type="button" className="btn ghost sm" onClick={() => setSOpen(false)}>{t('feedCancel')}</button> : <button type="button" className="btn ghost sm" onClick={() => setSOpen(true)}>{t('cmStoryAdd')}</button>}
        </div>
        {sOpen ? (
          <div className="stack">
            <input className="input" value={sTitle} maxLength={api.MAX_STORY_TITLE} placeholder={t('cmStoryTitle')} aria-label={t('cmStoryTitle')} onChange={(e) => setSTitle(e.target.value)} />
            <textarea className="input" rows={4} value={sBody} maxLength={api.MAX_STORY_BODY} placeholder={t('cmStoryBody')} aria-label={t('cmStoryBody')} onChange={(e) => setSBody(e.target.value)} />
            <button type="button" className="btn primary" disabled={busy} onClick={sendStory}>{t('cmStoryGo')}</button>
          </div>
        ) : null}
        {stories === null ? <div className="skeleton" /> : null}
        {stories && !stories.length ? <p className="muted tiny">{t('cmStoriesNone')}</p> : null}
        {(stories ?? []).map((s) => (
          <article key={s.id} className="story">
            <div className="row between"><b>{s.title}</b>{s.approved ? null : <span className="chip">{t('cmPending')}</span>}</div>
            <p className="muted tiny">{s.author.name} · {when(s.at, lang)}</p>
            <p>{s.body}</p>
          </article>
        ))}
      </div>

      <div className="card stack">
        <b>{t('cmMom')}</b>
        {mom ? (
          <div className="row between">
            <span className="row">
              <span className="me-avatar frame-gold">{mom.member.avatar ? <span className={'av ' + mom.member.avatar} /> : <span className="avin">{mom.member.name.slice(0, 1)}</span>}</span>
              <span className="stack tight"><b>{mom.member.name}</b>{mom.note ? <span className="muted tiny">{mom.note}</span> : null}</span>
            </span>
            <span className="muted tiny" dir="ltr">{mom.month.slice(0, 7)}</span>
          </div>
        ) : <p className="muted tiny">{t('cmMomNone')}</p>}
      </div>
      </div> : null}
      <div className="panelend" />
    </div>
  );
}
