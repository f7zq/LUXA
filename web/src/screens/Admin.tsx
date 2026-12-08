import { useState } from 'react';
import { usePrices, type PlanId } from '../lib/prices';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import type { IconName } from '../ui/icons';
import { useI18n } from '../i18n';
import { initialsOf } from '../lib/initials';
import { num, ofCountNum } from '../lib/numbers';
import { Toast } from '../ui/Toast';

/* 85 · 86 — لوحة التحكم، و87 · 88 — البلاغات، وعشر وحدات إدارة كاملة.
   كل رقم وكل صف من الموكاب المعتمد أو مثال محلي قصير: مفيش خادم ومفيش بيانات حقيقية.
   كل زرار وفلتر بيعمل حاجة على الحالة المحلية دي، واللي مش متاح معلّم بوضوح كـ placeholder. */

/* The module ids never leave the code: the captions below are the only translated part of the grouping. */
const ADMIN_GROUPS = [
  { id: 'content', ids: ['overview', 'users', 'content'] },
  { id: 'support', ids: ['support', 'notify'] },
  { id: 'money', ids: ['billing'] },
  { id: 'system', ids: ['audit', 'roles', 'settings', 'health'] },
] as const;

type ModId = 'overview' | 'users' | 'content' | 'billing' | 'notify' | 'audit' | 'roles' | 'settings' | 'support' | 'health';

type UserRow = { id: string; name: string; email: string; role: string; status: string; last: string; joined: string };
type ItemRow = { id: string; tab: string; title: string; status: string; updated: string };
type PayRow = { id: string; user: string; plan: string; amount: string; method: string; status: string; date: string };
type TicketRow = { id: string; subject: string; user: string; priority: string; status: string; age: string };
type SentRow = { id: string; audience: string; title: string; body: string; count: number; when: string };
type AuditRow = { actor: string; action: string; when: string };
type Cfg = { site: string; email: string; lang: string; points: string; maintenance: boolean; registration: boolean };
type Matrix = Record<string, Record<string, boolean>>;
type ModProps = { say: (s: string) => void; push: (s: string) => void };

/* A real CSV file from the rows on screen, so the export button does what it says. */
function downloadCsv(name: string, rows: string[][]) {
  const body = rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + body], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={
        'h-8 flex-none rounded-full border px-2.5 text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
        (on ? 'border-transparent bg-goldgrad text-goldInk' : 'border-line bg-surface2 text-ink2')
      }
    >
      {children}
    </button>
  );
}

function ModHead({ title, sub }: { title: string; sub: string }) {
  return (
    <header>
      <h2 className="m-0 text-title font-bold text-ink">{title}</h2>
      <p className="m-0 mt-1 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{sub}</p>
    </header>
  );
}

function RowBtn({ onClick, children, gold = false }: { onClick: () => void; children: ReactNode; gold?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        'h-8 rounded-[8px] px-2 text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
        (gold ? 'bg-goldgrad text-goldInk shadow-goldBtn' : 'border border-line bg-surface2 text-ink')
      }
    >
      {children}
    </button>
  );
}

function Ghost({ children, note }: { children: ReactNode; note: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        type="button"
        disabled
        title={note}
        className="h-8 rounded-[8px] border border-dashed border-line bg-surface2 px-2 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink3 opacity-70"
      >
        {children}
      </button>
    </span>
  );
}

function Placeholder({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-dashed border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
      {children}
    </span>
  );
}

