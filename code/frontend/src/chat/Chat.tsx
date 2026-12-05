// Chat: the public English room, announcements (staff write) and private chats that need acceptance.
// Updates arrive by polling every few seconds while the page is open. The server decides every permission.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import * as api from './api';
import { EmojiPicker } from '../feed/EmojiPicker';
import { AdEvery } from '../ads/AdSlot';
import { Fragment } from 'react';
import { shrinkImage } from './image';
import { speak } from '../learn/Quiz';
import { onlineNow } from '../community/api';

type Tab = 'public' | 'announce' | 'private';

/** Text between || is hidden until the reader asks for it. Pure view: the server stores the message as typed. */
function Spoiled({ text }: { text: string }) {
  const { t } = useSettings();
  const [shown, setShown] = useState<Record<number, boolean>>({});
  const parts = text.split('||');
  if (parts.length < 3 || parts.length % 2 === 0) return <>{text}</>;
  return (
    <>
      {parts.map((p, i) => (i % 2 === 1
        ? (shown[i] ? <span key={i}>{p}</span>
          : <button key={i} type="button" className="chip spoiler" onClick={() => setShown((o) => ({ ...o, [i]: true }))}>{t('chatSpoiler')}</button>)
        : <span key={i}>{p}</span>))}
    </>
  );
}

/** One picture from the team. It is fetched with the reader's token and shown from an object URL. */
function ChatImage({ id, alt }: { id: number; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let live = true; let made = '';
    api.chatImageUrl(id).then((u) => { if (live) { made = u; setSrc(u); } else URL.revokeObjectURL(u); }).catch(() => { if (live) setBad(true); });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [id]);
  if (bad) return <p className="muted tiny">{alt}</p>;
  return src ? <img className="cmimg" src={src} alt={alt} /> : <div className="cmimg skeleton" />;
}

