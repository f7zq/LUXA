// Supervision (phase 8): the archive of removed content with a way back, appeals answered by a different reviewer,
// accounts sharing one device, and a read-only view of the site as one member. Every action is a server call; the page
// only hides what the server would refuse and shows the sentence it sends back.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { isAalGate } from '../auth/api';
import { MemberFiles } from './MemberFile';
import { feedHealth, mergeAccounts, supAppealDecide, supAppeals, supArchive, supArchiveExport, supDuplicates, supRestore, supViewAs, type Appeal, type ArchiveRow, type DupGroup, type FeedHealth, type MergeResult, type ViewAs } from './api';

const short = (iso: string | null, lang: string) => (iso ? new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' }) : '');

export function Supervision() {
  const { t, lang } = useSettings();
  const { me } = useAuth();
  useTitle(t('supTitle'));
  const staff = (me?.roles ?? []).some((r) => r === 'owner' || r === 'admin' || r === 'moderator');
  const [archive, setArchive] = useState<ArchiveRow[] | null>(null);
  const [health, setHealth] = useState<FeedHealth | null>(null);
  const [appeals, setAppeals] = useState<Appeal[] | null>(null);
  const [dups, setDups] = useState<DupGroup[] | null>(null);
  // merging: one group open at a time, the account to keep, the one to close, and the typed confirmation
  const [mf, setMf] = useState<{ device: string; keep: string; drop: string; confirm: string } | null>(null);
  const [mout, setMout] = useState<MergeResult | null>(null);
  const [mbusy, setMbusy] = useState('');
  const [view, setView] = useState<ViewAs | null>(null);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState('');

  const openMerge = (g: DupGroup) => {
    const first = g.users[0]?.username ?? '';
    const second = g.users[1]?.username ?? '';
    setMf({ device: g.device, keep: first, drop: second, confirm: '' });
    setMout(null);
  };
  const runMerge = async (dry: boolean) => {
    if (!mf) return;
    setMbusy(dry ? 'preview' : 'merge');
    setMout(null);
    try {
      const r = await mergeAccounts(mf.keep, mf.drop, mf.confirm, dry);
      setMout(r);
      if (r.state === 'merged') { setMf(null); supDuplicates().then(setDups).catch(() => setDups([])); }
    } catch { setMout({ state: 'refused', why: 'error' }); }
    finally { setMbusy(''); }
  };

  const load = useCallback(() => {
    supArchive().then(setArchive).catch((e: unknown) => { setArchive([]); if (isAalGate(e)) setDenied(true); });
    feedHealth().then(setHealth).catch(() => setHealth(null));
    supAppeals().then(setAppeals).catch(() => setAppeals([]));
    supDuplicates().then(setDups).catch(() => setDups([]));
  }, []);
  useEffect(() => { if (staff) load(); }, [staff, load]);

  const exportArchive = async () => {
    setBusy('x');
    try {
      const r = await supArchiveExport();
      const url = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'luxa-archive-' + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      URL.revokeObjectURL(url);
      setMsg(t('supExported').replace('{n}', String(r.rows)));
    } catch { setMsg(t('errGeneric')); } finally { setBusy(''); }
  };
  const restore = async (a: ArchiveRow) => {
    setBusy('a' + a.id);
    try { await supRestore(a.id); setMsg(t('supRestored')); await load(); } catch (e) {
      setMsg(String((e as Error)?.message ?? '').includes('gone') ? t('modRefused') : t('errGeneric'));
    } finally { setBusy(''); }
  };
  const decide = async (a: Appeal, decision: string) => {
    setBusy('p' + a.id);
    try { await supAppealDecide(a.id, decision, note.trim() || null); setNote(''); setMsg(t('saved')); await load(); } catch (e) {
      setMsg(String((e as Error)?.message ?? '').includes('different reviewer') ? t('supOwnAction') : t('modRefused'));
    } finally { setBusy(''); }
  };
  const look = async () => {
    if (!name.trim()) return;
    try { setView(await supViewAs(name.trim())); setMsg(''); } catch {
      setView(null);
      setMsg(t('cmAdmBadName'));
    }
  };

  if (!staff) return <p className="card muted">{t('modStaffOnly')}</p>;
  if (denied) return <p className="card muted">{t('modNeedAal')}</p>;

  const kindKey = (k: string) => (k === 'post' ? 'supKindPost' : k === 'comment' ? 'supKindComment' : 'supKindChat');
  const whatKey = (w: string) => (w === 'warn' ? 'modWarn' : w === 'suspend' ? 'modSuspend' : w === 'ban' ? 'modBanDone' : 'modDelete');

  return (
    <div className="stack">
      <h1>{t('supTitle')}</h1>
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}

      {health ? (
        <div className="card stack">
          <b>{t('supHealth')}</b>
          <span className="muted tiny">{t('supHealthBody')}</span>
          <div className="row wrap">
            {([['fhPosts24', health.posts_24h], ['fhPosts7', health.posts_7d], ['fhComments', health.comments_7d],
              ['fhAuthors', health.authors_7d], ['fhPending', health.pending_review], ['fhReportsOpen', health.reports_open],
              ['fhReports7', health.reports_7d], ['fhClosed7', health.reports_closed_7d], ['fhRemoved', health.removed_7d],
              ['fhArchiveOpen', health.archive_open], ['fhUnanswered', health.unanswered_7d], ['fhLinks', health.with_link_7d]] as [string, number][])
              .map(([k, n]) => <span key={k} className="chip">{t(k) + ' · '}<b dir="ltr">{n}</b></span>)}
          </div>
          <div className="stack">
            <span className="muted tiny">{t('fhDaily')}</span>
            {health.daily.map((d) => (
              <div key={d.day} className="row between">
                <span className="muted tiny" dir="ltr">{d.day}</span>
                <span className="row"><span className="chip">{t('fhShortPosts') + ' ' + d.posts}</span><span className="chip">{t('fhShortComments') + ' ' + d.comments}</span><span className="chip">{t('fhShortReports') + ' ' + d.reports}</span></span>
              </div>
            ))}
          </div>
          <div className="row wrap">
            <span className="muted tiny">{t('fhReasons')}</span>
            {health.reasons.length ? health.reasons.map((r) => <span key={r.reason} className="chip">{r.reason + ' ' + r.n}</span>) : <span className="muted tiny">{t('fhNone')}</span>}
          </div>
          <div className="row wrap">
            <span className="muted tiny">{t('fhReported')}</span>
            {health.reported.length ? health.reported.map((r) => <span key={r.post} className="chip" dir="ltr">{'#' + r.post + ' ×' + r.n}</span>) : <span className="muted tiny">{t('fhNone')}</span>}
          </div>
        </div>
      ) : null}

      <div className="card stack">
        <div className="row between wrap">
          <b>{t('supArchive')}</b>
          <button type="button" className="btn ghost sm" disabled={busy === 'x'} onClick={() => void exportArchive()}>{t('supExport')}</button>
        </div>
        {archive === null ? <div className="skeleton" /> : null}
        {archive && !archive.length ? <p className="muted tiny">{t('supArchiveNone')}</p> : null}
        {(archive ?? []).map((a) => (
          <div key={a.id} className="story">
            <div className="row between">
              <span className="row"><span className="chip">{t(kindKey(a.kind))}</span><span className="muted tiny" dir="ltr">{'#' + a.target_id}</span></span>
              <span className="muted tiny">{short(a.at, lang)}</span>
            </div>
            <p>{a.body}</p>
            <div className="row between">
              <span className="muted tiny">{a.author ? a.author.name : '—'}</span>
              {a.restored_at ? <span className="chip">{t('supRestored')}</span> : (
                <button type="button" className="btn sm" disabled={busy === 'a' + a.id} onClick={() => void restore(a)}>{t('supRestore')}</button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="card stack">
        <b>{t('supAppeals')}</b>
        {appeals === null ? <div className="skeleton" /> : null}
        {appeals && !appeals.length ? <p className="muted tiny">{t('supAppealsNone')}</p> : null}
        {(appeals ?? []).map((a) => (
          <div key={a.id} className="story">
            <div className="row between">
              <span><b>{a.member.name}</b><span className="muted tiny">{' · ' + t(whatKey(a.what)) + (a.days ? ' ' + a.days + ' ' + t('modDays') : '')}</span></span>
              <span className="muted tiny">{short(a.at, lang)}</span>
            </div>
            <p>{a.body}</p>
            {a.reason ? <p className="muted tiny">{a.reason}</p> : null}
            {a.mine ? <p className="muted tiny">{t('supOwnAction')}</p> : (
              <div className="row wrap">
                <button type="button" className="btn sm" disabled={busy === 'p' + a.id} onClick={() => void decide(a, 'overturned')}>{t('supOverturn')}</button>
                <button type="button" className="btn ghost sm" disabled={busy === 'p' + a.id} onClick={() => void decide(a, 'reduced')}>{t('supReduce')}</button>
                <button type="button" className="btn ghost sm" disabled={busy === 'p' + a.id} onClick={() => void decide(a, 'upheld')}>{t('supUpheld')}</button>
              </div>
            )}
          </div>
        ))}
        {appeals && appeals.length ? <input className="input" value={note} placeholder={t('supNote')} aria-label={t('supNote')} onChange={(e) => setNote(e.target.value)} /> : null}
      </div>

      <div className="card stack">
        <b>{t('supDuplicates')}</b>
        {dups === null ? <div className="skeleton" /> : null}
        {dups && !dups.length ? <p className="muted tiny">{t('supDupNone')}</p> : null}
        {(dups ?? []).map((g) => (
          <div key={g.device} className="story">
            <div className="row between"><span className="muted tiny" dir="ltr">{g.device}</span><span className="chip" dir="ltr">{g.size}</span></div>
            <ul className="plainlist">
              {g.users.map((u) => (
                <li key={u.username} className="row between"><b dir="ltr">{'@' + u.username}</b><span className="muted tiny">{u.name + ' · ' + short(u.seen, lang)}</span></li>
              ))}
            </ul>
            {mf?.device === g.device ? (
              <div className="stack">
                <label className="stack" htmlFor={'mk-' + g.device}>
                  <span className="muted tiny">{t('supMergeKeep')}</span>
                  <select id={'mk-' + g.device} className="input" dir="ltr" value={mf.keep}
                    onChange={(e) => { setMf({ ...mf, keep: e.target.value, confirm: '' }); setMout(null); }}>
                    {g.users.map((u) => <option key={u.username} value={u.username}>{'@' + u.username}</option>)}
                  </select>
                </label>
                <label className="stack" htmlFor={'md-' + g.device}>
                  <span className="muted tiny">{t('supMergeClose')}</span>
                  <select id={'md-' + g.device} className="input" dir="ltr" value={mf.drop}
                    onChange={(e) => { setMf({ ...mf, drop: e.target.value, confirm: '' }); setMout(null); }}>
                    {g.users.filter((u) => u.username !== mf.keep).map((u) => <option key={u.username} value={u.username}>{'@' + u.username}</option>)}
                  </select>
                </label>
                <label className="stack" htmlFor={'mc-' + g.device}>
                  <span className="muted tiny">{t('supMergeConfirm')}</span>
                  <input id={'mc-' + g.device} className="input" dir="ltr" value={mf.confirm} placeholder={mf.drop}
                    onChange={(e) => { setMf({ ...mf, confirm: e.target.value }); setMout(null); }} />
                </label>
                {mout ? (
                  <p className="muted tiny">
                    {mout.state === 'refused'
                      ? t('supMergeRefused').replace('{p}', String(mout.posts ?? 0)).replace('{c}', String(mout.comments ?? 0)).replace('{m}', String(mout.chat ?? 0)).replace('{y}', String((mout.payments ?? 0) + (mout.appeals ?? 0)))
                      : t('supMergeMoved').replace('{x}', String(mout.moved?.xp ?? 0)).replace('{d}', String(mout.moved?.days ?? 0)).replace('{b}', String(mout.moved?.badges ?? 0)).replace('{w}', String(mout.moved?.words ?? 0))}
                  </p>
                ) : null}
                <div className="row wrap">
                  <button type="button" className="btn ghost sm" disabled={mbusy !== ''} onClick={() => void runMerge(true)}>{t('supMergePreview')}</button>
                  <button type="button" className="btn primary sm" disabled={mbusy !== '' || mout?.state !== 'preview'} onClick={() => void runMerge(false)}>{t('supMergeGo')}</button>
                  <button type="button" className="btn ghost sm" disabled={mbusy !== ''} onClick={() => { setMf(null); setMout(null); }}>{t('supMergeCancel')}</button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn ghost sm" onClick={() => openMerge(g)}>{t('supMerge')}</button>
            )}
          </div>
        ))}
      </div>

      <div className="card stack">
        <b>{t('supViewAs')}</b>
        <div className="row">
          <input className="input" value={name} placeholder={t('supViewName')} aria-label={t('supViewName')} onChange={(e) => setName(e.target.value)} />
          <button type="button" className="btn primary" disabled={!name.trim()} onClick={() => void look()}>{t('supViewGo')}</button>
        </div>
        {view ? (
          <div className="stack">
            <p className="small-note">{t('supViewBanner')}</p>
            <div className="card stack">
              <div className="row between"><b>{view.profile.display_name || view.profile.username}</b><span className="chip">{view.profile.level ?? ''}</span></div>
              <div className="row between"><span className="muted tiny">{t('supStanding')}</span><span dir="ltr">{view.standing.warnings + ' / ' + (view.standing.banned_at ? t('modFilterClosed') : view.standing.suspended_until ? t('modSuspend') : t('modStandClean'))}</span></div>
              <div className="row between"><span className="muted tiny">{t('supTrust')}</span><span dir="ltr">{view.trust.points + ' · ' + view.trust.level}</span></div>
              <div className="row between"><span className="muted tiny">{t('supUnread')}</span><span dir="ltr">{view.unread}</span></div>
              <div className="row between"><span className="muted tiny">{t('supCounts')}</span><span dir="ltr">{view.posts + ' / ' + view.comments}</span></div>
            </div>
            <p className="muted tiny">{t('supHidden')}: <span dir="ltr">{view.staff_ui_hidden.join(', ')}</span></p>
          </div>
        ) : null}
      </div>
      <MemberFiles />
      <div className="panelend" />
    </div>
  );
}
