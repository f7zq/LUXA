import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { useI18n } from '../i18n';
import { dateTimeLabel } from '../lib/numbers';
import { adminApi, adminData, type Banned, type Post, type QueueItem, type Section as ForumSection } from './api';

/* الشاشة 4 — المجتمع والإشراف. طابور مراجعة واحد في المقدمة، وحوله المنشورات والأقسام والمحظورون والقواعد.
   كل زر هنا يغيّر الشاشة فقط، والطابور يقول ذلك في سطر واحد. */

type Tab = 'queue' | 'posts' | 'sections' | 'banned' | 'rules';
const TABS: Tab[] = ['queue', 'posts', 'sections', 'banned', 'rules'];

export function AdminCommunity() {
  const c = useAdminCopy();
  const { lang } = useI18n();
  const d = c.community;
  const tr = (v: string) => (c.content.sample as Record<string, string>)[v] ?? v;
  const [tab, setTab] = useState<Tab>('queue');
  const [queue, setQueue] = useState<QueueItem[] | null>(() => adminData.queue());
  const [sections, setSections] = useState<ForumSection[]>(() => adminData.sections());
  const [banned, setBanned] = useState<Banned[]>(() => adminData.banned());
  const [words, setWords] = useState<string[]>(() => adminData.blockedWords());
  const [posts, setPosts] = useState<Post[]>(() => adminData.posts());
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<string[]>([]);

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([adminApi.queue(), adminApi.sections(), adminApi.banned(), adminApi.blockedWords(), adminApi.posts()])
      .then(([q, s, b, w, ps]) => {
        setQueue(q);
        setSections(s);
        setBanned(b);
        setWords(w);
        setPosts(ps);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);

  const act = (id: string) => {
    setQueue((q) => (q ? q.filter((x) => x.id !== id) : q));
    setDone((x) => [...x, id]);
  };

  return (
    <AdminShell section="community" title={d.title}>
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

        {failed ? (
          <div className="card flex flex-col items-center gap-2 p-6">
            <span className="text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{c.content.error}</span>
            <button type="button" onClick={load} className="h-9 rounded-[8px] border border-gold/45 bg-surface2 px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright">
              {c.content.retry}
            </button>
          </div>
        ) : queue === null ? (
          <div className="card flex flex-col gap-2 p-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-[7px] bg-surface2" aria-hidden="true" />
            ))}
          </div>
        ) : (
          <>
            {tab === 'queue' && (
              <>
                {queue.length === 0 ? (
                  <p className="card m-0 py-10 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.queueEmpty}</p>
                ) : (
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {queue.map((item) => (
                      <li key={item.id} className="card flex flex-col gap-2 p-3">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <b dir="ltr" className="block truncate font-en text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{'#RP-' + item.id.replace(/^q-/, '')}</b>
                            <span className="block text-[calc(11px*var(--ui-scale,1))] leading-[1.85] text-ink2">{tr(item.body)}</span>
                          </div>
                          <span className="flex-none rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                            {d.reports} {item.reports}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full border border-danger/45 px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] text-danger">
                            {d.reason}: {tr(item.reason)}
                          </span>
                          <button type="button" onClick={() => act(item.id)} aria-label={d.keep + ': ' + '#RP-' + item.id.replace(/^q-/, '')} className="ms-auto h-7 rounded-[7px] border border-line px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">
                            {d.keep}
                          </button>
                          <button type="button" onClick={() => act(item.id)} aria-label={d.remove + ': ' + '#RP-' + item.id.replace(/^q-/, '')} className="h-7 rounded-[7px] border border-danger/45 px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-danger">
                            {d.remove}
                          </button>
                          <button type="button" onClick={() => act(item.id)} aria-label={d.warn + ': ' + '#RP-' + item.id.replace(/^q-/, '')} className="h-7 rounded-[7px] border border-line px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">
                            {d.warn}
                          </button>
                          <button type="button" onClick={() => act(item.id)} aria-label={d.ban + ': ' + '#RP-' + item.id.replace(/^q-/, '')} className="h-7 rounded-[7px] border border-line px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">
                            {d.ban}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {done.length > 0 ? (
                  <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{done.length + ' · ' + d.queueNote}</p>
                ) : (
                  <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.queueNote}</p>
                )}
              </>
            )}

            {tab === 'posts' && (
              <div className="card overflow-hidden p-0">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                      <th className="p-2 text-start font-semibold">{d.postsCols.author}</th>
                      <th className="p-2 text-start font-semibold">{d.postsCols.body}</th>
                      <th className="hidden p-2 text-start font-semibold sm:table-cell">{d.postsCols.section}</th>
                      <th className="hidden p-2 text-start font-semibold sm:table-cell">{d.postsCols.at}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {posts.map((row) => (
                      <tr key={row.id} className="border-b border-line last:border-0">
                        <td dir="ltr" className="max-w-[140px] truncate p-2 font-en text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{'#PS-' + row.id.replace(/^p-/, '')}</td>
                        <td className="p-2 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink2">{row.body}</td>
                        <td className="hidden p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3 sm:table-cell">{row.section}</td>
                        <td dir="ltr" className="hidden p-2 font-en text-[calc(10px*var(--ui-scale,1))] text-ink3 sm:table-cell">{dateTimeLabel(row.at, lang)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'sections' && (
              <div className="card overflow-hidden p-0">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                      <th className="p-2 text-start font-semibold">{d.sectionsCols.name}</th>
                      <th className="p-2 text-start font-semibold">{d.sectionsCols.posts}</th>
                      <th className="p-2 text-start font-semibold">{d.sectionsCols.state}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sections.map((row) => (
                      <tr key={row.id} className="border-b border-line last:border-0">
                        <td className="p-2 text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{row.name}</td>
                        <td className="p-2 font-en text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{row.posts}</td>
                        <td className="p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.sectionState[row.state]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'banned' && (
              banned.length === 0 ? (
                <p className="card m-0 py-10 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.bannedEmpty}</p>
              ) : (
                <div className="card overflow-hidden p-0">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                        <th className="p-2 text-start font-semibold">{d.bannedCols.name}</th>
                        <th className="p-2 text-start font-semibold">{d.bannedCols.until}</th>
                        <th className="p-2 text-start font-semibold">{d.bannedCols.reason}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {banned.map((row) => (
                        <tr key={row.id} className="border-b border-line last:border-0">
                          <td dir="ltr" className="p-2 font-en text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{'#BN-' + row.id.replace(/^b-/, '')}</td>
                          <td dir="ltr" className="p-2 font-en text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{row.until}</td>
                          <td className="p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{row.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}

            {tab === 'rules' && (
              <div className="flex flex-col gap-2">
                <section className="card flex flex-col gap-2 p-3.5">
                  <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.words}</b>
                  <div className="flex flex-wrap gap-1.5">
                    {words.map((w) => (
                      <span key={w} className="rounded-full border border-line bg-surface2 px-2.5 py-1 text-[calc(10.5px*var(--ui-scale,1))] text-ink2">
                        {w}
                      </span>
                    ))}
                  </div>
                  <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.wordsNote}</span>
                </section>
                <section className="card flex flex-col gap-1.5 p-3.5">
                  <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.limits}</b>
                  <ul className="m-0 flex list-none flex-col p-0">
                    {(['links', 'slow', 'approve'] as const).map((k) => (
                      <li key={k} className="flex items-center gap-2 border-b border-line py-2 last:border-0">
                        <span className="min-w-0 flex-1 truncate text-[calc(11px*var(--ui-scale,1))] text-ink2">{d.limitsRows[k]}</span>
                        <span className="rounded-full border border-gold/45 px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                          {d.on}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            )}
          </>
        )}
      </div>
    </AdminShell>
  );
}
