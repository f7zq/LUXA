import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DisabledNote } from '../ui/DisabledNote';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { useI18n } from '../i18n';
import { dateTimeLabel } from '../lib/numbers';
import { adminData } from './api';
import { newReplyId, newTicketId, nowClock, nowStamp, useAdminTickets, type AdminTicket } from './local';

/* الشاشة 8 — الدعم. صندوق التذاكر شغال على التخزين المحلي: تفتح تذكرة، ترد عليها، تقفلها، وكل ده بيفضل بعد
   الريلود. مفيش خادم، فالتذاكر بتاعة هذا المتصفح وحده، والشاشة بتقول ده صريح تحت الصندوق. */

type Tab = 'tickets' | 'replies' | 'articles';
const TABS: Tab[] = ['tickets', 'replies', 'articles'];

export function AdminSupport() {
  const c = useAdminCopy();
  const { lang } = useI18n();
  const d = c.support;
  const [tab, setTab] = useState<Tab>('tickets');
  const [tickets, setTickets] = useAdminTickets();
  const canned = adminData.canned();
  const articles = adminData.articles();
  /* البطاقة في الرئيسية تفتح القائمة مفلترة، فالحالة تُقرأ من العنوان قبل الاختيار اليدوي. */
  const [params] = useSearchParams();
  const [state, setState] = useState<AdminTicket['state'] | 'all'>(() => {
    const asked = params.get('state');
    return asked === 'new' || asked === 'open' || asked === 'waiting' || asked === 'closed' ? asked : 'all';
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [who, setWho] = useState('');
  const [priority, setPriority] = useState<AdminTicket['priority']>('normal');
  const [reply, setReply] = useState('');
  const [msg, setMsg] = useState('');

  const open = tickets.find((t) => t.id === openId) ?? null;
  const list = tickets.filter((t) => state === 'all' || t.state === state);

  const create = () => {
    const title = subject.trim();
    if (!title) {
      setMsg(d.needSubject);
      return;
    }
    const ticket: AdminTicket = {
      id: newTicketId(tickets),
      user: who.trim() || d.anonUser,
      subject: title,
      priority,
      state: 'new',
      at: nowStamp(),
      replies: [],
    };
    setTickets([ticket, ...tickets]);
    setSubject('');
    setWho('');
    setPriority('normal');
    setState('all');
    setOpenId(ticket.id);
    setMsg(d.created);
  };

  const send = () => {
    if (!open) return;
    const text = reply.trim();
    if (!text) return;
    setTickets(
      tickets.map((t) =>
        t.id === open.id
          ? { ...t, state: 'waiting', replies: [...t.replies, { id: newReplyId(), by: d.you, at: nowStamp() + ' ' + nowClock(), text }] }
          : t,
      ),
    );
    setReply('');
    setMsg(d.sent);
  };

  const closeTicket = () => {
    if (!open) return;
    setTickets(tickets.map((t) => (t.id === open.id ? { ...t, state: 'closed' } : t)));
    setMsg(d.closedTicket);
  };

  return (
    <AdminShell section="support" title={d.title}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{d.lead}</p>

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

        {tab === 'tickets' && (
          <>
            {open ? (
              <section className="card flex flex-col gap-2.5 p-3.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{open.subject}</b>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">
                      <span dir="ltr" className="font-en">{open.id}</span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr" className="font-en">{'#TK-' + open.id.replace(/^k-/, '')}</span>
                      <span aria-hidden="true">·</span>
                      <span>{d.priorities[open.priority]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{d.states[open.state]}</span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr" className="font-en">{open.at}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenId(null);
                      setReply('');
                    }}
                    className="h-8 flex-none rounded-full border border-line bg-surface2 px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2"
                  >
                    {d.back}
                  </button>
                </div>

                <div className="flex flex-col gap-2 rounded-[9px] border border-line bg-surface2 p-2.5">
                  <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3">{d.thread}</span>
                  {open.replies.length === 0 ? (
                    <p className="m-0 text-[calc(11px*var(--ui-scale,1))] text-ink3">{d.noReplies}</p>
                  ) : (
                    <ul className="m-0 flex list-none flex-col gap-2 p-0">
                      {open.replies.map((r) => (
                        <li key={r.id} className="rounded-[8px] border border-line bg-surface p-2">
                          <span className="flex items-center gap-2 text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                            <b className="font-semibold text-goldBright">{r.by}</b>
                            <span dir="ltr" className="font-en">{dateTimeLabel(r.at, lang)}</span>
                          </span>
                          <span className="mt-1 block text-[calc(11.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">{r.text}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.replyBox}</span>
                  <textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    rows={3}
                    aria-label={d.replyBox}
                    className="w-full resize-y rounded-[9px] border border-line bg-surface2 p-2.5 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.85] text-ink outline-none focus:border-gold/60"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={send}
                    disabled={reply.trim().length === 0}
                    className="h-9 rounded-[9px] bg-goldgrad px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:border disabled:border-line disabled:bg-surface3 disabled:text-ink3 disabled:shadow-none"
                  >
                    {d.send}
                  </button>
                  <button
                    type="button"
                    onClick={closeTicket}
                    disabled={open.state === 'closed'}
                    className="h-9 rounded-[9px] border border-line bg-surface2 px-4 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2 disabled:cursor-not-allowed disabled:bg-surface3 disabled:text-ink3"
                  >
                    {d.closeTicket}
                  </button>
                </div>
              </section>
            ) : (
              <>
                <section className="card flex flex-col gap-2 p-3.5">
                  <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.newTitle}</b>
                  <label className="flex flex-col gap-1">
                    <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.subject}</span>
                    <input
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={d.subjectPh}
                      className="h-10 w-full rounded-[9px] border border-line bg-surface2 px-3 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3 focus:border-gold/60"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.userName}</span>
                    <input
                      value={who}
                      onChange={(e) => setWho(e.target.value)}
                      placeholder={d.userNamePh}
                      className="h-10 w-full rounded-[9px] border border-line bg-surface2 px-3 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3 focus:border-gold/60"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.priorityLabel}</span>
                    {(['low', 'normal', 'high'] as AdminTicket['priority'][]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        aria-pressed={priority === p}
                        className={
                          'min-h-7 hit44 rounded-full border px-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                          (priority === p ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line text-ink3')
                        }
                      >
                        {d.priorities[p]}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={create}
                    disabled={subject.trim().length === 0}
                    className="h-9 rounded-[9px] bg-goldgrad px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:border disabled:border-line disabled:bg-surface3 disabled:text-ink3 disabled:shadow-none"
                  >
                    {d.create}
                  </button>
                  {subject.trim().length === 0 ? <DisabledNote text={d.subjectNote} /> : null}
                </section>

                <div className="flex flex-wrap items-center gap-1">
                  {(['all', 'new', 'open', 'waiting', 'closed'] as (AdminTicket['state'] | 'all')[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setState(s)}
                      aria-pressed={state === s}
                      className={
                        'min-h-7 hit44 rounded-full border px-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                        (state === s ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line text-ink3')
                      }
                    >
                      {s === 'all' ? d.all : d.states[s]}
                    </button>
                  ))}
                </div>

                {tickets.length === 0 ? (
                  <p className="card m-0 py-10 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.emptyFirst}</p>
                ) : list.length === 0 ? (
                  <p className="card m-0 py-10 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.empty}</p>
                ) : (
                  <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                    {list.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenId(t.id);
                            setReply('');
                            setMsg('');
                          }}
                          className="card flex w-full flex-col gap-1 p-2.5 text-start"
                        >
                          <span className="flex items-center gap-2">
                            <b className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink">{t.subject}</b>
                            <span className="whitespace-nowrap rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] text-ink2">
                              {d.states[t.state]}
                            </span>
                          </span>
                          <span className="flex flex-wrap items-center gap-x-2 text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                            <span dir="ltr" className="font-en">{t.id}</span>
                            <span aria-hidden="true">·</span>
                            <span dir="ltr" className="font-en">{'#TK-' + t.id.replace(/^k-/, '')}</span>
                            <span aria-hidden="true">·</span>
                            <span>{d.priorities[t.priority]}</span>
                            <span aria-hidden="true">·</span>
                            <span dir="ltr" className="font-en">{t.at}</span>
                            {t.replies.length > 0 ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{t.replies.length}</span>
                              </>
                            ) : null}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.localOnly}</span>
              </>
            )}
            {msg ? (
              <span role="status" className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                {msg}
              </span>
            ) : null}
          </>
        )}

        {tab === 'replies' && (
          <section className="card flex flex-col gap-2 p-3.5">
            <div className="flex flex-wrap gap-1.5">
              {canned.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setReply((x) => (x ? x + ' ' + r.text : r.text));
                    if (!open && tickets.length > 0) setOpenId(tickets[0].id);
                    setTab('tickets');
                  }}
                  className="rounded-full border border-gold/45 bg-surface2 px-2.5 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
                >
                  {r.label}
                </button>
              ))}
            </div>
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.repliesNote}</span>
          </section>
        )}

        {tab === 'articles' && (
          <section className="card flex flex-col gap-1.5 p-3.5">
            <ul className="m-0 flex list-none flex-col p-0">
              {articles.map((a) => (
                <li key={a.id} className="flex items-center gap-2 border-b border-line py-2 last:border-0">
                  <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{a.title}</span>
                  <span className="rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                    {a.state === 'published' ? c.content.states.published : c.content.states.draft}
                  </span>
                </li>
              ))}
            </ul>
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.articlesNote}</span>
          </section>
        )}
      </div>
    </AdminShell>
  );
}
