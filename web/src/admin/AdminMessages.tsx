import { useEffect, useState } from 'react';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { useStored } from '../lib/useStored';
import { useI18n } from '../i18n';
import { dateLabel } from '../lib/numbers';

/* الشاشة 7 — الرسائل والإشعارات. إعلانات الموقع، والبريد، والقوالب الآلية الثلاثة، وسجل الإرسال.
   الإرسال لا يخرج من الشاشة، والشاشة تقول ذلك. */

type Tab = 'announce' | 'mail' | 'templates' | 'log';
const TABS: Tab[] = ['announce', 'mail', 'templates', 'log'];

type Sent = { id: string; kind: string; audience: string; at: string; ok: boolean };

export function AdminMessages() {
  const { lang } = useI18n();
  const c = useAdminCopy();
  const d = c.messages;
  const [tab, setTab] = useState<Tab>('announce');
  const [bar, setBar] = useStored('luxa-admin-announce', { on: false, text: '', audience: 'all' });
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('all');
  const [templates, setTemplates] = useState<Record<string, boolean>>({ welcome: true, renew: true, fail: false });
  /* The log is the record of what was sent from this panel: it is kept on the device so a reload does not erase
     the rows the panel says it sent. */
  const [log, setLog] = useStored<Sent[]>('luxa-admin-log', []);

  useEffect(() => {
    document.title = d.title;
  }, [d.title]);

  const send = (kind: string) => {
    setLog((rows) => [
      { id: 's-' + String(Date.now()).slice(-5), kind, audience: d.audiences[audience as 'all'], at: new Date().toISOString().slice(0, 10), ok: true },
      ...rows,
    ]);
  };

  return (
    <AdminShell section="messages" title={d.title}>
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

        {tab === 'announce' && (
          <section className="card flex flex-col gap-2 p-3.5">
            <div className="flex items-center gap-2">
              <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.bar}</b>
              <button
                type="button"
                onClick={() => setBar({ ...bar, on: !bar.on })}
                aria-pressed={bar.on}
                className={
                  'ms-auto h-7 rounded-full border px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                  (bar.on ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line text-ink3')
                }
              >
                {bar.on ? d.barOn : d.barOff}
              </button>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.barText}</span>
              <input
                value={bar.text}
                onChange={(e) => setBar({ ...bar, text: e.target.value })}
                className="h-9 rounded-[8px] border border-line bg-surface2 px-2.5 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none focus:border-gold/60"
              />
            </label>
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.sentNote}</span>
          </section>
        )}

        {tab === 'mail' && (
          <section className="card flex flex-col gap-2 p-3.5">
            <label className="flex flex-col gap-1">
              <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.audience}</span>
              <div className="flex flex-wrap gap-1">
                {(['all', 'active', 'new'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setAudience(k)}
                    aria-pressed={audience === k}
                    className={
                      'min-h-7 hit44 rounded-full border px-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                      (audience === k ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line text-ink3')
                    }
                  >
                    {d.audiences[k]}
                  </button>
                ))}
              </div>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.subject}</span>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="h-9 rounded-[8px] border border-line bg-surface2 px-2.5 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none focus:border-gold/60"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.body}</span>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={4}
                className="w-full resize-y rounded-[9px] border border-line bg-surface2 p-2.5 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.85] text-ink outline-none focus:border-gold/60"
              />
            </label>
            <button
              type="button"
              onClick={() => send(d.tabs.mail)}
              className="h-9 w-fit rounded-[8px] bg-goldgrad px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk"
            >
              {d.send}
            </button>
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.sentNote}</span>
          </section>
        )}

        {tab === 'templates' && (
          <section className="card flex flex-col gap-1.5 p-3.5">
            {(['welcome', 'renew', 'fail'] as const).map((k) => (
              <div key={k} className="flex items-center gap-2 border-b border-line py-2 last:border-0">
                <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{d.templatesRows[k]}</span>
                <button
                  type="button"
                  onClick={() => setTemplates((t) => ({ ...t, [k]: !t[k] }))}
                  aria-pressed={templates[k]}
                  className={
                    'h-7 rounded-full border px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                    (templates[k] ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line text-ink3')
                  }
                >
                  {templates[k] ? d.templateState.on : d.templateState.off}
                </button>
              </div>
            ))}
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.mock}</span>
          </section>
        )}

        {tab === 'log' && (
          log.length === 0 ? (
            <p className="card m-0 py-10 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.logEmpty}</p>
          ) : (
            <>
              {/* One row per send. On a phone each send is a card, so no column has to squeeze a word or spill a
                  sentence into its neighbour; the four-column table stays for the wide screen. */}
              <div className="card p-0 lg:hidden">
                <ul className="m-0 list-none p-0">
                  {log.map((row) => (
                    <li key={row.id} className="flex items-center gap-2 border-b border-line px-3 py-2.5 last:border-0">
                      <span className="flex min-w-0 flex-col">
                        <b className="truncate text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{row.kind}</b>
                        <span className="truncate text-[calc(10px*var(--ui-scale,1))] text-ink3">{row.audience}</span>
                      </span>
                      <span className="ms-auto flex flex-none items-center gap-2">
                        <span className="flex-none text-[calc(10px*var(--ui-scale,1))] text-ink3">{dateLabel(row.at, lang)}</span>
                        <span
                          className={
                            'rounded-full border px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
                            (row.ok === false ? 'border-danger/50 text-danger' : 'border-gold/50 text-goldBright')
                          }
                        >
                          {row.ok === false ? d.logState.fail : d.logState.ok}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="card hidden overflow-hidden p-0 lg:block">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                      <th className="whitespace-nowrap p-2 text-start font-semibold">{d.logCols.kind}</th>
                      <th className="whitespace-nowrap p-2 text-start font-semibold">{d.logCols.audience}</th>
                      <th className="whitespace-nowrap p-2 text-start font-semibold">{d.logCols.at}</th>
                      <th className="whitespace-nowrap p-2 text-start font-semibold">{d.logCols.state}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {log.map((row) => (
                      <tr key={row.id} className="border-b border-line last:border-0">
                        <td className="whitespace-nowrap p-2 text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{row.kind}</td>
                        <td className="whitespace-nowrap p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{row.audience}</td>
                        <td className="whitespace-nowrap p-2 text-[calc(10px*var(--ui-scale,1))] text-ink3">{dateLabel(row.at, lang)}</td>
                        <td className="whitespace-nowrap p-2 text-[calc(10px*var(--ui-scale,1))] font-semibold">
                          <span className={row.ok === false ? 'text-danger' : 'text-goldBright'}>{row.ok === false ? d.logState.fail : d.logState.ok}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}
      </div>
    </AdminShell>
  );
}
