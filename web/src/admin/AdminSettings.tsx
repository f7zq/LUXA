import { useEffect, useState } from 'react';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { adminApi, adminData, type AuditEntry } from './api';
import { useStored } from '../lib/useStored';

/* الشاشة 9 — الإعدادات. ثمانية تبويبات، آخرها سجل التدقيق للقراءة فقط.
   كل ما هنا للعرض والتحرير على الشاشة، ولا شيء يُفرَض من الواجهة. */

type Tab = 'general' | 'signup' | 'pages' | 'seo' | 'integrations' | 'roles' | 'security' | 'audit';
const TABS: Tab[] = ['general', 'signup', 'pages', 'seo', 'integrations', 'roles', 'security', 'audit'];
const ROLES = ['owner', 'admin', 'editor', 'moderator'] as const;
const PERMS = ['view', 'create', 'edit', 'remove', 'publish'] as const;

const visitorTz = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
  } catch {
    return 'Africa/Cairo';
  }
})();

export function AdminSettings() {
  const c = useAdminCopy();
  const d = c.settings;
  const [tab, setTab] = useState<Tab>('general');
  const [audit, setAudit] = useState<AuditEntry[] | null>(() => adminData.audit());
  const [flags, setFlags] = useStored('luxa-admin-flags', {
    verify: true,
    terms: true,
    twofa: true,
    limit: true,
    ip: false,
    maintenance: false,
  });

  useEffect(() => {
    let alive = true;
    void adminApi.audit().then((rows) => {
      if (alive) setAudit(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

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

  const toggleRow = (key: keyof typeof flags, label: string) => (
    <div key={key} className="flex items-center gap-2 border-b border-line py-2 last:border-0">
      <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{label}</span>
      <button
        type="button"
        onClick={() => setFlags({ ...flags, [key]: !flags[key] })}
        aria-pressed={flags[key]}
        className={
          'h-7 rounded-full border px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
          (flags[key] ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line text-ink3')
        }
      >
        {flags[key] ? d.securityValues.on : d.securityValues.off}
      </button>
    </div>
  );

  return (
    <AdminShell section="settings" title={d.title}>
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

        {tab === 'general' && (
          <section className="card p-3.5">
            {rows([
              { k: d.generalRows.name, v: 'Kalimira' },
              { k: d.generalRows.lang, v: 'العربية' },
              { k: d.generalRows.tz, v: visitorTz },
              { k: d.generalRows.contact, v: 'support@kalimira.example' },
            ])}
          </section>
        )}

        {tab === 'signup' && (
          <section className="card flex flex-col p-3.5">
            {rows([{ k: d.signupRows.mode, v: d.signupValues.open }])}
            {toggleRow('verify', d.signupRows.verify)}
            {toggleRow('terms', d.signupRows.terms)}
          </section>
        )}

        {tab === 'pages' && (
          <section className="card p-3.5">
            {rows([
              { k: d.pagesRows.about, v: '—' },
              { k: d.pagesRows.terms, v: '—' },
              { k: d.pagesRows.privacy, v: '—' },
              { k: d.pagesRows.faq, v: '—' },
            ])}
          </section>
        )}

        {tab === 'seo' && (
          <section className="card p-3.5">
            {rows([
              { k: d.seoRows.title, v: 'Kalimira' },
              { k: d.seoRows.desc, v: '—' },
              { k: d.seoRows.share, v: '—' },
            ])}
          </section>
        )}

        {tab === 'integrations' && (
          <section className="card p-3.5">
            {rows([
              { k: d.integRows.pay, v: d.integValues.wallet },
              { k: d.integRows.mail, v: d.integValues.none },
              { k: d.integRows.analytics, v: d.integValues.none },
              { k: d.integRows.storage, v: d.integValues.none },
            ])}
          </section>
        )}

        {tab === 'roles' && (
          <section className="card flex flex-col gap-2 p-3.5">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                    <th className="p-2 text-start font-semibold">{d.rolesCols.role}</th>
                    {PERMS.map((p) => (
                      <th key={p} className="p-2 text-center font-semibold">
                        {d.rolesCols[p]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ROLES.map((role) => (
                    <tr key={role} className="border-b border-line last:border-0">
                      <td className="p-2 text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{c.users.roles[role]}</td>
                      {PERMS.map((p) => (
                        <td key={p} className="p-2 text-center">
                          <span
                            className={
                              'inline-block h-2 w-2 rounded-full ' +
                              (role === 'owner' || (role === 'admin' && p !== 'remove') || (role === 'editor' && (p === 'view' || p === 'edit' || p === 'create')) || (role === 'moderator' && (p === 'view' || p === 'edit'))
                                ? 'bg-goldBright'
                                : 'bg-line')
                            }
                            aria-hidden="true"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.rolesNote}</span>
          </section>
        )}

        {tab === 'security' && (
          <section className="card flex flex-col p-3.5">
            {toggleRow('twofa', d.securityRows.twofa)}
            {rows([
              { k: d.securityRows.sessions, v: d.securityValues.none },
              { k: d.securityRows.limit, v: d.securityValues.on },
            ])}
            {toggleRow('ip', d.securityRows.ip)}
          </section>
        )}

        {tab === 'audit' && (
          <section className="card flex flex-col gap-2 p-3.5">
            {audit === null ? (
              <div className="h-9 animate-pulse rounded-[7px] bg-surface2" aria-hidden="true" />
            ) : audit.length === 0 ? (
              <p className="m-0 text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.empty}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                      <th className="p-2 text-start font-semibold">{d.auditCols.actor}</th>
                      <th className="p-2 text-start font-semibold">{d.auditCols.action}</th>
                      <th className="p-2 text-start font-semibold">{d.auditCols.target}</th>
                      <th className="p-2 text-start font-semibold">{d.auditCols.at}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit.map((row) => (
                      <tr key={row.id} className="border-b border-line last:border-0">
                        <td className="p-2 text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{row.actor}</td>
                        <td className="p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{row.action}</td>
                        <td className="p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{row.target}</td>
                        <td dir="ltr" className="p-2 font-en text-[calc(10px*var(--ui-scale,1))] text-ink3">{row.at}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.auditNote}</span>
          </section>
        )}

        {tab === 'general' || tab === 'security' ? (
          <section className="card flex flex-col gap-1.5 p-3.5">
            {toggleRow('maintenance', d.maintenance)}
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.maintenanceNote}</span>
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.saved}</span>
          </section>
        ) : null}
      </div>
    </AdminShell>
  );
}
