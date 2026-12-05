// Community feed: text posts, polls, reactions, nested comments, follow. The server decides every permission;
// the page only hides what it would refuse. Reactions are words, not emoji (no emoji in the interface).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import * as api from './api';
import { EmojiPicker } from './EmojiPicker';
import { AdEvery } from '../ads/AdSlot';
import { localAt } from '../time';
import { Fragment } from 'react';
import { store } from '../storage';

/** Drafts are isolated per account on this device; never expose one member's draft after account switching. */
type ComposerDraft = { text: string; opts: string[]; scheduledAt: string };
const readComposerDraft = (key: string | null): ComposerDraft => {
  if (!key) return { text: '', opts: [], scheduledAt: '' };
  try {
    const raw = store.get(key);
    if (!raw) return { text: '', opts: [], scheduledAt: '' };
    const value = JSON.parse(raw) as Partial<ComposerDraft>;
    return {
      text: typeof value.text === 'string' ? value.text.slice(0, api.MAX_POST) : '',
      opts: Array.isArray(value.opts) ? value.opts.filter((x): x is string => typeof x === 'string').slice(0, 4).map((x) => x.slice(0, 60)) : [],
      scheduledAt: typeof value.scheduledAt === 'string' ? value.scheduledAt : '',
    };
  } catch { return { text: '', opts: [], scheduledAt: '' }; }
};

const when = (iso: string, lang: string) => new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' });

