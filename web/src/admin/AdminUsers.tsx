import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { useI18n } from '../i18n';
import { dateLabel } from '../lib/numbers';
import { adminApi, adminData, type AccountState, type AdminUser, type PlanId, type Role } from './api';
import { ROLE_SECTIONS } from './roles';
import { useStore } from '../store';
import { stressData } from '../content/stress';

/* الشاشة 2 — المستخدمون. قائمة واحدة موحدة الشكل: بحث، مرشحان، إجراءات جماعية، وتصدير.
   كل صف يفتح ملف المستخدم. التعليق والتفعيل هنا يغيّران الصف على الشاشة فقط، والشاشة تقول ذلك. */

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

const csv = (rows: string[][]) =>
  rows.map((r) => r.map((cell) => '"' + String(cell).replace(/"/g, '""') + '"').join(',')).join('\n');

const save = (name: string, rows: string[][]) => {
  const url = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};

/* A page of rows at a time: two thousand members in one table is a page that takes seconds to lay out and gives
   nothing back. The filters, the selection and the export still work on the whole list. */
const PAGE = 50;

const ROLES: Role[] = ['owner', 'admin', 'editor', 'moderator'];
const STATES: AccountState[] = ['active', 'suspended', 'blocked', 'pending'];

export function AdminUsers() {
  const c = useAdminCopy();
  const { lang } = useI18n();
  const u = c.users;
  /* لا أسماء مخترعة على الشاشة: صاحب الحساب يُعرَّف بمرجع حسابه، والمالك وحده باسمه لأنه هو. */
  const who = (r: AdminUser) => (r.role === 'owner' ? r.name : '#U-' + r.id.replace(/^u-/, ''));
  const [rows, setRows] = useState<AdminUser[] | null>(() => adminData.users());
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [role, setRole] = useState<Role | 'all'>('all');
  const [state, setState] = useState<AccountState | 'all'>('all');
  const [picked, setPicked] = useState<string[]>([]);
  const [page, setPage] = useState(0);

  const { s } = useStore();

  const load = useCallback(() => {
    setFailed(false);
    if (s.stress) {
      /* The heavy set's two thousand members, shaped exactly the way the services layer returns them, so the
         table under load is the same table. */
      const roles: Role[] = ['owner', 'admin', 'editor', 'moderator'];
      const states: AccountState[] = ['active', 'suspended', 'blocked', 'pending'];
      const plans: PlanId[] = ['single', 'twoMonth', 'year', 'kids', 'none'];
      setRows(
        stressData().members.map((m, i) => ({
          id: m.author.key,
          name: m.author.name,
          email: m.author.handle.toLowerCase() + '@example.com',
          role: roles[i % roles.length],
          plan: plans[i % plans.length],
          state: states[i % states.length],
          joinedAt: m.joined.slice(0, 10),
          lastSeenAt: m.joined.slice(0, 10),
          lessonsDone: i % 40,
        })),
      );
      return;
    }
    adminApi
      .users()
      .then((list) => setRows(list))
      .catch(() => setFailed(true));
  }, [s.stress]);

  useEffect(load, [load]);

  const list = useMemo(() => {
    if (!rows) return [];
    const term = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (term === '' || r.name.toLowerCase().includes(term) || r.email.toLowerCase().includes(term)) &&
        (role === 'all' || r.role === role) &&
        (state === 'all' || r.state === state),
    );
  }, [rows, q, role, state]);

  /* A filter that changes while the reader is on page nine should put them back on the first page, not on an
     empty one. */
  useEffect(() => {
    setPage(0);
  }, [q, role, state]);

  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const current = Math.min(page, pages - 1);
  const pageRows = list.slice(current * PAGE, current * PAGE + PAGE);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const setStateFor = (ids: string[], next: AccountState) =>
    setRows((rs) => (rs ? rs.map((r) => (ids.includes(r.id) ? { ...r, state: next } : r)) : rs));

  const head = (
    <div className="card flex flex-col gap-2 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={u.search}
          aria-label={u.search}
          className="h-10 min-w-[180px] max-w-[340px] flex-1 rounded-[8px] border border-line bg-surface2 px-2.5 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3 focus:border-gold/60"
        />
        <button
          type="button"
          onClick={() =>
            save('luxa-users.csv', [
              ['account', 'email', 'role', 'plan', 'state', 'joined', 'lastSeen', 'lessons'],
              ...list.map((r) => [who(r), r.email, r.role, r.plan, r.state, r.joinedAt, r.lastSeenAt, String(r.lessonsDone)]),
            ])
          }
          className="h-9 rounded-[8px] border border-gold/45 bg-surface2 px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
        >
          {u.export}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <span className="me-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">{u.roleLabel}</span>
        {(['all', ...ROLES] as (Role | 'all')[]).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRole(r)}
            aria-pressed={role === r}
            className={
              'min-h-7 hit44 rounded-full border px-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
              (role === r ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line text-ink3')
            }
          >
            {r === 'all' ? u.allRoles : u.roles[r]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <span className="me-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">{u.stateLabel}</span>
        {(['all', ...STATES] as (AccountState | 'all')[]).map((s) => (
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
            {s === 'all' ? u.allStates : u.states[s]}
          </button>
        ))}
      </div>

      {/* #152: كل دور وما يفتحه مكتوبًا على الشاشة نفسها، فالدور ليس اسمًا بلا معنى. */}
      <section aria-label={u.scopeTitle} className="rounded-[9px] border border-line bg-surface2 px-2.5 py-2">
        <b className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{u.scopeTitle}</b>
        <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
          {(['owner', 'admin', 'editor', 'moderator'] as Role[]).map((r) => (
            <li key={r} className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">
              <b className="font-semibold text-ink2">{u.roles[r]}</b> · {u.roleDef[r]}
              <span className="block text-[calc(9.5px*var(--ui-scale,1))] text-ink3/80">{ROLE_SECTIONS[r].map((k) => c.nav[k]).join('، ')}</span>
            </li>
          ))}
        </ul>
      </section>

      {picked.length === 0 ? null : (
        <div className="flex flex-wrap items-center gap-2 rounded-[8px] border border-gold/40 bg-gold/[0.07] px-2.5 py-2">
          <span className="text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright">{fill(u.selected, { n: picked.length })}</span>
          <button
            type="button"
            onClick={() => {
              setStateFor(picked, 'suspended');
              setPicked([]);
            }}
            className="ms-auto h-7 rounded-[7px] border border-line bg-surface px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2"
          >
            {u.suspend}
          </button>
          <button
            type="button"
            onClick={() => {
              setStateFor(picked, 'active');
              setPicked([]);
            }}
            className="h-7 rounded-[7px] border border-line bg-surface px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2"
          >
            {u.activate}
          </button>
          <button
            type="button"
            onClick={() => setPicked([])}
            className="h-7 rounded-[7px] px-2 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink3"
          >
            {u.clear}
          </button>
        </div>
      )}
    </div>
  );

  const statePill = (s: AccountState) => {
    const tone =
      s === 'active'
        ? 'border-gold/45 text-goldBright'
        : s === 'blocked'
          ? 'border-danger/50 text-danger'
          : 'border-line text-ink3';
    return <span className={'rounded-full border px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' + tone}>{u.states[s]}</span>;
  };

  return (
    <AdminShell section="users" title={u.title}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{u.lead}</p>
        {head}

        {failed ? (
          <div className="card flex flex-col items-center gap-2 p-6">
            <span className="text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{u.error}</span>
            <button
              type="button"
              onClick={load}
              className="h-9 rounded-[8px] border border-gold/45 bg-surface2 px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
            >
              {u.retry}
            </button>
          </div>
        ) : rows === null ? (
          <div className="card flex flex-col gap-2 p-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-[7px] bg-surface2" aria-hidden="true" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <p className="card m-0 py-10 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{u.empty}</p>
        ) : (
          <>
            <div className="card hidden overflow-hidden p-0 lg:block">
              <table className="w-full border-collapse text-start">
                <thead>
                  <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                    <th className="w-8 p-2">
                      <input
                        type="checkbox"
                        aria-label={u.selectAll}
                        checked={list.length > 0 && list.every((r) => picked.includes(r.id))}
                        ref={(el) => {
                          if (el) el.indeterminate = picked.length > 0 && !list.every((r) => picked.includes(r.id));
                        }}
                        onChange={(e) => setPicked(e.target.checked ? list.map((r) => r.id) : [])}
                      />
                    </th>
                    <th className="p-2 text-start font-semibold">{u.cols.name}</th>
                    <th className="p-2 text-start font-semibold">{u.cols.role}</th>
                    <th className="p-2 text-start font-semibold">{u.cols.plan}</th>
                    <th className="p-2 text-start font-semibold">{u.cols.state}</th>
                    <th className="p-2 text-start font-semibold">{u.cols.joined}</th>
                    <th className="p-2 text-start font-semibold">{u.cols.lastSeen}</th>
                    <th className="w-20 p-2" />
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => (
                    <tr key={r.id} className="border-b border-line last:border-0">
                      <td className="p-2">
                        <input
                          type="checkbox"
                          checked={picked.includes(r.id)}
                          onChange={() => toggle(r.id)}
                          aria-label={who(r)}
                          className="h-3.5 w-3.5 accent-[#c9a227]"
                        />
                      </td>
                      <td className="max-w-[190px] p-2">
                        <b dir={r.role === 'owner' ? undefined : 'ltr'} className={'block truncate font-bold text-ink ' + (r.role === 'owner' ? '' : 'font-en ') + 'text-[calc(11.5px*var(--ui-scale,1))]'}>{who(r)}</b>
                        <span dir="ltr" className="block truncate text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                          {r.email}
                        </span>
                      </td>
                      <td className="p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{u.roles[r.role]}</td>
                      <td className="p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{u.plans[r.plan]}</td>
                      <td className="p-2">{statePill(r.state)}</td>
                      <td dir="ltr" className="p-2 font-en text-[calc(10px*var(--ui-scale,1))] text-ink3">
                        {dateLabel(r.joinedAt, lang)}
                      </td>
                      <td dir="ltr" className="p-2 font-en text-[calc(10px*var(--ui-scale,1))] text-ink3">
                        {dateLabel(r.lastSeenAt, lang)}
                      </td>
                      <td className="p-2 text-end">
                        <Link to={'/admin/users/' + r.id} className="whitespace-nowrap text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright no-underline">
                          {u.open}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="m-0 flex list-none flex-col gap-2 p-0 lg:hidden">
              {pageRows.map((r) => (
                <li key={r.id} className="card flex flex-col gap-1.5 p-3">
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={picked.includes(r.id)}
                      onChange={() => toggle(r.id)}
                      aria-label={who(r)}
                      className="mt-1 h-3.5 w-3.5 flex-none accent-[#c9a227]"
                    />
                    <div className="min-w-0 flex-1">
                      <b dir={r.role === 'owner' ? undefined : 'ltr'} className={'block truncate font-bold text-ink ' + (r.role === 'owner' ? '' : 'font-en ') + 'text-[calc(12px*var(--ui-scale,1))]'}>{who(r)}</b>
                      <span dir="ltr" className="block truncate text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                        {r.email}
                      </span>
                    </div>
                    {statePill(r.state)}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[calc(10px*var(--ui-scale,1))] text-ink3">
                    <span>{u.roles[r.role]}</span>
                    <span>·</span>
                    <span>{u.plans[r.plan]}</span>
                    <span>·</span>
                    <span>{dateLabel(r.lastSeenAt, lang)}</span>
                  </div>
                  <Link to={'/admin/users/' + r.id} className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright no-underline">
                    {u.open}
                  </Link>
                </li>
              ))}
            </ul>
            {pages > 1 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{u.pageOf.replace('{n}', String(current + 1)).replace('{m}', String(pages))}</span>
                <div className="ms-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPage(Math.max(0, current - 1))}
                    disabled={current === 0}
                    className="min-h-8 rounded-[8px] border border-line bg-surface2 px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {u.prevPage}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage(Math.min(pages - 1, current + 1))}
                    disabled={current >= pages - 1}
                    className="min-h-8 rounded-[8px] border border-line bg-surface2 px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {u.nextPage}
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}

        <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{u.localNote}</p>
      </div>
    </AdminShell>
  );
}