export function Admin() {
  const { t } = useI18n();
  const a = t.admin;
  const h = t.adminHub;
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const mod = (params.get('m') ?? 'overview') as ModId;
  const setMod = (id: ModId) => setParams(id === 'overview' ? {} : { m: id });

  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };

  const [log, setLog] = useState<AuditRow[]>(() => h.audit.seed.map((r) => ({ ...r })));
  const push = (action: string) => setLog((l) => [{ actor: h.me, action, when: h.now }, ...l]);

  const [users, setUsers] = useState<UserRow[]>(() => h.users.rows.map((r) => ({ ...r })));
  const [items, setItems] = useState<ItemRow[]>(() => h.content.items.map((r) => ({ ...r })));
  const [payments, setPayments] = useState<PayRow[]>(() => h.billing.rows.map((r) => ({ ...r })));
  const [tickets, setTickets] = useState<TicketRow[]>(() => h.support.rows.map((r) => ({ ...r })));
  const [sent, setSent] = useState<SentRow[]>([]);
  const [matrix, setMatrix] = useState<Matrix>(() => {
    const m: Matrix = { admin: {}, moderator: {}, member: {} };
    for (const p of h.roles.perms) {
      m.admin[p.id] = true;
      m.moderator[p.id] = p.id === 'users' || p.id === 'content' || p.id === 'reports' || p.id === 'audit';
      m.member[p.id] = false;
    }
    return m;
  });
  const [cfg, setCfg] = useState<Cfg>(() => ({
    site: h.settings.defaults.site,
    email: h.settings.defaults.email,
    lang: h.settings.defaults.lang,
    points: h.settings.defaults.points,
    maintenance: false,
    registration: true,
  }));
  const [backupAt, setBackupAt] = useState<string | null>(null);

  return (
    <Shell path="/admin" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{a.title}</h1>}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-meta leading-[1.9] text-ink2">{a.sub}</p>

        {/* the modules are grouped instead of running as one long row: related screens sit under their own
            caption, so eleven destinations read as four clusters at any width */}
        <nav aria-label={h.navTitle} className="-mx-1 grid grid-cols-1 gap-x-6 gap-y-3 px-1 pb-1 sm:grid-cols-2">
          {ADMIN_GROUPS.map((g) => {
            const list = h.modules.filter((m) => (g.ids as readonly string[]).includes(m.id));
            if (list.length === 0) return null;
            return (
              <div key={g.id} className="flex min-w-0 flex-col gap-1.5">
                <span className="text-[calc(9.5px*var(--ui-scale,1))] font-semibold tracking-[0.06em] text-ink3">{h.groups[g.id]}</span>
                <div className="flex flex-wrap gap-1.5">
                  {list.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={mod === m.id}
                      onClick={() => setMod(m.id as ModId)}
                      className={
                        'flex flex-none items-center gap-1.5 rounded-full border px-3 py-1.5 text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' +
                        (mod === m.id ? 'border-transparent bg-goldgrad text-goldInk' : 'border-line bg-surface2 text-ink2')
                      }
                    >
                      <Icon name={m.icon as IconName} size={13} />
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        {mod === 'overview' ? (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2.5">
              {a.stats.map((s) => (
                <div key={s.label} className="card flex flex-col gap-1 p-3">
                  <b className="text-[calc(22px*var(--ui-scale,1))] font-bold leading-none text-goldBright">{s.value}</b>
                  <span className="text-[calc(11px*var(--ui-scale,1))] text-ink2">{s.label}</span>
                  <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{s.note}</span>
                </div>
              ))}
              {/* today's visitors get their own tile: the number is a figure, not a label on the chart */}
              <div className="card col-span-2 flex items-baseline justify-between gap-2 p-3">
                <b className="font-en text-[calc(22px*var(--ui-scale,1))] font-bold leading-none text-goldBright tabular-nums">{Number(a.chart.todayValue) === 0 ? '—' : a.chart.todayValue}</b>
                <span className="text-[calc(11px*var(--ui-scale,1))] text-ink2">{a.chart.today}</span>
                <span className="ms-auto text-[calc(10px*var(--ui-scale,1))] text-ink3">{a.chart.title}</span>
              </div>
            </div>

            <section className="card p-3.5">
              <div className="flex items-baseline justify-between">
                <h2 className="m-0 text-sm2 font-bold text-ink">{a.chart.title}</h2>
              </div>
              {/* every day carries its own number over its bar and its name under it, so a short bar still reads
                  as a real figure instead of an empty column */}
              <div className="mt-3 flex h-[118px] items-end justify-between gap-1.5 border-b border-line">
                {a.chart.bars.map((v, i) => (
                  <span key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="font-en text-[calc(9px*var(--ui-scale,1))] tabular-nums text-ink3">{v}</span>
                    <span
                      className={'w-full min-h-[6px] rounded-t-[3px] ' + (i < a.chart.gold ? 'bg-goldgrad' : 'bg-gold/30')}
                      style={{ height: `${v}%` }}
                    />
                  </span>
                ))}
              </div>
              <div className="mt-1.5 flex justify-between gap-1.5">
                {a.chart.days.map((d) => (
                  <span key={d} className="flex-1 text-center text-[calc(9px*var(--ui-scale,1))] text-ink3">
                    {d}
                  </span>
                ))}
              </div>
            </section>

            <section className="card p-3.5">
              <h2 className="m-0 text-sm2 font-bold text-ink">{a.queues.title}</h2>
              <ul className="m-0 mt-2 flex list-none flex-col p-0">
                {a.queues.rows.map((r) => (
                  <li key={r.label} className="flex items-center justify-between border-b border-line py-2 text-[calc(11.5px*var(--ui-scale,1))] last:border-0">
                    <span className="text-ink3">{r.label}</span>
                    <b className="text-sm2 font-bold text-goldBright">{r.value}</b>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => nav('/admin/reports')}
                className="mt-2 h-10 w-full rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
              >
                {a.queues.open}
              </button>
            </section>

            <section className="card p-3.5">
              <div className="flex items-baseline justify-between">
                <h2 className="m-0 text-sm2 font-bold text-ink">{a.events.title}</h2>
                <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{a.events.now}</span>
              </div>
              <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
                {a.events.rows.map((e) => (
                  <li key={e.title} className="flex items-center gap-2.5">
                    <span className="w-14 flex-none rounded-full border border-line bg-surface2 px-1.5 py-0.5 text-center text-[calc(9.5px*var(--ui-scale,1))] text-ink2">
                      {e.tag}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink">{e.title}</span>
                    <span className="flex-none text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{e.time}</span>
                  </li>
                ))}
              </ul>
            </section>

            <div className="grid grid-cols-2 gap-2.5">
              {a.tiles.map((tile, i) => (
                <button
                  key={tile.title}
                  type="button"
                  onClick={() => {
                    if (i === 0) nav('/review');
                    else if (i === 1) nav('/admin/reports');
                    else say(a.soon);
                  }}
                  className="card flex flex-col items-start gap-1.5 p-3 text-start"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-[9px] border border-gold/40 bg-surface2 text-goldBright">
                    <Icon name={tile.icon as IconName} size={15} />
                  </span>
                  <b className="text-sm2 font-bold text-ink">{tile.title}</b>
                  <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{tile.sub}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {mod === 'users' ? <UsersModule users={users} setUsers={setUsers} say={say} push={push} /> : null}
        {mod === 'content' ? <ContentModule items={items} setItems={setItems} say={say} push={push} /> : null}
        {mod === 'billing' ? <BillingModule payments={payments} setPayments={setPayments} say={say} push={push} /> : null}
        {mod === 'notify' ? <NotifyModule users={users} sent={sent} setSent={setSent} say={say} push={push} /> : null}
        {mod === 'audit' ? <AuditModule log={log} /> : null}
        {mod === 'roles' ? <RolesModule matrix={matrix} setMatrix={setMatrix} say={say} push={push} /> : null}
        {mod === 'settings' ? <SettingsModule cfg={cfg} setCfg={setCfg} say={say} push={push} /> : null}
        {mod === 'support' ? <SupportModule tickets={tickets} setTickets={setTickets} say={say} push={push} /> : null}
        {mod === 'health' ? <HealthModule backupAt={backupAt} setBackupAt={setBackupAt} say={say} push={push} /> : null}
      </div>
      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}

function UsersModule({ users, setUsers, say, push }: ModProps & { users: UserRow[]; setUsers: Dispatch<SetStateAction<UserRow[]>> }) {
  const { t } = useI18n();
  const h = t.adminHub;
  const u = h.users;
  const [q, setQ] = useState('');
  const [role, setRole] = useState('all');
  const [state, setState] = useState('all');

  const roleLabel = (r: string) => (u.roles as Record<string, string>)[r] ?? r;
  const stateLabel = (s: string) => (u.statuses as Record<string, string>)[s] ?? s;
  const list = users.filter(
    (r) =>
      (role === 'all' || r.role === role) &&
      (state === 'all' || r.status === state) &&
      (q.trim() === '' || (r.name + ' ' + r.email).toLowerCase().includes(q.trim().toLowerCase())),
  );

  const setRoleOf = (id: string, v: string, name: string) => {
    setUsers((rs) => rs.map((x) => (x.id === id ? { ...x, role: v } : x)));
    say(u.roleChanged);
    push(u.roleChanged + ' · ' + name + ' · ' + roleLabel(v));
  };

  const toggleBlock = (r: UserRow) => {
    const next = r.status === 'blocked' ? 'active' : 'blocked';
    setUsers((rs) => rs.map((x) => (x.id === r.id ? { ...x, status: next } : x)));
    say(next === 'blocked' ? u.blocked : u.unblocked);
    push((next === 'blocked' ? u.blocked : u.unblocked) + ' · ' + r.name);
  };

  const exportRows = () => {
    downloadCsv('luxa-users.csv', [
      [u.cols.name, u.cols.role, u.cols.status, u.cols.last, u.cols.joined],
      ...list.map((r) => [r.name + ' · ' + r.email, roleLabel(r.role), stateLabel(r.status), r.last, r.joined]),
    ]);
    say(h.exported);
    push(h.export + ' · ' + u.title);
  };

  return (
    <div className="flex flex-col gap-3">
      <ModHead title={u.title} sub={u.sub} />

      <div className="card flex flex-col gap-2 p-3">
        <label className="flex items-center gap-2 rounded-[9px] border border-line bg-surface2 px-2.5">
          <Icon name="search" size={14} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={u.searchPh}
            aria-label={u.searchPh}
            className="h-9 min-w-0 flex-1 bg-transparent text-[calc(12px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            aria-label={u.roleLabel}
            className="h-8 rounded-[8px] border border-line bg-surface2 px-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink"
          >
            <option value="all">{u.roles.all}</option>
            <option value="member">{u.roles.member}</option>
            <option value="moderator">{u.roles.moderator}</option>
            <option value="admin">{u.roles.admin}</option>
          </select>
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            aria-label={u.statusLabel}
            className="h-8 rounded-[8px] border border-line bg-surface2 px-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink"
          >
            <option value="all">{u.statuses.all}</option>
            <option value="active">{u.statuses.active}</option>
            <option value="blocked">{u.statuses.blocked}</option>
          </select>
          <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
            {list.length} {h.count}
          </span>
          <button
            type="button"
            onClick={exportRows}
            className="ms-auto h-8 rounded-[8px] border border-gold/45 bg-surface2 px-2.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
          >
            {u.actions.export}
          </button>
        </div>
      </div>

      {list.length === 0 ? <p className="m-0 py-8 text-center text-meta text-ink3">{u.empty}</p> : null}

      <ul className="card m-0 flex list-none flex-col p-0 px-3">
        {list.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 border-b border-line py-2.5 last:border-0">
            <div className="flex items-start gap-2">
              <span className="grid h-8 w-8 flex-none place-items-center rounded-full border border-line bg-surface2 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldBright">
                {initialsOf(r.name)}
              </span>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{r.name}</b>
                <span className="block truncate text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{r.email}</span>
              </div>
              <span
                className={
                  'flex-none rounded-full border px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
                  (r.status === 'blocked' ? 'border-line text-ink3' : 'border-gold/40 text-goldBright')
                }
              >
                {stateLabel(r.status)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">
              <span>
                {u.cols.last}: {r.last}
              </span>
              <span>·</span>
              <span>
                {u.cols.joined}: {r.joined}
              </span>
              <div className="ms-auto flex items-center gap-1.5">
                <select
                  value={r.role}
                  onChange={(e) => setRoleOf(r.id, e.target.value, r.name)}
                  aria-label={u.cols.role}
                  className="h-8 rounded-[8px] border border-line bg-surface2 px-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink"
                >
                  <option value="member">{u.roles.member}</option>
                  <option value="moderator">{u.roles.moderator}</option>
                  <option value="admin">{u.roles.admin}</option>
                </select>
                <RowBtn onClick={() => toggleBlock(r)}>{r.status === 'blocked' ? u.actions.unblock : u.actions.block}</RowBtn>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <Ghost note={u.passwordNote}>{u.actions.password}</Ghost>
        <Placeholder>{h.placeholder}</Placeholder>
        <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{u.passwordNote}</span>
      </div>
    </div>
  );
}

function ContentModule({ items, setItems, say, push }: ModProps & { items: ItemRow[]; setItems: Dispatch<SetStateAction<ItemRow[]>> }) {
  const { t } = useI18n();
  const c = t.adminHub.content;
  const [tab, setTab] = useState('lessons');
  const [state, setState] = useState('all');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const stateLabel = (s: string) => (c.statuses as Record<string, string>)[s] ?? s;
  const list = items.filter((x) => x.tab === tab && (state === 'all' || x.status === state));

  const setStatus = (id: string, s: string, msg: string) => {
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, status: s, updated: c.updatedNow } : x)));
    say(msg);
    push(msg + ' · ' + (items.find((x) => x.id === id)?.title ?? ''));
  };

  const add = () => {
    const id = 'n' + Date.now();
    setItems((xs) => [{ id, tab, title: c.newTitle, status: 'draft', updated: c.updatedNow }, ...xs]);
    setEditing(id);
    setDraft(c.newTitle);
    say(c.added);
    push(c.added + ' · ' + (c.tabs as Record<string, string>)[tab]);
  };

  const saveEdit = (id: string) => {
    const title = draft.trim() || c.newTitle;
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, title, updated: c.updatedNow } : x)));
    setEditing(null);
    say(c.edited);
    push(c.edited + ' · ' + title);
  };

  return (
    <div className="flex flex-col gap-3">
      <ModHead title={c.title} sub={c.sub} />

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {(['lessons', 'words', 'stories', 'games'] as const).map((k) => (
          <Pill key={k} on={tab === k} onClick={() => setTab(k)}>
            {(c.tabs as Record<string, string>)[k]}
          </Pill>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'published', 'draft', 'archived'] as const).map((k) => (
          <Pill key={k} on={state === k} onClick={() => setState(k)}>
            {stateLabel(k)}
          </Pill>
        ))}
        <button
          type="button"
          onClick={add}
          className="ms-auto h-8 rounded-[8px] bg-goldgrad px-2.5 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
        >
          {c.actions.add}
        </button>
      </div>

      {list.length === 0 ? <p className="m-0 py-8 text-center text-meta text-ink3">{c.empty}</p> : null}

      <ul className="card m-0 flex list-none flex-col p-0 px-3">
        {list.map((x) => (
          <li key={x.id} className="flex flex-col gap-2 border-b border-line py-2.5 last:border-0">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                {editing === x.id ? (
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    aria-label={c.editPh}
                    placeholder={c.editPh}
                    className="h-8 w-full rounded-[8px] border border-gold/45 bg-surface2 px-2 text-[calc(12px*var(--ui-scale,1))] text-ink outline-none"
                  />
                ) : (
                  <b className="block truncate text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{x.title}</b>
                )}
                <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{x.updated}</span>
              </div>
              <span
                className={
                  'flex-none rounded-full border px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
                  (x.status === 'published'
                    ? 'border-gold/40 text-goldBright'
                    : x.status === 'draft'
                      ? 'border-line text-ink2'
                      : 'border-line text-ink3')
                }
              >
                {stateLabel(x.status)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {editing === x.id ? (
                <>
                  <RowBtn gold onClick={() => saveEdit(x.id)}>
                    {c.actions.saveEdit}
                  </RowBtn>
                  <RowBtn onClick={() => setEditing(null)}>{c.actions.cancel}</RowBtn>
                </>
              ) : (
                <>
                  <RowBtn onClick={() => { setEditing(x.id); setDraft(x.title); }}>{c.actions.edit}</RowBtn>
                  {x.status !== 'published' ? (
                    <RowBtn gold onClick={() => setStatus(x.id, 'published', c.published)}>
                      {c.actions.publish}
                    </RowBtn>
                  ) : (
                    <RowBtn onClick={() => setStatus(x.id, 'draft', c.unpublished)}>{c.actions.unpublish}</RowBtn>
                  )}
                  {x.status === 'archived' ? (
                    <RowBtn onClick={() => setStatus(x.id, 'draft', c.restored)}>{c.actions.restore}</RowBtn>
                  ) : (
                    <RowBtn onClick={() => setStatus(x.id, 'archived', c.archived)}>{c.actions.archive}</RowBtn>
                  )}
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BillingModule({ payments, setPayments, say, push }: ModProps & { payments: PayRow[]; setPayments: Dispatch<SetStateAction<PayRow[]>> }) {
  const { t } = useI18n();
  const h = t.adminHub;
  const b = h.billing;
  const [state, setState] = useState('all');
  const [prices, setPrices] = usePrices();
  const setPrice = (id: PlanId, raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    setPrices((p) => ({ ...p, [id]: digits ? Number(digits) : null }));
  };
  /* The four prices the owner sets himself. An empty field is a plan with no price yet, not a zero. */
  const PLAN_ROWS: { id: PlanId; name: string; per: string }[] = [
    { id: 'm1', name: t.subscription.perMonth, per: t.kidsLock.per },
    { id: 'm2', name: t.subscription.perTwoMonths, per: '' },
    { id: 'y1', name: t.subscription.perYear, per: '' },
    { id: 'kids', name: t.kidsLock.planName, per: t.kidsLock.per },
  ];
  const stateLabel = (s: string) => (b.statuses as Record<string, string>)[s] ?? s;
  const list = payments.filter((p) => state === 'all' || p.status === state);

  const move = (p: PayRow, next: string, msg: string) => {
    setPayments((ps) => ps.map((x) => (x.id === p.id ? { ...x, status: next } : x)));
    say(msg);
    push(msg + ' · ' + p.id + ' · ' + p.user);
  };

  const invoice = (p: PayRow) => {
    downloadCsv('luxa-invoice-' + p.id.replace('#', '') + '.csv', [
      ['invoice', p.id],
      ['user', p.user],
      ['plan', p.plan],
      ['amount', p.amount],
      ['method', p.method],
      ['status', stateLabel(p.status)],
      ['date', p.date],
    ]);
    say(b.invoiced);
    push(b.invoiced + ' · ' + p.id);
  };

  const exportRows = () => {
    downloadCsv('luxa-payments.csv', [
      ['#', 'user', 'plan', 'amount', 'method', 'status', 'date'],
      ...list.map((p) => [p.id, p.user, p.plan, p.amount, p.method, stateLabel(p.status), p.date]),
    ]);
    say(h.exported);
    push(h.export + ' · ' + b.paymentsTitle);
  };

  return (
    <div className="flex flex-col gap-3">
      <ModHead title={b.title} sub={b.sub} />

      <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{b.priceTitle}</b>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {PLAN_ROWS.map((row) => (
          <label key={row.id} className="card flex flex-col gap-1 p-3">
            <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{row.name}</b>
            <span className="flex items-center gap-1.5">
              <input
                value={prices[row.id] === null ? '' : String(prices[row.id])}
                onChange={(e) => setPrice(row.id, e.target.value)}
                inputMode="numeric"
                dir="ltr"
                placeholder={b.priceEmpty}
                aria-label={row.name}
                className="h-8 min-w-0 flex-1 rounded-[8px] border border-line bg-surface2 px-2 font-en text-[calc(12px*var(--ui-scale,1))] font-bold text-ink outline-none placeholder:text-[calc(10.5px*var(--ui-scale,1))] placeholder:font-normal placeholder:text-ink3 focus:border-gold/60"
              />
              <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{t.subscription.currency}</span>
            </span>
            {row.per ? <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{row.per}</span> : null}
          </label>
        ))}
      </div>
      <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{b.priceNote}</p>

      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'paid', 'pending', 'refunded'] as const).map((k) => (
          <Pill key={k} on={state === k} onClick={() => setState(k)}>
            {stateLabel(k)}
          </Pill>
        ))}
        <button
          type="button"
          onClick={exportRows}
          className="ms-auto h-8 rounded-[8px] border border-gold/45 bg-surface2 px-2.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
        >
          {b.actions.export}
        </button>
      </div>

      {list.length === 0 ? <p className="m-0 py-8 text-center text-meta text-ink3">{b.empty}</p> : null}

      <ul className="card m-0 flex list-none flex-col p-0 px-3">
        {list.map((p) => (
          <li key={p.id} className="flex flex-col gap-2 border-b border-line py-2.5 last:border-0">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{p.user}</b>
                <span className="block truncate text-[calc(10px*var(--ui-scale,1))] text-ink3">
                  {p.id} · {p.plan} · {p.method} · {p.date}
                </span>
              </div>
              <div className="flex flex-none flex-col items-end gap-1">
                <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-goldBright">{p.amount}</b>
                <span className="rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2">
                  {stateLabel(p.status)}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {p.status === 'pending' ? (
                <RowBtn gold onClick={() => move(p, 'paid', b.confirmed)}>
                  {b.actions.confirm}
                </RowBtn>
              ) : null}
              {p.status === 'paid' ? (
                <RowBtn onClick={() => move(p, 'refunded', b.refunded)}>{b.actions.refund}</RowBtn>
              ) : null}
              <RowBtn onClick={() => invoice(p)}>{b.actions.invoice}</RowBtn>
            </div>
          </li>
        ))}
      </ul>

      <p className="m-0 flex flex-wrap items-center gap-2 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">
        <Placeholder>{h.placeholder}</Placeholder>
        {b.gateway}
      </p>
    </div>
  );
}

function NotifyModule({ users, sent, setSent, say, push }: ModProps & { users: UserRow[]; sent: SentRow[]; setSent: Dispatch<SetStateAction<SentRow[]>> }) {
  const { t } = useI18n();
  const h = t.adminHub;
  const n = h.notify;
  const [audience, setAudience] = useState('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const audLabel = (id: string) => n.audiences.find((x) => x.id === id)?.label ?? id;
  const count = (id: string) =>
    id === 'all' ? users.length : id === 'active' ? users.filter((x) => x.status === 'active').length : users.filter((x) => x.role === 'moderator' || x.status === 'blocked').length;

  const send = () => {
    if (!title.trim() || !body.trim()) {
      say(n.emptyBody);
      return;
    }
    setSent((s) => [{ id: 's' + Date.now(), audience: audLabel(audience), title: title.trim(), body: body.trim(), count: count(audience), when: h.now }, ...s]);
    setTitle('');
    setBody('');
    say(n.sent);
    push(n.sent + ' · ' + audLabel(audience) + ' · ' + count(audience) + ' ' + n.recipients);
  };

  return (
    <div className="flex flex-col gap-3">
      <ModHead title={n.title} sub={n.sub} />

      <div className="card flex flex-col gap-2 p-3">
        <label className="flex flex-col gap-1">
          <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{n.audience}</span>
          <select
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            className="h-9 rounded-[8px] border border-line bg-surface2 px-2 text-[calc(11.5px*var(--ui-scale,1))] text-ink"
          >
            {n.audiences.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label} · {count(x.id)}
              </option>
            ))}
          </select>
        </label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={n.titlePh}
          aria-label={n.titlePh}
          className="h-9 rounded-[8px] border border-line bg-surface2 px-2 text-[calc(12px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3"
        />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={n.bodyPh}
          aria-label={n.bodyPh}
          rows={3}
          className="resize-none rounded-[8px] border border-line bg-surface2 p-2 text-[calc(12px*var(--ui-scale,1))] leading-[1.8] text-ink outline-none placeholder:text-ink3"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={send}
            className="h-9 rounded-[9px] bg-goldgrad px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
          >
            {n.send}
          </button>
          <Ghost note={n.scheduleNote}>{n.schedule}</Ghost>
          <Placeholder>{h.placeholder}</Placeholder>
        </div>
      </div>

      <h3 className="m-0 text-sm2 font-bold text-ink">{n.history}</h3>
      {sent.length === 0 ? <p className="m-0 py-6 text-center text-meta text-ink3">{n.nothing}</p> : null}
      <ul className="card m-0 flex list-none flex-col p-0 px-3">
        {sent.map((s) => (
          <li key={s.id} className="flex flex-col gap-1 border-b border-line py-2.5 last:border-0">
            <div className="flex items-baseline gap-2">
              <b className="min-w-0 flex-1 truncate text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{s.title}</b>
              <span className="flex-none text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{s.when}</span>
            </div>
            <p className="m-0 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink2">{s.body}</p>
            <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
              {s.audience} · {s.count} {n.recipients}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AuditModule({ log }: { log: AuditRow[] }) {
  const { t } = useI18n();
  const l = t.adminHub.audit;
  const [q, setQ] = useState('');
  const list = log.filter((r) => q.trim() === '' || (r.actor + ' ' + r.action).toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="flex flex-col gap-3">
      <ModHead title={l.title} sub={l.sub} />
      <label className="flex items-center gap-2 rounded-[9px] border border-line bg-surface2 px-2.5">
        <Icon name="search" size={14} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={l.searchPh}
          aria-label={l.searchPh}
          className="h-9 min-w-0 flex-1 bg-transparent text-[calc(12px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3"
        />
      </label>
      {list.length === 0 ? <p className="m-0 py-8 text-center text-meta text-ink3">{l.empty}</p> : null}
      <ul className="card m-0 flex list-none flex-col p-0 px-3">
        {list.map((r, i) => (
          <li key={r.action + i} className="flex items-start gap-2 border-b border-line py-2.5 last:border-0">
            <span className="mt-0.5 flex-none rounded-full border border-line bg-surface2 px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] text-ink2">
              {r.actor}
            </span>
            <span className="min-w-0 flex-1 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.8] text-ink">{r.action}</span>
            <span className="flex-none text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{r.when}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RolesModule({ matrix, setMatrix, say, push }: ModProps & { matrix: Matrix; setMatrix: Dispatch<SetStateAction<Matrix>> }) {
  const { t } = useI18n();
  const h = t.adminHub;
  const r = h.roles;
  const roles = ['admin', 'moderator', 'member'] as const;

  const toggle = (role: string, perm: string) => {
    setMatrix((m) => ({ ...m, [role]: { ...m[role], [perm]: !m[role][perm] } }));
  };

  const save = () => {
    say(r.saved);
    push(r.saved);
  };

  return (
    <div className="flex flex-col gap-3">
      <ModHead title={r.title} sub={r.sub} />

      <div className="card flex flex-col p-0">
        <div className="grid grid-cols-[1fr_repeat(3,44px)] items-center gap-1 border-b border-line px-3 py-2 text-[calc(10px*var(--ui-scale,1))] text-ink3">
          <span />
          {roles.map((role) => (
            <span key={role} className="text-center font-semibold text-ink2">
              {(r.names as Record<string, string>)[role]}
            </span>
          ))}
        </div>
        {r.perms.map((p) => (
          <div key={p.id} className="grid grid-cols-[1fr_repeat(3,44px)] items-center gap-1 border-b border-line px-3 py-2 last:border-0">
            <span className="text-[calc(11.5px*var(--ui-scale,1))] text-ink">{p.label}</span>
            {roles.map((role) => {
              const on = matrix[role]?.[p.id] ?? false;
              return (
                <button
                  key={role}
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={p.label + ' · ' + (r.names as Record<string, string>)[role]}
                  disabled={role === 'admin'}
                  onClick={() => toggle(role, p.id)}
                  className={
                    'mx-auto grid h-6 w-10 place-items-center rounded-full border text-[calc(10px*var(--ui-scale,1))] ' +
                    (on ? 'border-transparent bg-goldgrad text-goldInk' : 'border-line bg-surface2 text-ink3') +
                    (role === 'admin' ? ' opacity-70' : '')
                  }
                >
                  {on ? <Icon name="check" size={11} /> : <span aria-hidden>–</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          className="h-9 rounded-[9px] bg-goldgrad px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
        >
          {r.save}
        </button>
        <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{r.note}</span>
      </div>
    </div>
  );
}

function SettingsModule({ cfg, setCfg, say, push }: ModProps & { cfg: Cfg; setCfg: Dispatch<SetStateAction<Cfg>> }) {
  const { t } = useI18n();
  const s = t.adminHub.settings;
  const set = (k: keyof Cfg, v: string | boolean) => setCfg((c) => ({ ...c, [k]: v }));

  const save = () => {
    say(s.saved);
    push(s.saved + ' · ' + cfg.site);
  };

  return (
    <div className="flex flex-col gap-3">
      <ModHead title={s.title} sub={s.sub} />

      <div className="card flex flex-col gap-2.5 p-3">
        <label className="flex flex-col gap-1">
          <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{s.fields.site}</span>
          <input
            value={cfg.site}
            onChange={(e) => set('site', e.target.value)}
            className="h-9 rounded-[8px] border border-line bg-surface2 px-2 text-[calc(12px*var(--ui-scale,1))] text-ink outline-none"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{s.fields.email}</span>
          <input
            value={cfg.email}
            onChange={(e) => set('email', e.target.value)}
            inputMode="email"
            className="h-9 rounded-[8px] border border-line bg-surface2 px-2 text-[calc(12px*var(--ui-scale,1))] text-ink outline-none"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{s.fields.lang}</span>
          <select
            value={cfg.lang}
            onChange={(e) => set('lang', e.target.value)}
            className="h-9 rounded-[8px] border border-line bg-surface2 px-2 text-[calc(11.5px*var(--ui-scale,1))] text-ink"
          >
            {s.langs.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{s.fields.points}</span>
          <input
            value={cfg.points}
            onChange={(e) => set('points', e.target.value)}
            inputMode="numeric"
            className="h-9 w-24 rounded-[8px] border border-line bg-surface2 px-2 text-[calc(12px*var(--ui-scale,1))] text-ink outline-none"
          />
        </label>

        {(['maintenance', 'registration'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="switch"
            aria-checked={cfg[k]}
            onClick={() => set(k, !cfg[k])}
            className="flex items-center justify-between border-t border-line pt-2.5 text-start"
          >
            <span className="text-[calc(11.5px*var(--ui-scale,1))] text-ink">{s.toggles[k]}</span>
            <span
              className={
                'grid h-6 w-10 place-items-center rounded-full border ' +
                (cfg[k] ? 'border-transparent bg-goldgrad text-goldInk' : 'border-line bg-surface2 text-ink3')
              }
            >
              {cfg[k] ? <Icon name="check" size={11} /> : <span aria-hidden>–</span>}
            </span>
          </button>
        ))}
        <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{s.maintenanceNote}</p>
      </div>

      <button
        type="button"
        onClick={save}
        className="h-10 w-full rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
      >
        {s.save}
      </button>
    </div>
  );
}

function SupportModule({ tickets, setTickets, say, push }: ModProps & { tickets: TicketRow[]; setTickets: Dispatch<SetStateAction<TicketRow[]>> }) {
  const { t } = useI18n();
  const h = t.adminHub;
  const s = h.support;
  const [filter, setFilter] = useState('open');
  const [open, setOpen] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const list = tickets.filter((x) => x.status === filter);

  const sendReply = (x: TicketRow) => {
    if (!reply.trim()) return;
    setTickets((ts) => ts.map((y) => (y.id === x.id ? { ...y, status: 'replied' } : y)));
    setReply('');
    setOpen(null);
    say(s.replied);
    push(s.replied + ' · ' + x.id);
  };

  const close = (x: TicketRow) => {
    setTickets((ts) => ts.map((y) => (y.id === x.id ? { ...y, status: 'closed' } : y)));
    setOpen(null);
    say(s.closed);
    push(s.closed + ' · ' + x.id);
  };

  return (
    <div className="flex flex-col gap-3">
      <ModHead title={s.title} sub={s.sub} />
      <div className="flex flex-wrap items-center gap-2">
        {(['open', 'replied', 'closed'] as const).map((k) => (
          <Pill key={k} on={filter === k} onClick={() => setFilter(k)}>
            {(s.filters as Record<string, string>)[k]}
              {tickets.filter((x) => x.status === k).length > 0
                ? ` · ${num(tickets.filter((x) => x.status === k).length, 'ar')}`
                : null}
          </Pill>
        ))}
      </div>

      {list.length === 0 ? <p className="m-0 py-8 text-center text-meta text-ink3">{s.empty}</p> : null}

      <ul className="card m-0 flex list-none flex-col p-0 px-3">
        {list.map((x) => (
          <li key={x.id} className="flex flex-col gap-2 border-b border-line py-2.5 last:border-0">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{x.subject}</b>
                <span className="block truncate text-[calc(10px*var(--ui-scale,1))] text-ink3">
                  {x.id} · {x.user} · {x.priority} · {x.age}
                </span>
              </div>
              <span className="flex-none rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2">
                {(s.filters as Record<string, string>)[x.status]}
              </span>
            </div>
            {open === x.id ? (
              <div className="flex flex-col gap-1.5">
                <textarea
                  autoFocus
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder={s.replyPh}
                  aria-label={s.replyPh}
                  rows={2}
                  className="resize-none rounded-[8px] border border-gold/45 bg-surface2 p-2 text-[calc(12px*var(--ui-scale,1))] leading-[1.8] text-ink outline-none placeholder:text-ink3"
                />
                <div className="flex items-center gap-1.5">
                  <RowBtn gold onClick={() => sendReply(x)}>
                    {s.send}
                  </RowBtn>
                  <RowBtn onClick={() => close(x)}>{s.close}</RowBtn>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <RowBtn onClick={() => { setOpen(x.id); setReply(''); }}>{s.send}</RowBtn>
                {x.status !== 'closed' ? <RowBtn onClick={() => close(x)}>{s.close}</RowBtn> : null}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function HealthModule({ backupAt, setBackupAt, say, push }: ModProps & { backupAt: string | null; setBackupAt: Dispatch<SetStateAction<string | null>> }) {
  const { t, lang } = useI18n();
  const h = t.adminHub;
  const k = h.health;

  const run = () => {
    setBackupAt(k.backups.now);
    say(k.backups.done);
    push(k.backups.done);
  };

  return (
    <div className="flex flex-col gap-3">
      <ModHead title={k.title} sub={k.sub} />

      <ul className="card m-0 flex list-none flex-col p-0 px-3">
        {k.services.map((s) => (
          <li key={s.name} className="flex items-center gap-2 border-b border-line py-2.5 last:border-0">
            <span className="min-w-0 flex-1 text-[calc(11.5px*var(--ui-scale,1))] text-ink">{s.name}</span>
            <span className="flex-none text-[calc(10px*var(--ui-scale,1))] text-ink3">{s.latency}</span>
            <span
              className={
                'flex-none rounded-full border px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
                (s.status === 'ok' ? 'border-gold/40 text-goldBright' : 'border-line text-ink2')
              }
            >
              {(k.statuses as Record<string, string>)[s.status]}
            </span>
          </li>
        ))}
      </ul>

      <section className="card p-3">
        <div className="flex items-baseline justify-between">
          <h3 className="m-0 text-sm2 font-bold text-ink">{k.storage.label}</h3>
          <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
            {ofCountNum(k.storage.used, k.storage.total, lang)}
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface3">
          <span className="block h-full rounded-full bg-goldgrad" style={{ width: `${k.storage.pct}%` }} />
        </div>
      </section>

      <section className="card flex flex-col gap-2 p-3">
        <div className="flex items-baseline justify-between">
          <h3 className="m-0 text-sm2 font-bold text-ink">{k.backups.title}</h3>
          <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
            {k.backups.last}: {backupAt ?? k.backups.lastValue}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={run}
            className="h-9 rounded-[9px] bg-goldgrad px-3.5 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
          >
            {k.backups.run}
          </button>
          <Placeholder>{h.placeholder}</Placeholder>
          <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{k.backups.auto}</span>
        </div>
      </section>
    </div>
  );
}

type ReportState = 'open' | 'review' | 'closed';

export function AdminReports() {
  const { t } = useI18n();
  const r = t.adminReports;
  const [filter, setFilter] = useState<ReportState | 'all'>('open');
  const [state, setState] = useState<Record<string, ReportState>>(
    Object.fromEntries(r.items.map((it) => [it.id, it.state as ReportState])),
  );
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };

  const counts = {
    open: Object.values(state).filter((s) => s === 'open').length,
    review: Object.values(state).filter((s) => s === 'review').length,
    closed: Object.values(state).filter((s) => s === 'closed').length,
  };
  const list = r.items.filter((it) => (filter === 'all' ? true : state[it.id] === filter));

  return (
    <Shell
      path="/admin/reports"
      head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{r.title}</h1>}
    >
      <div className="flex flex-col gap-3">


        <div className="flex items-center gap-2">
          {(['open', 'review', 'closed'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
              className={
                'h-9 flex-1 rounded-full border text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' +
                (filter === k ? 'border-transparent bg-goldgrad text-goldInk' : 'border-line bg-surface2 text-ink2')
              }
            >
              {r.filters[k]} {counts[k]}
            </button>
          ))}
        </div>

        {list.length === 0 ? <p className="m-0 py-8 text-center text-meta text-ink3">{r.empty}</p> : null}

        {list.map((it) => {
          const closed = state[it.id] === 'closed';
          return (
            <article key={it.id} className={'card p-3.5 ' + (closed ? 'opacity-55' : '')}>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex-none rounded-full border border-line bg-surface2 px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] text-ink2">
                  {r.filters[state[it.id]]}
                </span>
                <span className="flex min-w-0 flex-1 flex-col items-end">
                  <span className="flex items-center gap-1.5">
                    <b className="text-sm2 font-bold text-ink">{it.title}</b>
                    <span className="rounded-full bg-surface3 px-1.5 py-px text-[calc(9px*var(--ui-scale,1))] text-ink3">{it.tag}</span>
                  </span>
                  <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">
                    {it.place} · {it.time}
                  </span>
                </span>
              </div>
              <p className="m-0 mt-2 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.8] text-ink2">{it.body}</p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setState((s) => ({ ...s, [it.id]: 'closed' }));
                    say(r.hidden);
                  }}
                  className="h-9 flex-1 rounded-[9px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
                >
                  {r.actions.hide}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setState((s) => ({ ...s, [it.id]: 'closed' }));
                    say(r.ignored);
                  }}
                  className="h-9 flex-1 rounded-[9px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink"
                >
                  {r.actions.ignore}
                </button>
                <button
                  type="button"
                  onClick={() => say(r.logged)}
                  className="h-9 flex-1 rounded-[9px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink"
                >
                  {r.actions.log}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
