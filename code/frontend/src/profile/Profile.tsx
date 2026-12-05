// Public member profile. Data and entitlements come from the server; this page only presents them.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { profileConnections, profileMedals, profileStyle, profileUpdate, publicProfile, type ProfileConnection } from './api';
import { followSet, setStatusLine } from '../feed/api';
import { extras as profileExtras, type Extras } from '../community/api';
import * as api2 from './api';
import { GoalRing } from './Ring';
import { BadgeIcon } from '../points/Badge';
import { profileBadges } from '../points/api';
import { accuracy, place, profileCoverClass, roleKey, usernameOk, type Profile as P } from './format';

export function Profile() {
  const { t, lang } = useSettings();
  const { username = '' } = useParams();
  const { me } = useAuth();
  const [p, setP] = useState<P | null>(null);
  const [note, setNote] = useState('');
  const [style, setStyle] = useState<{ frame: string; name_color: string; cover?: string } | null>(null);
  const [medals, setMedals] = useState<{ gold: number; silver: number; bronze: number; items: { week: string; place: number }[] } | null>(null);
  const [badges, setBadges] = useState<string[]>([]);
  const [x, setX] = useState<Extras | null>(null);
  const [social, setSocial] = useState<api2.ProfileSocialStats | null>(null);
  const [posts, setPosts] = useState<api2.ProfilePost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [editingStatus, setEditingStatus] = useState(false);
  const [statusDraft, setStatusDraft] = useState('');
  const [cmp, setCmp] = useState<api2.Compare | null>(null);
  const [duels, setDuels] = useState<api2.Duel[]>([]);
  const [goal, setGoal] = useState('5');
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState({ displayName: '', bio: '', hideLocation: false });
  const [connectionKind, setConnectionKind] = useState<'followers' | 'following' | null>(null);
  const [connections, setConnections] = useState<ProfileConnection[]>([]);
  const [connectionsLoading, setConnectionsLoading] = useState(false);
  const [connectionsMore, setConnectionsMore] = useState(false);
  const [connectionsCursor, setConnectionsCursor] = useState<string | null>(null);
  const badName = !usernameOk(username);
  const mine = !!me && !!p?.username && me.username?.toLowerCase() === p.username.toLowerCase();
  const badge = roleKey(p?.role);
  const where = p ? place(p) : '';

  useTitle(p?.display_name ? `${p.display_name} · ${t('profileTitle')}` : t('profileTitle'));

  useEffect(() => {
    let alive = true;
    setP(null);
    setNote('');
    setStyle(null); setMedals(null); setBadges([]); setX(null); setSocial(null); setPosts([]);
    setPostsLoading(!badName);
    setConnectionKind(null); setConnections([]); setConnectionsLoading(false); setConnectionsMore(false); setConnectionsCursor(null); setEditingProfile(false); setCmp(null); setDuels([]);
    if (badName) {
      setPostsLoading(false);
      return () => { alive = false; };
    }

    // Load the public profile first. Do not request achievements, activity or style for a missing,
    // closed or banned account: the public profile endpoint is the visibility gate for this page.
    publicProfile(username)
      .then(async (r) => {
        if (!alive) return;
        setP(r);
        if (!r.found) {
          setPostsLoading(false);
          return;
        }
        setProfileDraft({ displayName: r.display_name ?? '', bio: r.bio ?? '', hideLocation: !!r.location_hidden });
        const jobs = await Promise.allSettled([
          profileStyle(username),
          profileMedals(username),
          profileBadges(username),
          profileExtras(username),
          api2.profilePosts(username),
          api2.profileSocialStats(username),
        ] as const);
        if (!alive) return;
        const [styleResult, medalsResult, badgesResult, extrasResult, postsResult, socialResult] = jobs;
        if (styleResult.status === 'fulfilled') setStyle(styleResult.value);
        if (medalsResult.status === 'fulfilled') setMedals(medalsResult.value);
        if (badgesResult.status === 'fulfilled') setBadges(badgesResult.value.items ?? []);
        if (extrasResult.status === 'fulfilled') setX(extrasResult.value);
        if (postsResult.status === 'fulfilled') setPosts(postsResult.value.items ?? []);
        if (socialResult.status === 'fulfilled' && socialResult.value.found) setSocial(socialResult.value);
        setPostsLoading(false);
      })
      .catch(() => {
        if (alive) {
          setP({ found: false });
          setPostsLoading(false);
          setNote(t('errGeneric'));
        }
      });
    return () => { alive = false; };
  }, [username, badName, t]);

  useEffect(() => {
    if (!me || !p?.found || p.username?.toLowerCase() !== username.toLowerCase() || badName || me.username?.toLowerCase() === username.toLowerCase()) return undefined;
    let alive = true;
    api2.friendCompare(username).then((r) => { if (alive) setCmp(r); }).catch(() => undefined);
    api2.duelsMine().then((r) => {
      if (alive) setDuels(r.items.filter((d) => d.them.username.toLowerCase() === username.toLowerCase()));
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [username, me, badName, p?.found, p?.username]);

  const toggleFollow = async () => {
    if (!social || !me || mine) return;
    const next = !social.i_follow;
    try {
      await followSet(username, next);
      setSocial({ ...social, i_follow: next, followers: Math.max(0, social.followers + (next ? 1 : -1)) });
    } catch { setNote(t('errGeneric')); }
  };
  const sendDuel = () => {
    api2.duelSend(username, Math.min(50, Math.max(1, Number(goal) || 5)))
      .then(() => { setNote(t('duelSent')); return api2.duelsMine(); })
      .then((r) => setDuels(r.items.filter((d) => d.them.username.toLowerCase() === username.toLowerCase())))
      .catch(() => setNote(t('duelNeed')));
  };
  const answerDuel = (id: number, ok: boolean) => {
    api2.duelAnswer(id, ok).then(() => api2.duelsMine())
      .then((r) => setDuels(r.items.filter((d) => d.them.username.toLowerCase() === username.toLowerCase())))
      .catch(() => setNote(t('errGeneric')));
  };
  const saveProfile = async () => {
    setSavingProfile(true);
    try {
      const saved = await profileUpdate(profileDraft.displayName, profileDraft.bio, profileDraft.hideLocation);
      setP((current) => current ? { ...current, display_name: saved.display_name, bio: saved.bio, location_hidden: saved.location_hidden } : current);
      setEditingProfile(false);
      setNote('');
    } catch { setNote(t('errGeneric')); }
    finally { setSavingProfile(false); }
  };

  const openConnections = async (kind: 'followers' | 'following') => {
    setConnectionKind(kind); setConnections([]); setConnectionsCursor(null); setConnectionsMore(false); setConnectionsLoading(true);
    try {
      const result = await profileConnections(username, kind);
      setConnections(result.items ?? []); setConnectionsMore(!!result.has_more); setConnectionsCursor(result.next_cursor ?? null);
    } catch { setNote(t('errGeneric')); }
    finally { setConnectionsLoading(false); }
  };

  const toggleConnection = async (member: ProfileConnection) => {
    if (!me || member.username.toLowerCase() === me.username?.toLowerCase()) return;
    const next = !member.i_follow;
    try {
      await followSet(member.username, next);
      setConnections((current) => current.map((item) => item.username === member.username ? { ...item, i_follow: next } : item));
    } catch { setNote(t('errGeneric')); }
  };

  const loadMoreConnections = async () => {
    if (!connectionKind || !connectionsCursor || connectionsLoading) return;
    setConnectionsLoading(true);
    try {
      const result = await profileConnections(username, connectionKind, connectionsCursor);
      setConnections((current) => [...current, ...(result.items ?? [])]);
      setConnectionsMore(!!result.has_more); setConnectionsCursor(result.next_cursor ?? null);
    } catch { setNote(t('errGeneric')); }
    finally { setConnectionsLoading(false); }
  };

  const saveStatus = () => {
    setStatusLine(statusDraft.trim()).then(() => {
      setX((current) => current ? { ...current, status_line: statusDraft.trim() || null } : current);
      setEditingStatus(false);
    }).catch(() => setNote(t('errGeneric')));
  };

  return (
    <div className="stack profile-page">
      {p?.found ? <section className={'profile-hero' + (p.premium ? ' profile-premium' : '')}>
        <div className={'profile-cover-art ' + profileCoverClass(style?.cover)} aria-hidden="true" />
        <div className="profile-mainline">
          <span className={'me-avatar profile-avatar frame-' + (p.premium ? 'gold' : (style?.frame ?? 'none'))}>
            <span className={'av ' + (p.avatar_key ?? 'a1')} />
          </span>
          <div className="profile-identity">
            <div className="profile-name-row">
              <h1 className={'nm-' + (p.premium ? 'gold' : (style?.name_color ?? 'default'))}>{p.display_name || t('profileTitle')}</h1>
              {p.premium ? <span className="profile-plus">✦ LUXA PLUS</span> : <span className="profile-tier-free">{t('profileTierFree')}</span>}
              {badge ? <span className="chip">{t(badge)}</span> : null}
              {p.official ? <span className="profile-official-mark">✓ {t('profileOfficial')}</span> : null}
            </div>
            <span className="profile-handle" dir="ltr">@{p.username}</span>
            {p.bio || x?.status_line ? <p>{p.bio || x?.status_line}</p> : <p className="muted">{p.official ? t('profileOfficial') : t('profileNoBio')}</p>}
          </div>
          <div className="profile-primary-actions">
            {mine ? <><button type="button" className="btn primary sm" onClick={() => setEditingProfile((v) => !v)}>{t('profileEditDetails')}</button><Link className="btn ghost sm" to="/account">{t('profileEditAccount')}</Link></>
              : me ? <><button type="button" className={'btn sm' + (social?.i_follow ? ' ghost' : ' primary')} aria-pressed={!!social?.i_follow} onClick={() => void toggleFollow()}>
                {social?.i_follow ? t('feedUnfollow') : t('feedFollow')}
              </button><Link className="btn ghost sm" to={'/chat?to=' + encodeURIComponent(p.username ?? '')}>{t('profileMessage')}</Link></>
              : <Link className="btn primary sm" to="/login">{t('profileSignIn')}</Link>}
          </div>
        </div>
        <div className="profile-stat-row">
          <a href="#profile-posts"><b>{social?.posts ?? 0}</b><span>{t('profilePosts')}</span></a>
          <button type="button" className="profile-stat-button" aria-label={t('profileShowFollowers')} onClick={() => void openConnections('followers')}><b>{social?.followers ?? 0}</b><span>{t('feedFollowers')}</span></button>
          <button type="button" className="profile-stat-button" aria-label={t('profileShowFollowing')} onClick={() => void openConnections('following')}><b>{social?.following ?? 0}</b><span>{t('feedFollowing2')}</span></button>
          <a href="#profile-learning"><b>{p.counters?.lessons ?? 0}</b><span>{t('profileLessons')}</span></a>
        </div>
        <nav className="profile-tabs" aria-label={t('profileTitle')}>
          <a href="#profile-posts">{t('profilePosts')}</a>
          <a href="#profile-about">{t('profileAbout')}</a>
          <a href="#profile-learning">{t('profileLearning')}</a>
          <a href="#profile-achievements">{t('profileBadgesTitle')}</a>
          {!mine ? <a href="#profile-duels">{t('duelTitle')}</a> : null}
        </nav>
      </section> : null}

      {connectionKind && p?.found ? <section className="card stack profile-connections-panel" aria-label={t('profileConnectionsTitle')}>
        <div className="row between"><h2>{t(connectionKind === 'followers' ? 'feedFollowers' : 'feedFollowing2')}</h2><button type="button" className="btn ghost sm" onClick={() => setConnectionKind(null)}>{t('profileCancelEdit')}</button></div>
        {connectionsLoading && !connections.length ? <p className="muted tiny">{t('loading')}</p> : null}
        {!connectionsLoading && !connections.length ? <p className="muted tiny">{t('profileNoConnections')}</p> : null}
        <div className="profile-connection-list">{connections.map((member) => <div className="profile-connection" key={member.username}>
          <Link className="row profile-connection-person" to={'/u/' + member.username}><span className="me-avatar"><span className={'av ' + (member.avatar ?? 'a1')} /></span><span><b>{member.name}</b><small dir="ltr">@{member.username}</small></span>{member.premium ? <span className="profile-post-plus">✦ PLUS</span> : null}</Link>
          {!mine && me && member.username.toLowerCase() !== me.username?.toLowerCase() ? <button type="button" className={'btn sm ' + (member.i_follow ? 'ghost' : 'primary')} aria-pressed={member.i_follow} onClick={() => void toggleConnection(member)}>{member.i_follow ? t('feedUnfollow') : t('feedFollow')}</button> : null}
        </div>)}</div>
        {connectionsMore ? <button type="button" className="btn ghost sm" disabled={connectionsLoading} onClick={() => void loadMoreConnections()}>{connectionsLoading ? t('loading') : t('profileLoadMore')}</button> : null}
      </section> : null}

      {x?.status_line && mine ? <p className="statusline">{x.status_line}</p> : null}
      {mine ? (editingStatus ? (
        <div className="row profile-status-editor">
          <input className="input" value={statusDraft} maxLength={100} placeholder={t('cmStatusPh')} aria-label={t('cmStatusPh')} onChange={(e) => setStatusDraft(e.target.value)} />
          <button type="button" className="btn primary sm" onClick={saveStatus}>{t('cmSave')}</button>
          <button type="button" className="btn ghost sm" onClick={() => setEditingStatus(false)}>{t('feedCancel')}</button>
        </div>
      ) : (
        <button type="button" className="btn ghost sm profile-status-trigger" onClick={() => { setStatusDraft(x?.status_line ?? ''); setEditingStatus(true); }}>{t('cmStatus')}</button>
      )) : null}
      {x?.member_of_month ? <div className="row"><span className="chip solid">{t('cmMom') + ' · ' + x.member_of_month}</span></div> : null}
      {badName ? <div className="notice" role="status"><span>{t('profileBadName')}</span></div> : null}
      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}
      {!badName && !p ? <p className="card muted">{t('loading')}</p> : null}
      {p && !p.found ? <div className="card stack"><b>{t('profileNotFound')}</b><p className="muted tiny">{t('profileNotFoundBody')}</p></div> : null}

      {p?.found ? <>
        <section className="card stack profile-section" id="profile-posts">
          <div className="row between profile-section-heading"><div><h2>{t('profilePosts')}</h2><p className="muted tiny">{t('profilePostsIntro')}</p></div>{mine ? <Link className="btn primary sm" to="/community">{t('profileWritePost')}</Link> : null}</div>
          {postsLoading ? <p className="muted tiny">{t('loading')}</p> : posts.length ? <div className="profile-post-list">
            {posts.map((post) => <article className="profile-post" key={post.id}>
              <div className="row between profile-post-meta">
                <span className="row"><span className="me-avatar profile-post-avatar"><span className={'av ' + (post.author.avatar ?? 'a1')} /></span><b>{post.author.name}</b>{post.author.premium ? <span className="profile-post-plus">✦ PLUS</span> : null}</span>
                <time className="muted tiny" dateTime={post.at}>{new Date(post.at).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</time>
              </div>
              <p className="profile-post-body" dir="auto">{post.body}</p>
              {post.poll ? <div className="profile-poll-note">{t('profilePoll')} · {post.poll.options.length} {t('profilePollOptions')}</div> : null}
              <div className="row between profile-post-footer"><span className="muted tiny">{Object.values(post.reactions ?? {}).reduce((sum, count) => sum + count, 0)} {t('profileReactions')} · {post.comments} {t('profileComments')}</span><Link className="text-link" to="/community">{t('profileOpenCommunity')}</Link></div>
            </article>)}
          </div> : <div className="profile-empty"><span className="profile-empty-icon">✦</span><b>{t('profileNoPosts')}</b><p className="muted tiny">{t('profileNoPostsBody')}</p>{mine ? <Link className="btn primary sm" to="/community">{t('profileWritePost')}</Link> : null}</div>}
          {social?.posts && social.posts > posts.length ? <p className="muted tiny">{t('profileRecentPostsOnly').replace('{n}', String(posts.length))}</p> : null}
        </section>

        <section className="card stack profile-section" id="profile-about">
          <div className="row between"><h2>{t('profileAbout')}</h2>{mine && !editingProfile ? <button type="button" className="btn ghost sm" onClick={() => setEditingProfile(true)}>{t('profileEditDetails')}</button> : null}</div>
          {editingProfile && mine ? <div className="stack profile-edit-form">
            <label className="stack tight"><span>{t('profileDisplayName')}</span><input className="input" maxLength={40} minLength={2} value={profileDraft.displayName} onChange={(e) => setProfileDraft((v) => ({ ...v, displayName: e.target.value }))} /></label>
            <label className="stack tight"><span>{t('profileBioLabel')}</span><textarea className="input" rows={4} maxLength={300} value={profileDraft.bio} placeholder={t('profileBioPh')} onChange={(e) => setProfileDraft((v) => ({ ...v, bio: e.target.value }))} /></label>
            <div className="row between profile-privacy-choice"><label className="row"><input type="checkbox" checked={profileDraft.hideLocation} onChange={(e) => setProfileDraft((v) => ({ ...v, hideLocation: e.target.checked }))} />{t('profileHideLocation')}</label><span className="muted tiny">{profileDraft.bio.length}/300</span></div>
            <p className="muted tiny">{t('profileBioLimit')}</p>
            <div className="row"><button type="button" className="btn primary" disabled={savingProfile} onClick={() => void saveProfile()}>{savingProfile ? t('loading') : t('profileSaveDetails')}</button><button type="button" className="btn ghost" disabled={savingProfile} onClick={() => { setEditingProfile(false); setProfileDraft({ displayName: p.display_name ?? '', bio: p.bio ?? '', hideLocation: !!p.location_hidden }); }}>{t('profileCancelEdit')}</button></div>
          </div> : <>{p.bio ? <p className="profile-about-text">{p.bio}</p> : <p className="muted tiny">{t('profileNoBio')}</p>}</>}
          {x?.expert_in ? <div className="row"><span className="chip solid">{t('cmExpertIn') + ' ' + x.expert_in}</span></div> : null}
          {x?.titles?.length ? <div className="row wrap">{x.titles.map((title) => <span key={title} className="chip">{title}</span>)}</div> : null}
          <div className="profile-about-grid">
            <div><span className="muted tiny">{t('profilePlace')}</span><b>{p.location_hidden || !where ? t('profileHiddenPlace') : where}</b></div>
            <div><span className="muted tiny">{t('profileLevel')}</span><b>{p.level}</b></div>
            <div><span className="muted tiny">{t('profileMembership')}</span><b>{p.premium ? t('profileTierPremium') : t('profileTierFree')}</b></div>
            <div><span className="muted tiny">{t('profileJoined')}</span><b>{p.joined_at ? new Date(p.joined_at).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'short', year: 'numeric' }) : t('profileMember')}</b></div>
          </div>
        </section>

        <section className="card stack profile-section" id="profile-learning">
          <div className="row between"><h2>{t('profileLearning')}</h2><span className="chip">{p.level}</span></div>
          <div className="profile-learning-grid">
            <div><b>{p.counters?.lessons ?? 0}</b><span>{t('profileLessons')}</span></div>
            <div><b>{p.counters?.words ?? 0}</b><span>{t('profileWords')}</span></div>
            <div><b>{p.counters?.streak ?? 0}</b><span>{t('profileStreak')}</span></div>
            <div><b>{accuracy(p.counters) + '%'}</b><span>{t('profileAccuracy')}</span></div>
            <div><b>{p.counters?.certificates ?? 0}</b><span>{t('profileCertificates')}</span></div>
          </div>
          {x?.daily_goal ? <div className="row between profile-daily-goal"><span className="stack tight"><b>{t('cmGoal')}</b><span className="muted tiny">{x.daily_goal.done >= x.daily_goal.target ? t('cmGoalDone') : (x.daily_goal.target - x.daily_goal.done) + ' ' + t('cmLesson') + ' ' + t('cmGoalLeft')}</span></span><GoalRing done={x.daily_goal.done} target={x.daily_goal.target} label={t('cmGoal')} /></div> : null}
        </section>

        {badges.length || (medals && medals.gold + medals.silver + medals.bronze > 0) || x?.trophies?.length ? <section className="card stack profile-section" id="profile-achievements">
          <h2>{t('profileBadgesTitle')}</h2>
          {badges.length ? <ul className="badgegrid">{badges.map((item) => <li key={item} className="badgeitem"><BadgeIcon code={item} /><span className="badgename">{t('bd_' + item)}</span></li>)}</ul> : <p className="muted tiny">{t('profileNoBadges')}</p>}
          {medals && medals.gold + medals.silver + medals.bronze > 0 ? <div className="row wrap"><span className="chip">{t('mdGold') + ': ' + medals.gold}</span><span className="chip">{t('mdSilver') + ': ' + medals.silver}</span><span className="chip">{t('mdBronze') + ': ' + medals.bronze}</span></div> : null}
          {x?.trophies?.length ? <ul className="cab">{x.trophies.map((tr, i) => <li key={i} className="cabitem"><span className={'cabmedal p' + tr.place}>{t(tr.place === 1 ? 'mdGold' : tr.place === 2 ? 'mdSilver' : 'mdBronze')}</span><span className="muted tiny">{new Date(tr.at).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'short', year: 'numeric' })}</span></li>)}</ul> : null}
        </section> : null}

        {!mine && cmp?.mutual && cmp.me && cmp.them ? <section className="card stack profile-section">
          <h2>{t('cmpTitle')}</h2>
          <div className="cmp"><div className="cmprow cmph"><span /><span className="tiny muted">{t('cmpYou')}</span><span className="tiny muted">{t('cmpThem')}</span></div>
            {([['cmpLevel', 'level'], ['cmpStreak', 'streak'], ['cmpLessons', 'lessons'], ['cmpWords', 'words'], ['cmpBadges', 'badges'], ['cmpCerts', 'certs']] as const).map(([key, field]) => <div className="cmprow" key={key}><span className="muted tiny">{t(key)}</span><b dir="ltr">{String(cmp.me![field])}</b><b dir="ltr">{String(cmp.them![field])}</b></div>)}
          </div>
        </section> : null}
        {!mine ? <section className="card stack profile-section" id="profile-duels">
          <h2>{t('duelTitle')}</h2>
          {cmp?.mutual ? <><span className="muted tiny">{t('duelIntro')}</span><div className="row"><input className="input narrow" type="number" min={1} max={50} dir="ltr" value={goal} aria-label={t('duelGoal')} onChange={(e) => setGoal(e.target.value)} /><button type="button" className="btn" onClick={sendDuel}>{t('duelSend')}</button></div></> : <span className="muted tiny">{t('duelNeed')}</span>}
          {duels.map((duel) => <div className="stack profile-duel" key={duel.id}><div className="row between"><span>{duel.them.name}</span><span className="chip" dir="ltr">{duel.my_lessons + ' / ' + duel.goal + ' · ' + duel.their_lessons}</span></div><span className="muted tiny">{duel.status === 'waiting' ? (duel.mine ? t('duelSentWaiting') : t('duelWaiting')) : t('duelRunning')}</span>{duel.status === 'waiting' && !duel.mine ? <div className="row"><button type="button" className="btn primary sm" onClick={() => answerDuel(duel.id, true)}>{t('duelAccept')}</button><button type="button" className="btn ghost sm" onClick={() => answerDuel(duel.id, false)}>{t('duelDecline')}</button></div> : null}</div>)}
        </section> : null}
      </> : null}
      <div className="panelend" />
    </div>
  );
}
