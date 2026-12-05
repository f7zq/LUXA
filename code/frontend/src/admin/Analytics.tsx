// The numbers page (phase 12): what the site did over the chosen range, this week against last, the changes worth a
// second look, when people are on, how the levels spread, who is busiest and who went quiet, and the signup cohorts.
// The page computes nothing it could get wrong: every figure comes from api.admin_stats, and the export downloads the
// CSV the server built.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { adminStats, adminExport, type AdminStats } from './api';

const METRICS = ['signups', 'active', 'lessons', 'xp', 'posts'] as const;
const RANGES = [7, 30, 90] as const;

/** A count as ten marks against the biggest number in the same list, so a bar needs no style attribute. */
const marks = (n: number, max: number): number => {
  if (max <= 0 || n <= 0) return 0;
  return Math.max(1, Math.round((n / max) * 10));
};

/** A source as a person reads it: direct and internal are words, any other source is the host itself. */
const sourceLabel = (source: string, t: (k: string) => string): string => {
  if (source === 'direct') return t('anSrc_direct');
  if (source === 'internal') return t('anSrc_internal');
  if (source === 'other') return t('anSrc_other');
  return source;
};

const dayLabel = (iso: string, lang: string): string => {
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' }).format(d);
};

export function Analytics() {
  const { t, lang } = useSettings();
  const { me } = useAuth();
  const staff = (me?.roles ?? []).some((r) => r === 'owner' || r === 'admin');
  useTitle(t('anTitle'));
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<AdminStats | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback((d: number) => {
    if (!staff) return;
    adminStats(d).then(setData).catch(() => setNote(t('errGeneric')));
  }, [staff, t]);
  useEffect(() => { load(days); }, [days, load]);

  // The daily rows are the last fourteen days of the range: enough to read a trend on a phone.
  const daily = useMemo(() => (data?.daily ?? []).slice(-14), [data]);
  const dailyMax = useMemo(() => Math.max(1, ...daily.map((d) => Math.max(d.active, d.signups))), [daily]);
  const hours = useMemo(() => [...(data?.hours ?? [])].sort((a, b) => b.n - a.n).slice(0, 6), [data]);
  const hoursMax = useMemo(() => Math.max(1, ...hours.map((h) => h.n)), [hours]);
  const levelMax = useMemo(() => Math.max(1, ...(data?.levels ?? []).map((l) => l.n)), [data]);
  const sourcesMax = useMemo(() => Math.max(1, ...(data?.sources ?? []).map((s) => s.n)), [data]);

  const save = async (kind: 'members' | 'xp' | 'activity') => {
    setBusy(kind);
    setNote('');
    try {
      const r = await adminExport(kind);
      const url = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'luxa-' + kind + '-' + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      URL.revokeObjectURL(url);
      setNote(t('anExported').replace('{n}', String(r.rows)).replace('{k}', t('anEx_' + kind)));
    } catch { setNote(t('errGeneric')); } finally { setBusy(''); }
  };

  if (!staff) return <div className="stack"><h1>{t('anTitle')}</h1><p>{t('anOnly')}</p></div>;

  const week = data?.week;
  return (
    <div className="stack">
      <h1>{t('anTitle')}</h1>
      <p className="muted">{t('anBody')}</p>
      <div className="row wrap">
        {RANGES.map((r) => (
          <button key={r} type="button" aria-pressed={days === r} className={'btn sm' + (days === r ? ' primary' : ' ghost')} onClick={() => setDays(r)}>
            {t('anDays').replace('{n}', String(r))}
          </button>
        ))}
      </div>
      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}
      {!data ? <div className="skeleton" /> : (
        <>
          <div className="card stack">
            <div className="row between"><b>{t('anWeek')}</b><span className="chip" dir="ltr">{week?.start}</span></div>
            <ul className="rows">
              {METRICS.map((k) => {
                const now = week?.now[k] ?? 0;
                const prev = week?.prev[k] ?? 0;
                const pct = prev > 0 ? Math.round(((now - prev) / prev) * 100) : null;
                return (
                  <li key={k}>
                    <span className="row between"><span>{t('an_' + k)}</span><b dir="ltr">{now + ' / ' + prev}</b></span>
                    <span className="row between">
                      <span className="muted tiny" dir="ltr">{t('anPrev') + ' ' + prev}</span>
                      <span className="chip" dir="ltr">{pct === null ? t('anNew') : (pct > 0 ? '+' : '') + pct + '%'}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="card stack">
            <b>{t('anAlerts')}</b>
            {data.alerts.length === 0 ? <span className="muted tiny">{t('anAlertsNone')}</span> : (
              <ul className="rows">
                {data.alerts.map((a, i) => (
                  <li key={i}>
                    <span className="row between"><span>{t('an_' + a.metric)}</span>
                      <span className="chip" dir="ltr">{(a.pct > 0 ? '+' : '') + Math.round(a.pct) + '%'}</span></span>
                    <span className="muted tiny" dir="ltr">{a.prev + ' → ' + a.now}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card stack">
            <b>{t('anDaily')}</b>
            <ul className="rows">
              {daily.map((d) => (
                <li key={d.day}>
                  <span className="row between"><span className="nowrap">{dayLabel(d.day, lang)}</span>
                    <span className="muted tiny" dir="ltr">{t('an_active') + ' ' + d.active + ' · ' + t('an_signups') + ' ' + d.signups}</span></span>
                  <div className="meter" role="img" aria-label={dayLabel(d.day, lang) + ' ' + d.active}>
                    {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < marks(d.active, dailyMax) ? 'on s3' : ''} />)}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="card stack">
            <b>{t('anHours')}</b>
            {hours.length === 0 ? <span className="muted tiny">{t('anNone')}</span> : (
              <ul className="rows">
                {hours.map((h) => (
                  <li key={h.hour}>
                    <span className="row between"><span dir="ltr">{String(h.hour).padStart(2, '0') + ':00'}</span><span className="muted tiny" dir="ltr">{h.n}</span></span>
                    <div className="meter" role="img" aria-label={String(h.hour)}>
                      {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < marks(h.n, hoursMax) ? 'on s3' : ''} />)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card stack">
            <b>{t('anSources')}</b>
            <p className="muted tiny">{t('anSourcesBody').replace('{n}', String(data.visits))}</p>
            {data.sources.length === 0 ? <span className="muted tiny">{t('anNoVisits')}</span> : (
              <>
                <ul className="rows">
                  {data.sources.map((s) => (
                    <li key={s.source}>
                      <span className="row between">
                        <span dir={s.source === 'direct' || s.source === 'internal' || s.source === 'other' ? undefined : 'ltr'}>{sourceLabel(s.source, t)}</span>
                        <span className="muted tiny" dir="ltr">{s.n}</span>
                      </span>
                      <div className="meter" role="img" aria-label={sourceLabel(s.source, t)}>
                        {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < marks(s.n, sourcesMax) ? 'on s3' : ''} />)}
                      </div>
                    </li>
                  ))}
                </ul>
                <b>{t('anPaths')}</b>
                <ul className="board">
                  {data.paths.map((p) => (
                    <li key={p.path} className="row between"><span dir="ltr">{p.path}</span><span className="muted tiny" dir="ltr">{p.n}</span></li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="card stack">
            <b>{t('anLevels')}</b>
            <ul className="rows">
              {data.levels.map((l) => (
                <li key={l.level}>
                  <span className="row between"><span>{t('anLevel').replace('{n}', String(l.level))}</span><span className="muted tiny" dir="ltr">{l.n}</span></span>
                  <div className="meter" role="img" aria-label={String(l.level)}>
                    {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < marks(l.n, levelMax) ? 'on s3' : ''} />)}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="card stack">
            <b>{t('anTop')}</b>
            {data.top.length === 0 ? <span className="muted tiny">{t('anNone')}</span> : (
              <ul className="board">
                {data.top.map((r, i) => (
                  <li key={i} className="row between"><span>{i + 1 + '. ' + r.name.name}</span><span dir="ltr">{r.xp}</span></li>
                ))}
              </ul>
            )}
          </div>

          <div className="card stack">
            <b>{t('anIdle')}</b>
            <p className="muted tiny">{t('anIdleBody').replace('{n}', String(data.idle))}</p>
            {data.idle_sample.length === 0 ? null : (
              <ul className="board">
                {data.idle_sample.map((r, i) => <li key={i} className="row between"><span>{r.name}</span><span className="muted tiny" dir="ltr">{r.username}</span></li>)}
              </ul>
            )}
          </div>

          <div className="card stack">
            <b>{t('anRetention')}</b>
            {data.retention.length === 0 ? <span className="muted tiny">{t('anNone')}</span> : (
              <ul className="rows">
                {data.retention.map((c) => (
                  <li key={c.week}>
                    <span className="row between"><span className="nowrap">{dayLabel(c.week, lang)}</span><span className="muted tiny" dir="ltr">{c.size}</span></span>
                    <span className="row between"><span className="muted tiny" dir="ltr">{t('anW1') + ' ' + c.w1 + ' · ' + t('anW2') + ' ' + c.w2 + ' · ' + t('anW3') + ' ' + c.w3}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card stack">
            <b>{t('anExport')}</b>
            <p className="muted tiny">{t('anExportBody')}</p>
            <div className="row wrap">
              {(['members', 'xp', 'activity'] as const).map((k) => (
                <button key={k} type="button" className="btn ghost sm" disabled={busy === k} onClick={() => void save(k)}>{t('anEx_' + k)}</button>
              ))}
            </div>
          </div>
        </>
      )}
      <div className="panelend" />
    </div>
  );
}
