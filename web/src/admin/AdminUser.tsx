import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { adminApi, type AdminUser as User, type Lesson, type QueueItem, type Subscriber } from './api';
import { useAdminNotes } from './local';

/* ملف المستخدم — خمسة تبويبات: نظرة عامة، التقدّم، الاشتراك، النشاط في المجتمع، وملاحظات داخلية.
   كل ما على الشاشة يصل من طبقة الخدمات، والملاحظة الداخلية تُحفظ على هذا المتصفح بزر «حفظ الملاحظة». */

type Tab = 'overview' | 'learning' | 'subscription' | 'community' | 'notes';
const TABS: Tab[] = ['overview', 'learning', 'subscription', 'community', 'notes'];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export function AdminUser() {
  const c = useAdminCopy();
  const d = c.user;
  const { id = '' } = useParams();
  const [user, setUser] = useState<User | null | 'missing'>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [sub, setSub] = useState<Subscriber | null>(null);
  const [reports, setReports] = useState<QueueItem[]>([]);
  const [tab, setTab] = useState<Tab>('overview');
  const [notes, setNotes] = useAdminNotes();
  const [note, setNote] = useState<string>(() => notes[id] ?? '');
  const [noteMsg, setNoteMsg] = useState('');

  useEffect(() => {
    let alive = true;
    void adminApi.user(id).then(async (u) => {
      if (!alive) return;
      if (!u) {
        setUser('missing');
        return;
      }
      setUser(u);
      const [ls, sb, rp] = await Promise.all([adminApi.lessons(), adminApi.subscriberOf(u.name), adminApi.reportsBy(u.name)]);
      if (!alive) return;
      setLessons(ls);
      setSub(sb);
      setReports(rp);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  const title = user && user !== 'missing' ? user.name : d.backList;

  const rows = (items: { k: string; v: string }[]) => (
    <ul className="m-0 flex list-none flex-col p-0">
      {items.map((row) => (
        <li key={row.k} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
          <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{row.k}</span>
          <b className="ms-auto min-w-0 truncate text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{row.v}</b>
        </li>
      ))}
    </ul>
  );

  return (
    <AdminShell section="users" title={title}>
      <div className="flex flex-col gap-3">
        <Link to="/admin/users" className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright no-underline">
          {d.backList}
        </Link>

        {user === null ? (
          <div className="card h-[180px] animate-pulse" aria-hidden="true" />
        ) : user === 'missing' ? (
          <p className="card m-0 py-10 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.missing}</p>
        ) : (
          <>
            <div className="flex gap-1 overflow-x-auto rounded-[9px] border border-line bg-surface2 p-1">
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  aria-pressed={tab === t}
                  className={
                    'min-h-8 flex-none whitespace-nowrap rounded-[7px] px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                    (tab === t ? 'bg-surface text-goldBright' : 'text-ink3')
                  }
                >
                  {d.tabs[t]}
                </button>
              ))}
            </div>

            {tab === 'overview' ? (
              <section className="card p-3.5">
                {rows([
                  { k: d.fields.email, v: user.email },
                  { k: d.fields.role, v: c.users.roles[user.role] },
                  { k: d.fields.plan, v: c.users.plans[user.plan] },
                  { k: d.fields.state, v: c.users.states[user.state] },
                  { k: d.fields.joined, v: user.joinedAt },
                  { k: d.fields.lastSeen, v: user.lastSeenAt },
                  { k: d.fields.lessons, v: String(user.lessonsDone) },
                ])}
              </section>
            ) : null}

            {tab === 'learning' ? (
              <section className="card flex flex-col gap-2.5 p-3.5">
                <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">
                  {fill(d.lessonsOf, { done: user.lessonsDone, total: 36 })}
                </b>
                <span className="h-2 overflow-hidden rounded-full bg-surface2">
                  <span
                    className="block h-full rounded-full bg-goldgrad"
                    style={{ width: Math.min(100, Math.round((user.lessonsDone / 36) * 100)) + '%' }}
                  />
                </span>
                <ul className="m-0 flex list-none flex-col p-0">
                  {lessons.map((l) => (
                    <li key={l.id} className="flex items-center gap-2 border-b border-line py-2 last:border-0">
                      <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{l.title}</span>
                      <span className="flex-none rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                        {d.lessonStates[l.state]}
                      </span>
                    </li>
                  ))}
                </ul>
                <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.lessonsNote}</span>
              </section>
            ) : null}

            {tab === 'subscription' ? (
              <section className="card p-3.5">
                {sub === null ? (
                  <p className="m-0 text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.noSub}</p>
                ) : (
                  rows([
                    { k: d.subRows.plan, v: c.users.plans[sub.plan] },
                    { k: d.subRows.state, v: d.subStates[sub.state] },
                    { k: d.subRows.renews, v: sub.renewsAt },
                    { k: d.subRows.method, v: sub.method },
                  ])
                )}
              </section>
            ) : null}

            {tab === 'community' ? (
              <section className="card flex flex-col gap-2 p-3.5">
                <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.reportsTitle}</b>
                {reports.length === 0 ? (
                  <p className="m-0 text-[calc(11px*var(--ui-scale,1))] text-ink3">{d.noReports}</p>
                ) : (
                  <ul className="m-0 flex list-none flex-col p-0">
                    {reports.map((r) => (
                      <li key={r.id} className="flex flex-col gap-0.5 border-b border-line py-2 last:border-0">
                        <span className="text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{r.body}</span>
                        <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">
                          {r.reason} · {r.reports}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null}

            {tab === 'notes' ? (
              <section className="card flex flex-col gap-2 p-3.5">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.noteLabel}</span>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={4}
                    className="w-full resize-y rounded-[9px] border border-line bg-surface2 p-2.5 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.8] text-ink outline-none focus:border-gold/60"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNotes({ ...notes, [id]: note.trim() });
                      setNoteMsg(c.support.noteSaved);
                    }}
                    disabled={note.trim() === (notes[id] ?? '')}
                    className="h-9 rounded-[9px] bg-goldgrad px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:border disabled:border-line disabled:bg-surface3 disabled:text-ink3 disabled:shadow-none"
                  >
                    {c.support.saveNote}
                  </button>
                  {noteMsg ? (
                    <span role="status" className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                      {noteMsg}
                    </span>
                  ) : null}
                </div>
                <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.noteSave}</span>
              </section>
            ) : null}
          </>
        )}
      </div>
    </AdminShell>
  );
}
