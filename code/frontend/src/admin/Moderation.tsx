// Moderation panel (mockup 08): the report inbox, the decisions, member search, the banned list and the action log.
// The server is the only authority. This page shows what it returned, hides what it would refuse, and never
// decides standing itself — a decision the server rejects comes back as a plain sentence.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { adminResetPassword, modActionLog, modBanned, modBulk, modClaim, modDecide, modLookup, modReplies, modReplyAdd, modReplyDel, modReports, modUserAction, reviewPost, reviewPosts, type PendingPost } from './api';
import type { Banned, CannedReply, LogRow, LookupRow, ModCounts, ModReport } from './moderation';
import { isAalGate } from '../auth/api';
import { Words } from './Words';
import {
  actionKey, banKey, banState, decideBlock, FILTERS, filterKey, isProtected, isStaff, kindKey, memberBlock, reasonKey,
  needsDays, reportActions, shortDate, standingKey, standingTone, type Filter, type MemberAction, type ReportDecision,
} from './moderation';

export function Moderation() {
  const { t, lang } = useSettings();
  const locale = lang === 'ar' ? 'ar-EG' : 'en-GB';
  useTitle(t('modTitle'));
  const { me } = useAuth();
  const staff = isStaff(me?.roles);
  const [filter, setFilter] = useState<Filter>('open');
  const [counts, setCounts] = useState<ModCounts>({ open: 0, reviewing: 0, closed: 0 });
  const [items, setItems] = useState<ModReport[] | null>(null);
  const [denied, setDenied] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('7');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<LookupRow[] | null>(null);
  const [banned, setBanned] = useState<Banned[]>([]);
  const [log, setLog] = useState<LogRow[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [pending, setPending] = useState<PendingPost[]>([]);
  const [askReset, setAskReset] = useState('');
  const [tempPw, setTempPw] = useState<{ id: string; pw: string } | null>(null);
  const [mineOnly, setMineOnly] = useState(false);
  const [replies, setReplies] = useState<CannedReply[]>([]);
  const [newReply, setNewReply] = useState('');

  const decidePost = async (id: number, ok: boolean) => {
    try { await reviewPost(id, ok); setPending((a) => a.filter((x) => x.id !== id)); setNote(t(ok ? 'modPendingOk' : 'modPendingNo')); }
    catch { setNote(t('errGeneric')); }
  };
  const load = useCallback((f: Filter) => {
    modReports(f)
      .then((d) => { setItems(d.items); setCounts(d.counts); setDenied(false); })
      .catch((e: unknown) => { setItems([]); if (isAalGate(e)) setDenied(true); else setNote(t('errGeneric')); });
    modBanned().then(setBanned).catch(() => setBanned([]));
    modActionLog(null).then(setLog).catch(() => setLog([]));
    reviewPosts().then((d) => setPending(d.items)).catch(() => setPending([]));
    modReplies().then(setReplies).catch(() => setReplies([]));
  }, [t]);

  useEffect(() => { if (staff) load(filter); }, [staff, filter, load]);

  const decide = async (r: ModReport, action: ReportDecision) => {
    const block = decideBlock(action, reason, Number(days));
    if (block) { setNote(t(block)); return; }
    setBusy(String(r.id));
    try {
      await modDecide(r.id, action, reason.trim() || null, needsDays(action) ? Number(days) : null);
      setReason('');
      setNote(t('saved'));
      load(filter);
    } catch { setNote(t('modRefused')); } finally { setBusy(''); }
  };

  // Put my name on a report so nobody else repeats the work. The server refuses a closed report.
  const claim = async (r: ModReport, on: boolean) => {
    setBusy(String(r.id));
    try { await modClaim(r.id, on); load(filter); } catch { setNote(t('modRefused')); } finally { setBusy(''); }
  };

  const addReply = async () => {
    const body = newReply.trim();
    if (!body) return;
    setBusy('reply');
    try { await modReplyAdd(body); setNewReply(''); setReplies(await modReplies()); setNote(t('modReplySaved')); }
    catch { setNote(t('modRefused')); } finally { setBusy(''); }
  };

  const delReply = async (id: number) => {
    setBusy('reply');
    try { await modReplyDel(id); setReplies(await modReplies()); setNote(t('modReplyGone')); }
    catch { setNote(t('modRefused')); } finally { setBusy(''); }
  };

  const pick = (id: number) => setPicked((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  const bulk = async (action: 'dismiss' | 'delete') => {
    if (!picked.length) return;
    setBusy('bulk');
    try {
      const r = await modBulk(picked, action, reason.trim() || null, null);
      setNote(`${t('modBulkDone')}: ${r.done.length}${r.failed.length ? ' · ' + t('modBulkFailed') + ': ' + r.failed.length : ''}`);
      setPicked([]); setReason(''); load(filter);
    } catch { setNote(t('modRefused')); } finally { setBusy(''); }
  };

  const act = async (row: LookupRow, action: MemberAction) => {
    const block = memberBlock(action, reason, Number(days));
    if (block) { setNote(t(block)); return; }
    if (action === 'ban' && !window.confirm(t('modBanQ'))) return;
    setBusy(row.id);
    try {
      const res = await modUserAction(row.id, action, reason.trim() || null, needsDays(action) ? Number(days) : null);
      setNote(res.state === 'awaiting_second_approval' ? t('modBanNeedsSecond') : t('saved'));
      setReason('');
      load(filter);
      if (res.standing) setFound((rows) => (rows ? rows.map((x) => (x.id === row.id ? { ...x, standing: res.standing as NonNullable<typeof res.standing> } : x)) : rows));
    } catch { setNote(t('modRefused')); } finally { setBusy(''); }
  };

  const resetPw = async (row: LookupRow) => {
    setBusy(row.id);
    try { setTempPw({ id: row.id, pw: await adminResetPassword(row.id) }); setNote(''); } catch { setNote(t('modRefused')); } finally { setBusy(''); setAskReset(''); }
  };

  const search = async () => {
    if (q.trim().length < 2) { setNote(t('modSearchTooShort')); return; }
    try { setFound(await modLookup(q.trim())); setNote(''); } catch { setFound([]); setNote(t('modRefused')); }
  };

  if (!staff) return <p className="card muted">{t('modStaffOnly')}</p>;
  if (!items) return <p className="card muted">{t('loading')}</p>;
  if (denied) return <p className="card muted">{t('modNeedAal')}</p>;
  const shown = mineOnly ? items.filter((r) => r.assigned_mine) : items;

  return (
    <div className="stack">
      <h1>{t('modTitle')}</h1>
      <div className="card stack">
        <b>{t('modPendingTitle')}</b>
        {pending.length === 0 ? <span className="muted tiny">{t('modPendingNone')}</span> : null}
        {pending.map((p) => (
          <div className="stack" key={p.id}>
            <span className="muted tiny">{p.author.name} · <span dir="ltr">{new Date(p.at).toLocaleString(locale)}</span></span>
            <p className="postbody">{p.body}</p>
            {p.note ? (
              <p className="muted tiny">{`${t('modPendingWhy')}: `}{t(p.note === 'links' ? 'modSpamLinks' : 'modSpamRepeat')}</p>
            ) : null}
            <div className="row">
              <button type="button" className="btn primary sm" onClick={() => void decidePost(p.id, true)}>{t('modPendingOk')}</button>
              <button type="button" className="btn ghost sm" onClick={() => void decidePost(p.id, false)}>{t('modPendingNo')}</button>
            </div>
          </div>
        ))}
      </div>
      <div className="row wrap">
        <span className="chip">{`${t('modFilterOpen')}:\u00a0`}<b dir="ltr">{counts.open}</b></span>
        <span className="chip">{`${t('modFilterReviewing')}:\u00a0`}<b dir="ltr">{counts.reviewing}</b></span>
        <span className="chip">{`${t('modFilterClosed')}:\u00a0`}<b dir="ltr">{counts.closed}</b></span>
      </div>

      <div className="seg" role="group" aria-label={t('modInbox')}>
        {FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{t(filterKey(f))}</button>
        ))}
      </div>

      <div className="row wrap">
        <button type="button" className={'btn sm' + (mineOnly ? ' primary' : ' ghost')} aria-pressed={mineOnly} onClick={() => setMineOnly((v) => !v)}>{t('modMineOnly')}</button>
        <span className="chip">{`${t('modMine')}:\u00a0`}<b dir="ltr">{items.filter((r) => r.assigned_mine).length}</b></span>
      </div>

      <p className="small-note">{t('modRule')}</p>
      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}

      {picked.length ? (
        <div className="card row between">
          <span className="muted tiny">{t('modPicked') + ': ' + picked.length}</span>
          <span className="row wrap">
            <button type="button" className="btn ghost sm" disabled={busy === 'bulk'} onClick={() => void bulk('dismiss')}>{t('modBulkDismiss')}</button>
            <button type="button" className="btn danger sm" disabled={busy === 'bulk'} onClick={() => void bulk('delete')}>{t('modBulkDelete')}</button>
            <button type="button" className="btn ghost sm" onClick={() => setPicked([])}>{t('modBulkClear')}</button>
          </span>
        </div>
      ) : null}

      <div className="stack">
        <b>{t('modInbox')}</b>
        {shown.length === 0 ? <p className="card muted">{t(mineOnly ? 'modMineNone' : 'modEmpty')}</p> : null}
        {shown.map((r) => {
          const tone = standingTone(r.target_standing);
          return (
            <div key={r.id} className="card stack">
              <div className="row between">
                <span className="muted tiny">{`${t('modBy')} ${r.reporter} · `}<span className="moddate" dir="ltr">{shortDate(r.created_at)}</span></span>
                <span className="row">
                  <span className="chip">{t(kindKey(r.kind))}</span>
                  {r.status === 'closed' ? null : (
                    <label className="muted tiny row">
                      <input type="checkbox" checked={picked.includes(r.id)} onChange={() => pick(r.id)} />
                      {t('modPick')}
                    </label>
                  )}
                </span>
              </div>
              <p>{t(reasonKey(r.reason))}</p>
              <div className="row wrap">
                {r.assigned_to && !r.assigned_mine ? <span className="chip">{`${t('modClaimed')}: ${r.assigned_to}`}</span> : null}
                {r.assigned_mine ? <span className="chip solid">{t('modMine')}</span> : null}
                {r.status === 'closed' ? null : r.assigned_mine ? (
                  <button type="button" className="btn ghost sm" disabled={busy === String(r.id)} onClick={() => void claim(r, false)}>{t('modClaimOff')}</button>
                ) : (
                  <button type="button" className="btn ghost sm" disabled={busy === String(r.id)} onClick={() => void claim(r, true)}>{t('modClaim')}</button>
                )}
              </div>
              {r.snapshot ? (
                <blockquote className="quote stack">
                  <p dir="auto">{r.snapshot.body}</p>
                  <span className="muted tiny">{`${t('modSender')}: `}<b dir="ltr">{r.snapshot.sender ?? '?'}</b>{` · ${t('modRoom')}: `}<b dir="ltr">{r.snapshot.room}</b>{' · '}<span dir="ltr">{shortDate(r.snapshot.sent_at)}</span></span>
                </blockquote>
              ) : null}
              {r.note ? <p className="muted tiny">{r.note}</p> : null}
              {r.target_user ? (
                <div className="row between">
                  <span className="muted tiny">{`${t('modOn')} `}<b dir="ltr">{r.target_user}</b></span>
                  <span className={tone === 'clean' ? 'chip' : 'chip warn'}>{t(standingKey(tone))}</span>
                </div>
              ) : null}
              {r.status === 'closed' ? (
                <p className="muted tiny">{`${t(actionKey(r.decision ?? 'note'))} · `}<span className="moddate" dir="ltr">{shortDate(r.decided_at)}</span></p>
              ) : null}
              {reportActions(r).length > 0 ? (
                <div className="row wrap">
                  <button type="button" className="btn danger" disabled={busy === String(r.id)} onClick={() => void decide(r, 'delete')}>{t('modDelete')}</button>
                  <button type="button" className="btn ghost" disabled={busy === String(r.id)} onClick={() => void decide(r, 'warn')}>{t('modWarn')}</button>
                  <button type="button" className="btn ghost" disabled={busy === String(r.id)} onClick={() => void decide(r, 'suspend')}>{t('modSuspend')}</button>
                  <button type="button" className="btn ghost" disabled={busy === String(r.id)} onClick={() => void decide(r, 'dismiss')}>{t('modDismiss')}</button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="stack">
        <b>{t('modSearchTitle')}</b>
        <p className="small-note">{t('modSearchNote')}</p>
        <div className="row">
          <input id="mod-search" className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('modSearchPh')} maxLength={40} />
          <button type="button" className="btn ghost" onClick={() => void search()}>{t('modSearchTitle')}</button>
        </div>
        {found && found.length === 0 ? <p className="muted">{t('modNoResults')}</p> : null}
        {(found ?? []).map((row) => {
          const tone = standingTone(row.standing);
          const locked = isProtected(row.roles);
          return (
            <div key={row.id} className="card stack">
              <div className="row between">
                <b dir="ltr">{row.username}</b>
                <span className={tone === 'clean' ? 'chip' : 'chip warn'}>{t(standingKey(tone))}</span>
              </div>
              {row.display_name ? <span className="muted tiny">{row.display_name}</span> : null}
              <span className="muted tiny">{`${t('modWarnings')}: `}<b dir="ltr">{row.standing.warnings}</b></span>
              {locked ? <p className="muted tiny">{t('modProtected')}</p> : (
                <div className="row wrap">
                  <button type="button" className="btn ghost" disabled={busy === row.id} onClick={() => void act(row, 'warn')}>{t('modWarn')}</button>
                  <button type="button" className="btn ghost" disabled={busy === row.id} onClick={() => void act(row, 'suspend')}>{t('modSuspend')}</button>
                  <button type="button" className="btn ghost" disabled={busy === row.id} onClick={() => void act(row, 'clear_warnings')}>{t('modClearWarn')}</button>
                  <button type="button" className="btn danger" disabled={busy === row.id} onClick={() => void act(row, 'ban')}>{t('modBan')}</button>
                  {tone === 'banned' ? <button type="button" className="btn ghost" disabled={busy === row.id} onClick={() => void act(row, 'unban')}>{t('modUnban')}</button> : null}
                  {askReset === row.id ? (
                    <>
                      <span className="muted tiny">{t('modResetAsk')}</span>
                      <button type="button" className="btn danger" disabled={busy === row.id} onClick={() => void resetPw(row)}>{t('modResetYes')}</button>
                      <button type="button" className="btn ghost" onClick={() => setAskReset('')}>{t('modResetNo')}</button>
                    </>
                  ) : <button type="button" className="btn ghost" disabled={busy === row.id} onClick={() => { setAskReset(row.id); setTempPw(null); }}>{t('modResetPw')}</button>}
                </div>
              )}
              {tempPw?.id === row.id ? (
                <div className="notice ok" role="status">
                  <span>{t('modResetDone')}<b dir="ltr">{tempPw.pw}</b></span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="stack">
        <b>{t('modRepliesTitle')}</b>
        <p className="small-note">{t('modRepliesNote')}</p>
        {replies.length === 0 ? <p className="card muted">{t('modRepliesEmpty')}</p> : null}
        {replies.map((r) => (
          <div key={r.id} className="card row between">
            <button type="button" className="btn ghost sm grow replybtn" onClick={() => setReason(r.body)}>{r.body}</button>
            <button type="button" className="btn ghost sm" disabled={busy === 'reply'} onClick={() => void delReply(r.id)}>{t('modReplyDel')}</button>
          </div>
        ))}
        <div className="row">
          <input className="input grow" value={newReply} onChange={(e) => setNewReply(e.target.value)} placeholder={t('modReplyPh')} maxLength={500} />
          <button type="button" className="btn ghost" disabled={busy === 'reply' || !newReply.trim()} onClick={() => void addReply()}>{t('modReplyAdd')}</button>
        </div>
      </div>

      <label className="stack" htmlFor="mod-reason">
        <span className="muted tiny">{t('modReasonPh')}</span>
        <input id="mod-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
      </label>
      <label className="stack" htmlFor="mod-days">
        <span className="muted tiny">{t('modDays')}</span>
        <input id="mod-days" className="input" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/[^0-9]/g, ''))} maxLength={4} />
      </label>

      {me?.roles?.some((r: string) => r === 'owner' || r === 'admin') ? <Words /> : null}

      <div className="stack">
        <b>{t('modBannedTitle')}</b>
        {banned.length === 0 ? <p className="card muted">{t('modBannedEmpty')}</p> : null}
        {banned.map((b) => (
          <div key={b.id} className="card row between">
            <span><b dir="ltr">{b.username}</b>{'\u00a0'}<span className="muted tiny moddate" dir="ltr">{shortDate(b.banned_at)}</span></span>
            <span className="chip warn">{t(banKey(banState(b.approvals)))}</span>
          </div>
        ))}
      </div>

      <div className="stack">
        <b>{t('modLogTitle')}</b>
        {log.length === 0 ? <p className="card muted">{t('modLogEmpty')}</p> : null}
        {log.map((l) => (
          <p key={l.id} className="muted tiny">
            {`${t(actionKey(l.action))} · ${l.actor}${l.target ? ' → ' + l.target : ''} · `}<span className="moddate" dir="ltr">{shortDate(l.at)}</span>{l.reason ? ' · ' + l.reason : ''}
          </p>
        ))}
      </div>

      <button type="button" className="btn ghost" onClick={() => load(filter)}>{t('botRefresh')}</button>
      <div className="panelend" />
    </div>
  );
}