function Comments({ post, staff, onCount, onBest }: { post: api.Post; staff: boolean; onCount: (n: number) => void; onBest: (id: number) => void }) {
  const { t, lang } = useSettings();
  const [items, setItems] = useState<api.Comment[] | null>(null);
  const [text, setText] = useState('');
  const [parent, setParent] = useState<number | null>(null);
  const [editC, setEditC] = useState<number | null>(null);
  const [draftC, setDraftC] = useState('');
  const [msg, setMsg] = useState('');
  const load = useCallback(() => api.commentsList(post.id).then((r) => { setItems(r.items); onCount(r.items.length); }).catch(() => setMsg(t('errGeneric'))), [post.id, onCount, t]);
  useEffect(() => { void load(); }, [load]);
  const send = async () => {
    if (!text.trim() || text.length > api.MAX_COMMENT) return;
    try { await api.commentAdd(post.id, text.trim(), parent); setText(''); setParent(null); setMsg(''); await load(); } catch (e) { setMsg(t(String((e as Error)?.message ?? '').includes('word blocked') ? 'wordBlocked' : 'errGeneric')); }
  };
  const tops = (items ?? []).filter((c) => c.parent === null);
  const row = (c: api.Comment, reply: boolean) => (
    <li key={c.id} className={reply ? 'cm reply' : 'cm'}>
      <div className="row between"><span className="row">{c.author.avatar ? <span className={'avframe sm' + (c.author.premium ? ' gold' : '')}><span className={'av ' + c.author.avatar} /></span> : null}<b className={c.author.premium ? 'nm-premium' : undefined}>{c.author.name}</b>{post.best_comment === c.id ? <span className="chip solid">{t('feedBest')}</span> : null}</span><span className="muted tiny">{when(c.at, lang)}{c.edited ? ' · ' + t('feedEdited') : ''}</span></div>
      {editC === c.id ? (
        <div className="stack">
          <EmojiPicker value={draftC} max={api.MAX_COMMENT} onChange={setDraftC} />
          <input className="input" value={draftC} maxLength={api.MAX_COMMENT} aria-label={t('feedEdit')} onChange={(e) => setDraftC(e.target.value)} />
          <div className="row">
            <button type="button" className="btn primary sm" disabled={!draftC.trim()} onClick={() => api.commentEdit(c.id, draftC.trim()).then(() => { setEditC(null); return load(); }).catch(() => setMsg(t('errGeneric')))}>{t('feedSave')}</button>
            <button type="button" className="btn ghost sm" onClick={() => setEditC(null)}>{t('feedCancel')}</button>
          </div>
        </div>
      ) : <p>{c.body}</p>}
      <div className="row">
        {c.mine || staff ? <button type="button" className="btn ghost sm" onClick={() => { setEditC(c.id); setDraftC(c.body); }}>{t('feedEdit')}</button> : null}
        {!reply && !post.locked ? <button type="button" className="btn ghost sm" onClick={() => setParent(c.id)}>{t('feedReply')}</button> : null}
        {!c.mine ? <button type="button" className="btn ghost sm" onClick={() => api.reportComment(c.id).then(() => setMsg(t('feedReported'))).catch(() => setMsg(t('errGeneric')))}>{t('feedReport')}</button> : null}
        {(post.mine || staff) && post.best_comment !== c.id ? <button type="button" className="btn ghost sm" onClick={() => api.markBest(c.id).then(() => { onBest(c.id); return load(); }).catch(() => setMsg(t('errGeneric')))}>{t('feedBestMark')}</button> : null}
        {c.mine || staff ? <button type="button" className="btn ghost sm" onClick={() => api.commentDelete(c.id).then(load).catch(() => setMsg(t('errGeneric')))}>{t('feedDelete')}</button> : null}
      </div>
    </li>
  );
  return (
    <div className="stack">
      {items === null ? <div className="skeleton" /> : (
        <ul className="cmlist">
          {tops.map((c) => (
            <li key={c.id}>
              <ul className="cmlist">{row(c, false)}{(items ?? []).filter((r) => r.parent === c.id).map((r) => row(r, true))}</ul>
            </li>
          ))}
        </ul>
      )}
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}
      {post.locked ? <p className="muted tiny">{t('feedLocked')}</p> : (
        <div className="stack">
          {parent !== null ? <button type="button" className="chip" onClick={() => setParent(null)}>{t('feedReply') + ' x'}</button> : null}
          <EmojiPicker value={text} max={api.MAX_COMMENT} onChange={setText} />
          <div className="row">
            <input className="input" value={text} maxLength={api.MAX_COMMENT} placeholder={t('feedCommentPh')} aria-label={t('feedCommentPh')} onChange={(e) => setText(e.target.value)} />
            <button type="button" className="btn primary" disabled={!text.trim()} onClick={send}>{t('feedSend')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function PostCard({ p, staff, owner, onChange, onGone }: { p: api.Post; staff: boolean; owner: boolean; onChange: (x: api.Post) => void; onGone: (id: number, mine: boolean) => void }) {
  const { t, lang } = useSettings();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(p.body);
  const [reposting, setReposting] = useState(false);
  const [quote, setQuote] = useState('');
  const fail = () => setMsg(t('errGeneric'));
  const total = p.poll ? api.pollTotal(p.poll) : 0;
  return (
    <article className="card stack post">
      <div className="row between">
        <Link to={'/u/' + p.author.username} className={'postauthor' + (p.author.premium ? ' premium' : '')}>
          {p.author.avatar ? <span className={'avframe' + (p.author.premium ? ' gold' : '')}><span className={'av ' + p.author.avatar} /></span> : null}
          <b>{p.author.name}</b>
        </Link>
        <span className="muted tiny">{p.pending ? t('feedPendingChip') + ' · ' : ''}{p.pinned ? t('feedPinned') + ' · ' : ''}{when(p.at, lang)}{p.edited ? ' · ' + t('feedEdited') : ''}</span>
      </div>
      {editing ? (
        <div className="stack">
          <textarea className="input" rows={3} maxLength={api.MAX_POST} value={draft} aria-label={t('feedEdit')} onChange={(e) => setDraft(e.target.value)} />
          <div className="row">
            <button type="button" className="btn primary" onClick={() => api.postEdit(p.id, draft).then(() => { onChange({ ...p, body: draft.trim(), edited: true }); setEditing(false); }).catch(fail)}>{t('feedSave')}</button>
            <button type="button" className="btn ghost" onClick={() => setEditing(false)}>{t('feedCancel')}</button>
          </div>
        </div>
      ) : <p className="postbody">{api.pieces(p.body).map((x, i) => x.t === 'tag' ? <Link key={i} to={'/community?tag=' + encodeURIComponent(x.v)} dir="ltr">{'#' + x.v}</Link> : x.t === 'mention' ? <Link key={i} to={'/u/' + x.v.toLowerCase()} dir="ltr">{'@' + x.v}</Link> : <span key={i}>{x.v}</span>)}</p>}
      {p.repost ? (
        <div className="card quote">
          <div className="row between"><b>{p.repost.author.name}</b><span className="muted tiny">{p.repost.gone ? t('feedGone') : ''}</span></div>
          <p className="muted">{p.repost.excerpt}</p>
        </div>
      ) : null}
      {reposting ? (
        <div className="stack">
          <input className="input" value={quote} maxLength={api.MAX_POST} placeholder={t('feedRepostPh')} aria-label={t('feedRepostPh')} onChange={(e) => setQuote(e.target.value)} />
          <div className="row">
            <button type="button" className="btn primary" disabled={!quote.trim()} onClick={() => api.postCreate(quote.trim(), null, null, p.id).then(() => { setQuote(''); setReposting(false); }).catch(fail)}>{t('feedRepostGo')}</button>
            <button type="button" className="btn ghost" onClick={() => setReposting(false)}>{t('feedCancel')}</button>
          </div>
        </div>
      ) : null}
      {p.poll ? (
        <div className="stack">
          {p.poll.options.map((o, i) => (
            <button key={i} type="button" className={'btn pollopt' + (p.poll!.my_vote === i ? ' on' : '')} disabled={p.poll!.my_vote !== null || p.poll!.closed}
              onClick={() => api.pollVote(p.id, i).then(onChange).catch(fail)}>
              <span>{o}</span><span dir="ltr">{p.poll!.my_vote !== null || p.poll!.closed ? api.pollShare(p.poll!, i) + '%' : ''}</span>
            </button>
          ))}
          <span className="muted tiny"><span dir="ltr">{total}</span> {t('feedVotes')}</span>
        </div>
      ) : null}
      <div className="row wrap">
        {api.KINDS.map((k) => (
          <button key={k} type="button" aria-pressed={p.my_reaction === k} className={'btn ghost sm' + (p.my_reaction === k ? ' on' : '')} onClick={() => api.react(p.id, k).then(onChange).catch(fail)}>
            {t('rx' + k)}{p.reactions[k] ? <span dir="ltr">{' ' + p.reactions[k]}</span> : null}
          </button>
        ))}
      </div>
      <div className="row wrap">
        {!p.mine ? (
          <button type="button" className="btn ghost sm" aria-pressed={p.thanks_mine}
            onClick={() => (p.thanks_mine ? api.unthankPost(p.id) : api.thankPost(p.id)).then((n) => onChange({ ...p, thanks: n, thanks_mine: !p.thanks_mine })).catch(fail)}>
            {t('feedThanks')}{p.thanks ? <span dir="ltr">{' ' + p.thanks}</span> : null}
          </button>
        ) : null}
        {!p.mine && !p.repost ? <button type="button" className="btn ghost sm" onClick={() => setReposting(!reposting)}>{t('feedRepost')}</button> : null}
        <button type="button" className="btn ghost sm" aria-expanded={open} onClick={() => setOpen(!open)}><span dir="ltr">{p.comments}</span>&nbsp;{t('feedComments')}</button>
        {(p.mine || staff) && !editing ? <button type="button" className="btn ghost sm" onClick={() => { setDraft(p.body); setEditing(true); }}>{t('feedEdit')}</button> : null}
        {p.mine || staff ? <button type="button" className="btn ghost sm" onClick={() => api.postDelete(p.id).then(() => onGone(p.id, p.mine)).catch(fail)}>{t('feedDelete')}</button> : null}
        {p.mine || staff ? <button type="button" className="btn ghost sm" onClick={() => api.postLock(p.id, !p.locked).then(() => onChange({ ...p, locked: !p.locked })).catch(fail)}>{p.locked ? t('feedUnlock') : t('feedLock')}</button> : null}
        {owner ? <button type="button" className="btn ghost sm" onClick={() => api.postPin(p.id, !p.pinned).then(() => onChange({ ...p, pinned: !p.pinned })).catch(fail)}>{p.pinned ? t('feedUnpin') : t('feedPin')}</button> : null}
        {!p.mine ? <button type="button" className="btn ghost sm" onClick={() => api.reportPost(p.id, 'inappropriate').then(() => setMsg(t('feedReported'))).catch(fail)}>{t('feedReport')}</button> : null}
      </div>
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}
      {open ? <Comments post={p} staff={staff} onCount={(n) => { if (n !== p.comments) onChange({ ...p, comments: n }); }} onBest={(id) => onChange({ ...p, best_comment: id })} /> : null}
    </article>
  );
}

export function Feed() {
  const { t, lang } = useSettings();
  const { me } = useAuth();
  useTitle(t('feedTitle'));
  const [sp] = useSearchParams();
  const tag = /^[\p{L}\p{N}_]{1,30}$/u.test(sp.get('tag') ?? '') ? sp.get('tag') : null;
  const [items, setItems] = useState<api.Post[] | null>(null);
  const [following, setFollowing] = useState(false);
  const [more, setMore] = useState(false);
  const [scheduledOpen, setScheduledOpen] = useState(false);
  const [scheduledItems, setScheduledItems] = useState<api.ScheduledPost[] | null>(null);
  const [scheduledLoadError, setScheduledLoadError] = useState(false);
  const [scheduledBusy, setScheduledBusy] = useState<number | null>(null);
  // Keep all meaningful composer fields together and isolate them by account on shared devices.
  const draftKey = me?.username ? `luxa.feeddraft.${me.username.toLocaleLowerCase()}` : null;
  const [text, setText] = useState('');
  const [preview, setPreview] = useState(false);
  const [opts, setOpts] = useState<string[]>([]);
  const [when, setWhen] = useState('');
  const [draftLoadedFor, setDraftLoadedFor] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  // A post the member just deleted: the server keeps it five minutes, so the page offers the way back.
  const [undo, setUndo] = useState<number | null>(null);
  const feedRequest = useRef(0);
  const loadingMore = useRef(false);
  const [moreBusy, setMoreBusy] = useState(false);
  const [rules, setRules] = useState<api.Rules | null>(null);
  const roles = me?.roles ?? [];
  const owner = roles.includes('owner') || roles.includes('admin');
  const staff = owner || roles.includes('moderator');

  useEffect(() => {
    let on = true;
    api.rulesState().then((r) => { if (on) setRules(r); }).catch(() => { if (on) setRules(null); });
    return () => { on = false; };
  }, []);
  const acceptRules = async () => {
    try { await api.rulesAccept(); setRules((r) => (r ? { ...r, needs: false } : r)); }
    catch { setMsg(t('errGeneric')); }
  };
  useEffect(() => {
    let on = true;
    const requestId = ++feedRequest.current;
    api.feedList(null, following, tag).then((r) => {
      if (on && requestId === feedRequest.current) {
        setItems((current) => current === null ? r.items : current);
        setMore(r.items.length >= 20);
      }
    }).catch(() => {
      if (on && requestId === feedRequest.current) { setItems((current) => current ?? []); setMsg(t('errGeneric')); }
    });
    return () => { on = false; };
  }, [following, tag, t]);

  const switchTab = (f: boolean) => {
    if (f !== following) {
      // Invalidate in-flight pagination immediately, before the next effect runs.
      feedRequest.current += 1;
      setItems(null);
      setFollowing(f);
    }
  };
  const loadScheduled = async () => {
    setScheduledItems(null); setScheduledLoadError(false);
    try { const r = await api.scheduledPosts(); setScheduledItems(r.items ?? []); }
    catch { setScheduledItems([]); setScheduledLoadError(true); setMsg(t('errGeneric')); }
  };
  const toggleScheduled = () => {
    const next = !scheduledOpen; setScheduledOpen(next);
    if (next) void loadScheduled();
  };
  const cancelScheduled = async (id: number) => {
    setScheduledBusy(id);
    try { await api.scheduledPostCancel(id); setScheduledItems((items) => (items ?? []).filter((item) => item.id !== id)); setMsg(''); }
    catch { setMsg(t('errGeneric')); }
    finally { setScheduledBusy(null); }
  };
  useEffect(() => {
    const d = readComposerDraft(draftKey);
    setText(d.text); setOpts(d.opts); setWhen(d.scheduledAt); setPreview(false);
    setDraftLoadedFor(draftKey);
  }, [draftKey]);
  useEffect(() => {
    if (draftKey && draftLoadedFor === draftKey) {
      if (text.trim() || opts.some((x) => x.trim()) || when) store.set(draftKey, JSON.stringify({ text, opts, scheduledAt: when } satisfies ComposerDraft));
      else store.set(draftKey, null);
    }
  }, [draftKey, draftLoadedFor, text, opts, when]);
  const publish = async () => {
    const bad = api.composeBlock(text, opts);
    if (bad) { setMsg(t(bad)); return; }
    setBusy(true);
    try {
      const o = opts.map((x) => x.trim()).filter(Boolean);
      const scheduledDate = when ? new Date(when) : null;
      if (scheduledDate && (!Number.isFinite(scheduledDate.getTime()) || scheduledDate.getTime() < Date.now() + 5 * 60_000 || scheduledDate.getTime() > Date.now() + 30 * 24 * 60 * 60_000)) {
        setMsg(t('feedScheduleInvalid')); setBusy(false); return;
      }
      const sched = scheduledDate ? scheduledDate.toISOString() : null;
      const p = await api.postCreate(text.trim(), o.length ? o : null, o.length ? 24 : null, null, sched);
      if (sched) { setMsg(t('feedScheduled')); if (scheduledOpen) await loadScheduled(); } else {
        // Invalidate an older list request so it cannot overwrite the just-published post.
        feedRequest.current += 1;
        setItems((current) => [p, ...(current ?? []).filter((item) => item.id !== p.id)]);
        setMsg(p.pending ? t('feedPending') : '');
      }
      setText(''); setOpts([]); setWhen(''); setPreview(false); if (draftKey) store.set(draftKey, null);
    } catch (e) {
      const m = String((e as Error)?.message ?? '');
      setMsg(m.includes('word blocked') ? t('wordBlocked') : m.includes('limit') ? t('feedLimit') : m.includes('suspended') || m.includes('banned') ? t('feedBlocked') : t('errGeneric'));
    } finally { setBusy(false); }
  };
  const undoDelete = () => {
    if (undo === null) return;
    api.postUndo(undo)
      .then(() => api.feedList(null, following, tag))
      .then((r) => { setItems(r.items); setMore(r.items.length >= 20); setUndo(null); setMsg(''); })
      .catch(() => { setUndo(null); setMsg(t('feedUndoGone')); });
  };
  const loadMore = async () => {
    const last = (items ?? []).filter((i) => !i.pinned).slice(-1)[0];
    if (!last || loadingMore.current) return;
    loadingMore.current = true;
    setMoreBusy(true);
    const requestId = feedRequest.current;
    try {
      const r = await api.feedList(last.id, following, tag);
      // A tab/filter change may have replaced the feed while this page was loading.
      if (requestId !== feedRequest.current) return;
      setItems((current) => {
        const existing = new Set((current ?? []).map((item) => item.id));
        return [...(current ?? []), ...r.items.filter((item) => !existing.has(item.id))];
      });
      setMore(r.items.length >= 20);
    } catch { setMsg(t('errGeneric')); }
    finally { loadingMore.current = false; setMoreBusy(false); }
  };
  const swap = (x: api.Post) => setItems((a) => (a ?? []).map((y) => (y.id === x.id ? x : y)));

  return (
    <div className="stack feed-page">
      <div className="feed-heading"><div><span className="eyebrow">{lang === 'ar' ? 'مساحتك الاجتماعية' : 'YOUR SOCIAL SPACE'}</span><h1>{lang === 'ar' ? 'آخر الأخبار' : 'Your feed'}</h1><p className="muted">{lang === 'ar' ? 'أفكار أصحابك، أسئلتهم، وتحديات تستاهل تشارك فيها.' : 'Friends, fresh ideas and challenges worth joining.'}</p></div><Link className="btn ghost sm" to="/search">{lang === 'ar' ? 'اكتشف المجتمع' : 'Explore'} ↗</Link></div>
      <div className="row between">
        <span className="muted tiny">{t('hubIntro')}</span>
        <div className="row wrap">
          <Link className="btn ghost sm" to="/community/online">{t('onTitle')}</Link>
          <Link className="btn ghost sm" to="/community/hub">{t('hubTitle')}</Link>
        </div>
      </div>
      {tag ? <div className="row between"><b dir="ltr">{'#' + tag}</b><Link className="btn ghost sm" to="/community">{t('feedAll')}</Link></div> : null}
      <div className="row">
        <button type="button" className={'btn' + (!following ? ' primary' : '')} aria-pressed={!following} onClick={() => switchTab(false)}>{t('feedAll')}</button>
        <button type="button" className={'btn' + (following ? ' primary' : '')} aria-pressed={following} onClick={() => switchTab(true)}>{t('feedFollowing')}</button>
        {me ? <button type="button" className={'btn' + (scheduledOpen ? ' primary' : ' ghost')} aria-expanded={scheduledOpen} onClick={toggleScheduled}>{t('feedScheduledList')}</button> : null}
      </div>
      {scheduledOpen ? <section className="card stack feed-scheduled-list" aria-label={t('feedScheduledList')}>
        <div className="row between"><h2>{t('feedScheduledList')}</h2><button type="button" className="btn ghost sm" onClick={() => void loadScheduled()}>{t('feedMore')}</button></div>
        {scheduledItems === null ? <p className="muted tiny" role="status">{t('feedScheduledLoading')}</p> : scheduledLoadError ? <p className="muted tiny" role="alert">{t('errGeneric')}</p> : scheduledItems.length ? scheduledItems.map((item) => <article className="feed-scheduled-item stack" key={item.id}>
          <p className="prewrap">{item.body}</p>
          {item.poll_options?.length ? <p className="muted tiny">{t('feedAddPoll')}: {item.poll_options.join(' · ')}</p> : null}
          <div className="row between"><time className="muted tiny" dateTime={item.scheduled_for}>{new Date(item.scheduled_for).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</time><button type="button" className="btn ghost sm" disabled={scheduledBusy === item.id} onClick={() => void cancelScheduled(item.id)}>{scheduledBusy === item.id ? t('loading') : t('feedScheduledCancel')}</button></div>
        </article>) : <p className="muted tiny">{t('feedScheduledEmpty')}</p>}
      </section> : null}
      {rules && rules.needs ? (
        <div className="card stack">
          <b>{t('feedRulesTitle')}</b>
          <ul className="plain tiny muted">
            <li>{t('feedRules1')}</li>
            <li>{t('feedRules2')}</li>
            <li>{t('feedRules3')}</li>
            <li>{t('feedRules4')}</li>
          </ul>
          <button type="button" className="btn primary" onClick={() => void acceptRules()}>{t('feedRulesAccept')}</button>
        </div>
      ) : (
      <section className="card stack feed-composer" aria-label={t('feedComposerHint')}>
        <div className="feed-composer-head">
          <span className="feed-me-avatar" aria-hidden="true">{(me?.display_name || me?.username || 'L').slice(0, 1).toLocaleUpperCase()}</span>
          <div className="feed-composer-identity">
            <b>{me?.display_name || me?.username || t('feedPostAs')}</b>
            <span className="feed-audience"><span aria-hidden="true">◎</span> {t('feedAudienceCommunity')}</span>
          </div>
          <span className="feed-composer-prompt">{t('feedComposerHint')}</span>
        </div>
        <textarea className="input postbox feed-composer-input" rows={4} maxLength={api.MAX_POST} value={text} placeholder={t('feedPlaceholder')} aria-label={t('feedPlaceholder')} onChange={(e) => setText(e.target.value)} />
        <div className="feed-composer-meta">
          <span className="muted tiny">{t('feedTextOnly')}</span>
          <span className={'feed-counter' + (text.length > api.MAX_POST * .9 ? ' near-limit' : '')} dir="ltr">{text.length} / {api.MAX_POST}</span>
        </div>
        {opts.length ? (
          <div className="feed-poll-editor">
            <div className="row between"><b>{t('feedAddPoll')}</b><button type="button" className="btn ghost sm" onClick={() => setOpts([])}>{t('feedRemovePoll')}</button></div>
            <p className="muted tiny">{t('feedPollHint')}</p>
            {opts.map((o, i) => (
              <div className="feed-poll-option" key={i}>
                <span className="feed-poll-index">{i + 1}</span>
                <input className="input" value={o} maxLength={60} placeholder={t('feedOption') + ' ' + (i + 1)} aria-label={t('feedOption') + ' ' + (i + 1)} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} />
                {opts.length > 2 ? <button type="button" className="feed-remove-option" aria-label={t('feedPollRemoveOption')} onClick={() => setOpts(opts.filter((_, j) => j !== i))}>×</button> : null}
              </div>
            ))}
            {opts.length < 4 ? <button type="button" className="btn ghost sm feed-add-option" onClick={() => setOpts([...opts, ''])}>＋ {t('feedAddOption')}</button> : null}
          </div>
        ) : null}
        {when ? <div className="feed-schedule-panel"><label htmlFor="feed-schedule-at">{t('feedScheduleAt')}</label><input id="feed-schedule-at" type="datetime-local" className="input" value={when} min={localAt(6 / 60)} max={localAt(24 * 30)} onChange={(e) => setWhen(e.target.value)} /></div> : null}
        <div className="feed-composer-tools">
          <div className="feed-tool-group">
            <span className="feed-tools-label">{t('feedAddToPost')}</span>
            <button type="button" className="btn ghost sm" disabled title={t('feedImageSoon')}><span aria-hidden="true">▧</span> {t('feedImageSoon')}</button>
            <EmojiPicker value={text} max={api.MAX_POST} onChange={setText} />
            {opts.length ? null : <button type="button" className="btn ghost sm" onClick={() => setOpts(['', ''])}><span aria-hidden="true">☷</span> {t('feedAddPoll')}</button>}
          </div>
          <div className="feed-tool-group feed-publish-tools">
            <button type="button" aria-pressed={preview} className={'btn sm' + (preview ? ' primary' : ' ghost')} onClick={() => setPreview((v) => !v)}>{t('feedPreview')}</button>
            <button type="button" aria-pressed={when !== ''} className={'btn sm' + (when ? ' primary' : ' ghost')} onClick={() => setWhen((v) => (v ? '' : localAt(1)))}>{when ? t('feedUnschedule') : t('feedSchedule')}</button>
            <button type="button" className="btn primary feed-publish" disabled={busy || !text.trim() || (opts.length > 0 && opts.filter((o) => o.trim()).length < 2)} onClick={publish}>{busy ? t('feedPublishing') : t('feedPost')}</button>
          </div>
        </div>
        {preview ? (
          <div className="feed-live-preview">
            <span className="feed-preview-label">{t('feedPreviewNote')}</span>
            <article className="feed-preview-post">
              <div className="row"><span className="feed-me-avatar small" aria-hidden="true">{(me?.display_name || me?.username || 'L').slice(0, 1).toLocaleUpperCase()}</span><div className="feed-composer-identity"><b>{me?.display_name || me?.username || t('feedPostAs')}</b><span className="muted tiny">{t('feedAudienceCommunity')}</span></div></div>
              <p className="prewrap">{text.trim() || t('feedPreviewEmpty')}</p>
              {opts.filter((o) => o.trim()).map((o, i) => <div key={i} className="feed-preview-poll-option">{o}</div>)}
              <div className="feed-preview-actions"><span>♡ {t('rxlike')}</span><span>◯ {t('feedComments')}</span><span>↗ {t('feedRepost')}</span></div>
            </article>
          </div>
        ) : null}
        {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}
      </section>
      )}
      {undo ? (
        <div className="notice" role="status">
          <span>{t('feedDeleted')}</span>
          <button type="button" className="btn ghost sm" onClick={undoDelete}>{t('feedUndo')}</button>
        </div>
      ) : null}
      {items === null ? <div className="stack"><div className="skeleton" /><div className="skeleton" /></div> : null}
      {items && !items.length ? <p className="card muted">{t('feedNone')}</p> : null}
      {items?.map((p, i) => <Fragment key={p.id}><PostCard p={p} staff={staff} owner={owner} onChange={swap} onGone={(id, mine) => { setItems((a) => (a ?? []).filter((y) => y.id !== id)); setUndo(mine ? id : null); }} /><AdEvery slot="feed" index={i} /></Fragment>)}
      {more ? <button type="button" className="btn" disabled={moreBusy} onClick={() => void loadMore()}>{moreBusy ? t('loading') : t('feedMore')}</button> : null}
      <div className="panelend" />
    </div>
  );
}