/** The calendar day a message belongs to, and how that day is written in the reader's language. */
const dayKey = (iso: string) => new Date(iso).toDateString();
const dayLabel = (iso: string, lang: string) =>
  new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function Room({ room, canWrite, staff, onBack }: { room: string; canWrite: boolean; staff: boolean; onBack?: () => void }) {
  const { t, lang } = useSettings();
  const [msgs, setMsgs] = useState<api.Msg[] | null>(null);
  // The public room says how many members are around, the same count «ناس مباشر» shows. Kids mode has no list, so a
  // refusal just leaves the chip off.
  const [online, setOnline] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [reply, setReply] = useState<api.Msg | null>(null);
  const [err, setErr] = useState('');
  const [editId, setEditId] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [starsOnly, setStarsOnly] = useState(false);
  const [mode, setMode] = useState<'text' | 'poll' | 'sticker'>('text');
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState<string[]>(['', '']);
  const [stickers, setStickers] = useState<api.Sticker[]>([]);
  const [typing, setTyping] = useState<api.Who[]>([]);
  const [fwdId, setFwdId] = useState<number | null>(null);
  const [fwdRoom, setFwdRoom] = useState('public');
  const [fwdRooms, setFwdRooms] = useState<{ room: string; label: string }[]>([]);
  const [firstUnread, setFirstUnread] = useState<number | null>(null);
  // A mute belongs to this member and this room only; the server keeps it, so a reload keeps it too.
  const [muted, setMuted] = useState(false);
  const { me } = useAuth();
  const canImage = (me?.roles ?? []).some((r) => ['owner', 'admin', 'moderator'].includes(r));
  const beat = useRef(0);
  const last = useRef(0);
  const load = useCallback(async (full: boolean) => {
    try {
      const r = await api.chatList(room, full ? 0 : last.current);
      if (full) { setMsgs(r.items); setFirstUnread(r.first_unread); } else if (r.items.length) setMsgs((a) => [...(a ?? []), ...r.items.filter((x) => !(a ?? []).some((y) => y.id === x.id))]);
      const top = r.items[r.items.length - 1];
      if (top) last.current = Math.max(last.current, top.id);
    } catch { setErr(t('errGeneric')); }
  }, [room, t]);
  useEffect(() => { last.current = 0; void load(true); const id = setInterval(() => { if (!document.hidden) void load(false); }, api.POLL_MS); return () => clearInterval(id); }, [load]);
  // Who else is typing: a read-only check, so opening the room never shows the reader as typing.
  useEffect(() => {
    let live = true;
    const tick = () => { if (!document.hidden) void api.chatTypingState(room).then((w) => { if (live) setTyping(w); }).catch(() => undefined); };
    tick();
    const id = setInterval(tick, 5000);
    return () => { live = false; clearInterval(id); };
  }, [room]);
  useEffect(() => { api.chatStickers().then(setStickers).catch(() => setStickers([])); }, []);
  useEffect(() => {
    let on = true;
    api.chatMutes().then((l) => { if (on) setMuted(l.some((x) => x.room === room)); }).catch(() => undefined);
    return () => { on = false; };
  }, [room]);
  // The rooms this reader may forward into: the public room, announcements for staff, and accepted private chats.
  useEffect(() => {
    if (fwdId === null) return;
    api.chatRooms().then((r) => {
      const list = [{ room: 'public', label: t('chatPublic') }];
      if (staff) list.push({ room: 'announce', label: t('chatAnnounce') });
      for (const x of r.rooms) if (x.status === 'accepted' && x.room !== room) list.push({ room: x.room, label: x.with.name });
      setFwdRooms(list);
      setFwdRoom(list[0]?.room ?? 'public');
    }).catch(() => setFwdRooms([{ room: 'public', label: t('chatPublic') }]));
  }, [fwdId, staff, room, t]);
  const toggleMute = () => {
    api.chatMute(room, !muted).then((r) => { setMuted(r.muted); setErr(''); }).catch((e) => setErr(t(api.errKey(e))));
  };
  const send = async () => {
    const b = text.trim();
    if (!b || b.length > api.MAX_MSG) return;
    try { await api.chatSend(room, b, reply?.id ?? null); setText(''); setReply(null); setErr(''); await load(false); } catch (e) { setErr(t(api.errKey(e))); }
  };
  /** A heartbeat at most every three seconds while the writer types, so the room can say he is writing. */
  const onType = (v: string) => {
    setText(v);
    if (v.trim() && Date.now() - beat.current > 3000) { beat.current = Date.now(); void api.chatTyping(room).catch(() => undefined); }
  };
  const sendPoll = async () => {
    const question = pollQ.trim();
    const opts = pollOpts.map((o) => o.trim()).filter(Boolean);
    if (!question || opts.length < 2) { setErr(t('chatPollNeed')); return; }
    try { await api.chatPoll(room, question, opts); setPollQ(''); setPollOpts(['', '']); setMode('text'); setErr(''); await load(true); } catch (e) { setErr(t(api.errKey(e))); }
  };
  const vote = (id: number, choice: number) => {
    api.chatVote(id, choice).then((pl) => setMsgs((a) => (a ?? []).map((m) => (m.id === id ? { ...m, poll: pl } : m)))).catch(() => setErr(t('errGeneric')));
  };
  const sendImage = async (f: File | undefined) => {
    if (!f) return;
    const blob = await shrinkImage(f);
    if (!blob) { setErr(t('chatImageBad')); return; }
    try { await api.chatImageSend(room, blob, text.trim()); setText(''); setErr(''); await load(false); } catch (e) { setErr(t(api.errKey(e))); }
  };
  const sendSticker = (id: string) => {
    api.chatSticker(room, id).then(() => { setMode('text'); setErr(''); return load(false); }).catch((e) => setErr(t(api.errKey(e))));
  };
  const doForward = () => {
    if (fwdId === null) return;
    api.chatForward(fwdId, fwdRoom).then(() => { const same = fwdRoom === room; setFwdId(null); setErr(''); return same ? load(false) : undefined; }).catch((e) => setErr(t(api.errKey(e))));
  };
  useEffect(() => {
    if (room !== 'public') return;
    let on = true;
    // The list leaves the reader out; the room chip counts the people here, so it adds them back.
    onlineNow().then((r) => { if (on) setOnline(r.count + 1); }).catch(() => { if (on) setOnline(null); });
    return () => { on = false; };
  }, [room]);
  // Opening a chat with unread messages scrolls to the first of them once.
  const loaded = msgs !== null;
  useEffect(() => { if (firstUnread !== null && loaded) document.getElementById('cm-' + firstUnread)?.scrollIntoView({ block: 'center' }); }, [firstUnread, loaded]);
  const needle = q.trim().toLowerCase();
  const shown = (msgs ?? []).filter((m) => (!starsOnly || m.starred) && (!needle || m.body.toLowerCase().includes(needle)));
  const byId = (id: number | null) => (id ? (msgs ?? []).find((m) => m.id === id) : undefined);
  return (
    <div className="stack">
      {onBack ? <button type="button" className="btn ghost sm" onClick={onBack}>{t('chatPrivate')}</button> : null}
      {room === 'public' ? (
        <div className="stack">
          <div className="row between wrap">
            <b>{t('chatRoomTitle')}</b>
            {online === null ? null : <span className="chip">{t('chatOnline') + ' ' + online}</span>}
          </div>
          <span className="muted tiny">{t('chatPublicNote')}</span>
        </div>
      ) : null}
      {room.startsWith('dm:') ? <p className="muted tiny">{t('chatPrivNote')}</p> : null}
      <div className="row wrap">
        <button type="button" aria-pressed={muted} className={'btn sm' + (muted ? ' primary' : ' ghost')} onClick={toggleMute}>{t(muted ? 'chatUnmute' : 'chatMute')}</button>
        {muted ? <span className="muted tiny">{t('chatMutedNote')}</span> : null}
      </div>
      {msgs === null ? <div className="skeleton" /> : !msgs.length ? <p className="card muted">{t('chatEmpty')}</p> : (
        <div className="stack">
          <div className="row">
            <input className="input" dir="auto" value={q} maxLength={60} placeholder={t('chatSearch')} aria-label={t('chatSearch')} onChange={(e) => setQ(e.target.value)} />
            <button type="button" aria-pressed={starsOnly} className={'btn sm' + (starsOnly ? ' primary' : ' ghost')} onClick={() => setStarsOnly((v) => !v)}>{t('chatStarsOnly')}</button>
          </div>
          {!shown.length ? <p className="card muted">{t('chatNoResults')}</p> : null}
        <ul className="cmlist">
          {shown.map((m, i) => (
            <Fragment key={m.id}>
            <AdEvery slot="chat" index={i} />
            {i === 0 || dayKey(m.at) !== dayKey(shown[i - 1].at)
              ? <li className="cmday" role="separator"><span>{dayLabel(m.at, lang)}</span></li>
              : null}
            {m.id === firstUnread ? <li className="unreadmark" role="separator"><span>{t('chatUnreadFrom')}</span></li> : null}
            <li id={'cm-' + m.id} className={'cm' + (m.mine ? ' mine' : '') + (m.bot ? ' bot' : '')}>
              <div className="row between">
                <span className="nameline"><b>{m.author.name}</b>{room === 'public' && m.author.level ? <span className="chip" dir="ltr">{m.author.level}</span> : null}{m.bot ? <span className="chip">{t('chatBot')}</span> : null}{m.role && m.author.name !== t(m.role === 'owner' ? 'chatOwner' : 'chatStaff') ? <span className="chip">{m.role === 'owner' ? t('chatOwner') : t('chatStaff')}</span> : null}</span>
                <span className="row">
                  {room === 'public' && !m.sticker && !m.image ? <button type="button" className="chip" onClick={() => speak(m.body)}>{t('chatListen')}</button> : null}
                  <span className="muted tiny" dir="ltr">{new Date(m.at).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                </span>
              </div>
              {m.reply_to && byId(m.reply_to) ? <p className="muted tiny quote" dir="auto">{byId(m.reply_to)!.body.slice(0, 80)}</p> : null}
              {editId === m.id ? (
                <div className="stack">
                  <EmojiPicker value={draft} max={api.MAX_MSG} onChange={setDraft} />
                  <input className="input" dir="auto" value={draft} maxLength={api.MAX_MSG} aria-label={t('feedEdit')} onChange={(e) => setDraft(e.target.value)} />
                  <div className="row">
                    <button type="button" className="btn primary sm" disabled={!draft.trim()} onClick={() => api.chatEdit(m.id, draft.trim()).then(() => { setEditId(null); setErr(''); return load(true); }).catch(() => setErr(t('errGeneric')))}>{t('feedSave')}</button>
                    <button type="button" className="btn ghost sm" onClick={() => setEditId(null)}>{t('cancel')}</button>
                  </div>
                </div>
              ) : (
                <>
                  {m.fwd ? <p className="muted tiny fwdline">{t('chatFwdFrom') + ': ' + m.fwd}</p> : null}
                  {m.image ? <ChatImage id={m.id} alt={m.body} /> : null}
                  {m.sticker ? <img className="stickerimg" src={'/stickers/' + m.sticker + '.svg'} alt={m.body} width={120} height={120} />
                    : <p className={'postbody' + (api.emojiOnly(m.body) ? ' bigemoji' : '')} dir="auto"><Spoiled text={m.body} />{m.edited ? <span className="muted tiny">{' (' + t('chatEdited') + ')'}</span> : null}</p>}
                  {m.poll ? (
                    <div className="pollbox">
                      {m.poll.opts.map((o, i) => (
                        <button key={i} type="button" aria-pressed={m.poll!.mine === i} disabled={!canWrite} className={'btn sm pollopt' + (m.poll!.mine === i ? ' primary' : ' ghost')} onClick={() => vote(m.id, i)}>
                          <span className="row between"><span dir="auto">{o.t}</span><span className="muted tiny" dir="ltr">{o.n}</span></span>
                          <span className="meter" aria-hidden="true">{Array.from({ length: 10 }).map((_, k) => <i key={k} className={k < Math.round((o.n / Math.max(1, m.poll!.total)) * 10) ? 'on s3' : ''} />)}</span>
                        </button>
                      ))}
                      <p className="muted tiny" dir="ltr">{m.poll.total + ' ' + t('chatPollVotes')}{m.poll.mine !== null ? ' · ' + t('chatPollVoted') : ''}</p>
                    </div>
                  ) : null}
                </>
              )}
              <div className="row wrap">
                {(m.mine && api.inEditWindow(m.at)) || staff ? <button type="button" className="btn ghost sm" onClick={() => { setEditId(m.id); setDraft(m.body); }}>{t('feedEdit')}</button> : null}
                <button type="button" aria-pressed={m.starred} className={'btn sm' + (m.starred ? ' primary' : ' ghost')} onClick={() => api.chatStar(m.id, !m.starred).then(() => load(true)).catch(() => setErr(t('errGeneric')))}>{m.starred ? t('chatUnstar') : t('chatStar')}</button>
                {canWrite ? <button type="button" className="btn ghost sm" onClick={() => setReply(m)}>{t('feedReply')}</button> : null}
                {canWrite && !m.sticker ? <button type="button" className="btn ghost sm" onClick={() => setFwdId(m.id)}>{t('chatFwd')}</button> : null}
                {m.mine || staff ? <button type="button" className="btn ghost sm" onClick={() => api.chatDelete(m.id).then(() => load(true)).catch(() => setErr(t('errGeneric')))}>{t('feedDelete')}</button> : null}
                {!m.mine && !m.bot ? <button type="button" className="btn ghost sm" onClick={() => api.reportChat(m.id).then(() => setErr(t('feedReported'))).catch(() => setErr(t('errGeneric')))}>{t('feedReport')}</button> : null}
                {!m.mine && !m.bot ? <button type="button" className="btn ghost sm" onClick={() => api.chatBlock(m.author.username, true).then(() => load(true)).catch(() => setErr(t('errGeneric')))}>{t('chatBlock')}</button> : null}
                {staff && !room.startsWith('dm:') ? <button type="button" className="btn ghost sm" onClick={() => api.chatPin(m.id, !m.pinned).then(() => load(true)).catch(() => setErr(t('errGeneric')))}>{m.pinned ? t('chatUnpin') : t('chatPin')}</button> : null}
              </div>
            </li>
            </Fragment>
          ))}
        </ul>
        </div>
      )}
      {err ? <div className="notice" role="status"><span>{err}</span></div> : null}
      {canWrite ? (
        <div className="stack">
          {typing.length ? <p className="muted tiny typeline" role="status">{typing.slice(0, 2).map((w) => w.name).join('، ') + ' ' + (typing.length > 1 ? t('chatTypingMany') : t('chatTypingOne'))}</p> : null}
          {reply ? <button type="button" className="chip" onClick={() => setReply(null)}>{t('chatReplyTo') + ' ' + reply.author.name + ' x'}</button> : null}
          {fwdId !== null ? (
            <div className="card stack">
              <b>{t('chatFwdTo')}</b>
              <div className="row wrap">
                {fwdRooms.map((r) => (
                  <button key={r.room} type="button" aria-pressed={fwdRoom === r.room} className={'btn sm' + (fwdRoom === r.room ? ' primary' : ' ghost')} onClick={() => setFwdRoom(r.room)}>{r.label}</button>
                ))}
              </div>
              <div className="row">
                <button type="button" className="btn primary sm" onClick={doForward}>{t('chatFwdGo')}</button>
                <button type="button" className="btn ghost sm" onClick={() => setFwdId(null)}>{t('cancel')}</button>
              </div>
            </div>
          ) : null}
          <div className="row wrap">
            <button type="button" aria-pressed={mode === 'poll'} className={'btn sm' + (mode === 'poll' ? ' primary' : ' ghost')} onClick={() => setMode(mode === 'poll' ? 'text' : 'poll')}>{t('chatPoll')}</button>
            <button type="button" aria-pressed={mode === 'sticker'} className={'btn sm' + (mode === 'sticker' ? ' primary' : ' ghost')} onClick={() => setMode(mode === 'sticker' ? 'text' : 'sticker')}>{t('chatStickerBtn')}</button>
            {canImage ? (<>
              <input id="chat-img" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { void sendImage(e.target.files?.[0]); e.target.value = ''; }} />
              <label className="btn ghost sm" htmlFor="chat-img">{t('chatImage')}</label>
            </>) : null}
          </div>
          {mode === 'sticker' ? (
            <div className="card stack">
              <b>{t('chatStickerPick')}</b>
              <div className="stickergrid">
                {stickers.map((st) => (
                  <button key={st.id} type="button" className="stickerbtn" onClick={() => sendSticker(st.id)} aria-label={st.label}>
                    <img src={'/stickers/' + st.id + '.svg'} alt={st.label} width={56} height={56} />
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {mode === 'poll' ? (
            <div className="card stack">
              <b>{t('chatPollQ')}</b>
              <input className="input" dir="auto" value={pollQ} maxLength={200} aria-label={t('chatPollQ')} onChange={(e) => setPollQ(e.target.value)} />
              {pollOpts.map((o, i) => (
                <input key={i} className="input" dir="auto" value={o} maxLength={60} placeholder={t('chatPollOpt') + ' ' + (i + 1)} aria-label={t('chatPollOpt') + ' ' + (i + 1)} onChange={(e) => setPollOpts((a) => a.map((x, k) => (k === i ? e.target.value : x)))} />
              ))}
              <div className="row wrap">
                {pollOpts.length < 5 ? <button type="button" className="btn ghost sm" onClick={() => setPollOpts((a) => [...a, ''])}>{t('chatPollAdd')}</button> : null}
                <button type="button" className="btn primary sm" onClick={sendPoll}>{t('chatPollSend')}</button>
              </div>
            </div>
          ) : null}
          {mode === 'text' ? (
            <>
              <EmojiPicker value={text} max={api.MAX_MSG} onChange={onType} />
              <div className="row">
                <input className="input" dir="auto" value={text} maxLength={api.MAX_MSG} placeholder={t('chatPh')} aria-label={t('chatPh')} onChange={(e) => onType(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void send(); }} />
                <button type="button" className="btn primary" disabled={!text.trim()} onClick={send}>{t('chatSend')}</button>
              </div>
            </>
          ) : null}
        </div>
      ) : <p className="muted tiny">{t('chatReadOnly')}</p>}
    </div>
  );
}

export function Chat() {
  const { t } = useSettings();
  const { me } = useAuth();
  useTitle(t('chatTitle'));
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => searchParams.get('to') ? 'private' : 'public');
  const [rooms, setRooms] = useState<api.RoomRow[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [who, setWho] = useState(() => (searchParams.get('to') ?? '').slice(0, 20));
  const [msg, setMsg] = useState('');
  const roles = me?.roles ?? [];
  const staff = roles.some((r) => ['owner', 'admin', 'moderator'].includes(r));
  const loadRooms = useCallback(() => api.chatRooms().then((r) => setRooms(r.rooms)).catch(() => setRooms([])), []);
  useEffect(() => { if (tab === 'private') void loadRooms(); }, [tab, loadRooms]);
  const request = () => { const u = who.trim().toLowerCase(); if (!u) return; api.dmRequest(u).then(() => { setWho(''); setMsg(''); return loadRooms(); }).catch((e) => setMsg(t(api.errKey(e)))); };
  return (
    <div className="stack">
      <div className="row between"><h1>{t('chatTitle')}</h1><Link className="btn ghost sm" to="/notifications">{t('notifTitle')}</Link></div>
      <div className="row wrap">
        {(['public', 'announce', 'private'] as Tab[]).map((k) => (
          <button key={k} type="button" aria-pressed={tab === k} className={'btn' + (tab === k ? ' primary' : '')} onClick={() => { setTab(k); setOpen(null); }}>
            {t(k === 'public' ? 'chatPublic' : k === 'announce' ? 'chatAnnounce' : 'chatPrivate')}
          </button>
        ))}
      </div>
      {tab === 'public' ? <Room room="public" canWrite staff={staff} /> : null}
      {tab === 'announce' ? <Room room="announce" canWrite={staff} staff={staff} /> : null}
      {tab === 'private' && open ? <Room room={open} canWrite staff={false} onBack={() => { setOpen(null); void loadRooms(); }} /> : null}
      {tab === 'private' && !open ? (
        <div className="stack">
          <div className="card stack">
            <b>{t('chatNewPrivate')}</b>
            <div className="row chat-request-row">
              <input className="input" dir="ltr" value={who} placeholder={t('chatUserPh')} aria-label={t('chatUserPh')} maxLength={30} onChange={(e) => setWho(e.target.value)} />
              <button type="button" className="btn primary" disabled={!who.trim()} onClick={request}>{t('chatRequest')}</button>
            </div>
            {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}
          </div>
          {rooms === null ? <div className="skeleton" /> : !rooms.length ? <p className="card muted">{t('chatNoPrivate')}</p> : rooms.map((r) => (
            <div key={r.room} className="card row between chat-private-row">
              <span className="nameline"><b>{r.with.name}</b>{r.pinned ? <span className="chip">{t('chatPinned')}</span> : null}{r.muted ? <span className="chip">{t('chatMutedChip')}</span> : null}{r.unread ? <span className="chip" dir="ltr">{r.unread}</span> : null}</span>
              {r.status === 'accepted' ? <span className="row chat-private-actions"><button type="button" className="btn sm ghost" aria-pressed={r.pinned} onClick={() => api.chatRoomPin(r.room, !r.pinned).then(() => { setMsg(''); return loadRooms(); }).catch((e) => setMsg(t(api.errKey(e))))}>{t(r.pinned ? 'chatUnpinChat' : 'chatPinChat')}</button><button type="button" className="btn sm" onClick={() => setOpen(r.room)}>{t('chatPrivate')}</button></span>
                : r.incoming ? <span className="row chat-private-actions"><button type="button" className="btn sm primary" onClick={() => api.dmAnswer(r.room, true).then(loadRooms)}>{t('chatAccept')}</button><button type="button" className="btn sm ghost" onClick={() => api.dmAnswer(r.room, false).then(loadRooms)}>{t('chatDecline')}</button></span>
                  : <span className="muted tiny">{t('chatPending')}</span>}
            </div>
          ))}
        </div>
      ) : null}
      <div className="panelend" />
    </div>
  );
}
