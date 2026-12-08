import { useEffect, useState } from 'react';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { adminApi, adminData, type CannedReply, type HelpArticle, type Ticket } from './api';

/* الشاشة 8 — الدعم. صندوق التذاكر، والردود الجاهزة، ومقالات مركز المساعدة. */

type Tab = 'tickets' | 'replies' | 'articles';
const TABS: Tab[] = ['tickets', 'replies', 'articles'];

export function AdminSupport() {
  const c = useAdminCopy();
  const d = c.support;
  const [tab, setTab] = useState<Tab>('tickets');
  const [tickets, setTickets] = useState<Ticket[] | null>(() => adminData.tickets());
  const [canned, setCanned] = useState<CannedReply[]>(() => adminData.canned());
  const [articles, setArticles] = useState<HelpArticle[]>(() => adminData.articles());
  const [state, setState] = useState<Ticket['state'] | 'all'>('all');
  const [reply, setReply] = useState('');

  useEffect(() => {
    let alive = true;
    void Promise.all([adminApi.tickets(), adminApi.canned(), adminApi.articles()]).then(([t, r, a]) => {
      if (!alive) return;
      setTickets(t);
      setCanned(r);
      setArticles(a);
    });
    return () => {
      alive = false;
    };
  }, []);

  const list = (tickets ?? []).filter((t) => state === 'all' || t.state === state);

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

        {tickets === null ? (
          <div className="card flex flex-col gap-2 p-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-[7px] bg-surface2" aria-hidden="true" />
            ))}
          </div>
        ) : (
          <>
            {tab === 'tickets' && (
              <>
                <div className="flex flex-wrap items-center gap-1">
                  {(['all', 'new', 'open', 'waiting', 'closed'] as (Ticket['state'] | 'all')[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setState(s)}
                      aria-pressed={state === s}
                      className={
                        'min-h-7 rounded-full border px-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                        (state === s ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line text-ink3')
                      }
                    >
                      {s === 'all' ? d.all : d.states[s]}
                    </button>
                  ))}
                </div>
                {list.length === 0 ? (
                  <p className="card m-0 py-10 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.empty}</p>
                ) : (
                  <div className="card overflow-hidden p-0">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                          <th className="whitespace-nowrap p-2 text-start font-semibold">{d.cols.id}</th>
                          <th className="p-2 text-start font-semibold">{d.cols.subject}</th>
                          <th className="hidden p-2 text-start font-semibold sm:table-cell">{d.cols.user}</th>
                          <th className="whitespace-nowrap p-2 text-start font-semibold">{d.cols.priority}</th>
                          <th className="whitespace-nowrap p-2 text-start font-semibold">{d.cols.state}</th>
                          <th className="hidden p-2 text-start font-semibold sm:table-cell">{d.cols.at}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((t) => (
                          <tr key={t.id} className="border-b border-line last:border-0">
                            <td dir="ltr" className="whitespace-nowrap p-2 font-en text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{t.id}</td>
                            <td className="max-w-[220px] truncate p-2 text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{t.subject}</td>
                            <td className="hidden p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3 sm:table-cell">{t.user}</td>
                            <td className="whitespace-nowrap p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.priorities[t.priority]}</td>
                            <td className="p-2">
                              <span className="whitespace-nowrap rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] text-ink2">
                                {d.states[t.state]}
                              </span>
                            </td>
                            <td dir="ltr" className="hidden p-2 font-en text-[calc(10px*var(--ui-scale,1))] text-ink3 sm:table-cell">{t.at}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {tab === 'replies' && (
              <section className="card flex flex-col gap-2 p-3.5">
                <div className="flex flex-wrap gap-1.5">
                  {canned.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setReply((x) => (x ? x + ' ' + r.text : r.text))}
                      className="rounded-full border border-gold/45 bg-surface2 px-2.5 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                <textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  rows={4}
                  aria-label={d.reply}
                  className="w-full resize-y rounded-[9px] border border-line bg-surface2 p-2.5 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.85] text-ink outline-none focus:border-gold/60"
                />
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
          </>
        )}
      </div>
    </AdminShell>
  );
}
