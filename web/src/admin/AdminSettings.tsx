import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { useI18n } from '../i18n';
import { dateTimeLabel } from '../lib/numbers';
import { adminApi, adminData, type AuditEntry } from './api';
import { useStored } from '../lib/useStored';

/* الشاشة 9 — الإعدادات. ثمانية تبويبات، آخرها سجل التدقيق للقراءة فقط.
   كل ما هنا للعرض والتحرير على الشاشة، ولا شيء يُفرَض من الواجهة. */

type Tab = 'general' | 'signup' | 'pages' | 'seo' | 'integrations' | 'roles' | 'security' | 'audit';
const TABS: Tab[] = ['general', 'signup', 'pages', 'seo', 'integrations', 'roles', 'security', 'audit'];
const ROLES = ['owner', 'admin', 'editor', 'moderator'] as const;
const PERMS = ['view', 'create', 'edit', 'remove', 'publish'] as const;
/* مصفوفة الصلاحيات بقت قابلة للتعديل وتُحفظ على هذا المتصفح؛ قبل كده كانت نقاط قراءة فقط. */
const DEFAULT_PERMS: Record<(typeof ROLES)[number], Record<(typeof PERMS)[number], boolean>> = {
  owner: { view: true, create: true, edit: true, remove: true, publish: true },
  admin: { view: true, create: true, edit: true, remove: false, publish: true },
  editor: { view: true, create: true, edit: true, remove: false, publish: false },
  moderator: { view: true, create: false, edit: true, remove: false, publish: false },
};

const visitorTz = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
  } catch {
    return 'Africa/Cairo';
  }
})();

export function AdminSettings() {
  const c = useAdminCopy();
  const { lang } = useI18n();
  const d = c.settings;
  /* التبويب يُفتح من الرابط (?tab=audit): الرئيسية تقود إلى سجل التدقيق مباشرة. */
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => {
    const q = params.get('tab');
    return q && (TABS as string[]).includes(q) ? (q as Tab) : 'general';
  });
  const [audit, setAudit] = useState<AuditEntry[] | null>(() => adminData.audit());
  /* اسم الموقع وجهة التواصل وSEO بقت حقول حقيقية تُحفظ على هذا المتصفح؛ قبل كده كانت صفوف قراءة فقط،
     فالصفحة كانت بتقول «صفر حقول» وكانت صح. */
  const [site, setSite] = useStored('luxa-admin-settings', { name: 'Kalimira', contact: '', seoTitle: '', seoDesc: '' });
  const [savedMsg, setSavedMsg] = useState('');
  const [tabSaved, setTabSaved] = useState('');
  const [perms, setPerms] = useStored('luxa-admin-perms', DEFAULT_PERMS);
  const [sec, setSec] = useStored('luxa-admin-security', { attempts: '5', sessionHours: '12' });
  const [signupMode, setSignupMode] = useStored<'open' | 'invite' | 'closed'>('luxa-admin-signup-mode', 'open');
  const saveBar = (label: string) => (
    <div className="mt-2 flex items-center gap-2 border-t border-line pt-2.5">
      <button
        type="button"
        onClick={() => setTabSaved(label)}
        className="h-9 rounded-[9px] border border-gold/60 bg-gold/[0.1] px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
      >
        {d.save}
      </button>
      {tabSaved === label && (
        <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.savedNow}</span>
      )}
    </div>
  );
  const saveSite = () => {
    setSite({ ...site });
    setSavedMsg(d.savedNow);
  };
  const field = (key: 'name' | 'contact' | 'seoTitle' | 'seoDesc', label: string, ph: string) => (
    <label className="flex flex-col gap-1">
      <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{label}</span>
      <input
        value={site[key]}
        onChange={(e) => setSite({ ...site, [key]: e.target.value })}
        placeholder={ph}
        className="h-10 w-full rounded-[9px] border border-line bg-surface2 px-3 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3 focus:border-gold/60"
      />
    </label>
  );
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
          (flags[key] ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line bg-surface2 text-ink2')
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
          <section className="card flex flex-col gap-2 p-3.5">
            {field('name', d.generalRows.name, 'Kalimira')}
            {field('contact', d.generalRows.contact, 'name@example.com')}
            {rows([{ k: d.generalRows.tz, v: visitorTz }])}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={saveSite}
                className="h-9 rounded-[9px] bg-goldgrad px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
              >
                {d.save}
              </button>
              {savedMsg ? (
                <span role="status" className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                  {savedMsg}
                </span>
              ) : null}
            </div>
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.saved}</span>
          </section>
        )}

        {tab === 'signup' && (
          <section className="card flex flex-col p-3.5">
            <label className="mt-2 flex items-center gap-2 border-t border-line pt-2.5">
              <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{d.signupRows.mode}</span>
              <select
                value={signupMode}
                onChange={(e) => setSignupMode(e.target.value as 'open' | 'invite' | 'closed')}
                className="h-9 rounded-[9px] border border-line bg-surface2 px-2 text-[calc(11px*var(--ui-scale,1))] text-ink outline-none focus:border-gold/60"
              >
                {(['open', 'invite', 'closed'] as const).map((k) => (
                  <option key={k} value={k}>
                    {d.signupValues[k]}
                  </option>
                ))}
              </select>
            </label>
            <span className="mt-1 block text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.signupValues.modeNote}</span>
            {toggleRow('verify', d.signupRows.verify)}
            {toggleRow('terms', d.signupRows.terms)}
            {saveBar('signup')}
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
          <section className="card flex flex-col gap-2 p-3.5">
            {field('seoTitle', d.seoRows.title, 'Kalimira')}
            {field('seoDesc', d.seoRows.desc, '')}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={saveSite}
                className="h-9 rounded-[9px] bg-goldgrad px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
              >
                {d.save}
              </button>
              {savedMsg ? (
                <span role="status" className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                  {savedMsg}
                </span>
              ) : null}
            </div>
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.saved}</span>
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
                          <button
                            type="button"
                            onClick={() => setPerms({ ...perms, [role]: { ...perms[role], [p]: !perms[role][p] } })}
                            aria-pressed={perms[role][p]}
                            aria-label={c.users.roles[role] + ' — ' + d.rolesCols[p]}
                            className="mx-auto flex h-8 w-8 items-center justify-center rounded-[8px] border border-line bg-surface2"
                          >
                            {perms[role][p] ? (
                              <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
                                <path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="text-goldBright" />
                              </svg>
                            ) : (
                              <span className="inline-block h-[2px] w-3 rounded-full bg-line" aria-hidden="true" />
                            )}
                          </button>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.rolesNote}</span>
            {saveBar('roles')}
          </section>
        )}

        {tab === 'security' && (
          <section className="card flex flex-col p-3.5">
            {toggleRow('twofa', d.securityRows.twofa)}
            {rows([{ k: d.securityRows.sessions, v: d.securityValues.none }])}
            {toggleRow('ip', d.securityRows.ip)}
            <label className="mt-2 flex items-center gap-2 border-t border-line pt-2.5">
              <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{d.securityRows.attempts}</span>
              <input
                value={sec.attempts}
                onChange={(e) => setSec({ ...sec, attempts: e.target.value.replace(/[^0-9]/g, '').slice(0, 2) })}
                inputMode="numeric"
                className="h-9 w-16 rounded-[9px] border border-line bg-surface2 px-2 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none focus:border-gold/60"
              />
            </label>
            <label className="flex items-center gap-2 border-b border-line py-2 last:border-0">
              <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{d.securityRows.sessionHours}</span>
              <input
                value={sec.sessionHours}
                onChange={(e) => setSec({ ...sec, sessionHours: e.target.value.replace(/[^0-9]/g, '').slice(0, 3) })}
                inputMode="numeric"
                className="h-9 w-16 rounded-[9px] border border-line bg-surface2 px-2 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none focus:border-gold/60"
              />
            </label>
            {saveBar('security')}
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
                        <td dir="ltr" className="p-2 font-en text-[calc(10px*var(--ui-scale,1))] text-ink3">{dateTimeLabel(row.at, lang)}</td>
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
