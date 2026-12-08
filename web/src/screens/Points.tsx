import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { useStore, REWARD } from '../store';
import { num, smallOrdinal } from '../lib/numbers';
import { zero } from '../lib/zero';

/* The points screen: what the reader holds, how it is earned, and what moved it lately. Every figure comes from
   the store and the award table the rest of the build already uses, so nothing here is a made-up number. With no
   server the log lives in this browser, and the screen says so. */

const RULES: { key: 'word' | 'practice' | 'game' | 'lesson' | 'assessment'; n: number }[] = [
  { key: 'word', n: REWARD.word },
  { key: 'practice', n: REWARD.practice },
  { key: 'game', n: REWARD.game },
  { key: 'lesson', n: REWARD.lesson },
  { key: 'assessment', n: REWARD.assessment },
];

/** One level is 100 points: the same step the account card already uses. */
const LEVEL_STEP = 100;

/* Points come from learning activity, never from posts, so each row opens the screen that earned it. */
const SOURCE = { word: '/lesson/new-word', practice: '/review', game: '/games', lesson: '/lesson', assessment: '/daily-assessment' } as const;

export function Points({ embedded = false }: { embedded?: boolean } = {}) {
  const { t, lang } = useI18n();
  const d = t.pointsPage;
  const { s } = useStore();
  const level = 1 + Math.floor(s.points / LEVEL_STEP);
  const into = s.points % LEVEL_STEP;
  const [fType, setFType] = useState<'all' | keyof typeof SOURCE>('all');
  const [fPeriod, setFPeriod] = useState<'all' | 'today' | 'week'>('all');
  const all = s.pointLog ?? [];
  const log = all.filter((e) => {
    if (fType !== 'all' && e.label !== fType) return false;
    if (fPeriod === 'all') return true;
    const age = Date.now() - new Date(e.at).getTime();
    return fPeriod === 'today' ? new Date(e.at).toDateString() === new Date().toDateString() : age <= 7 * 86400000;
  });
  const selectCls = 'h-11 min-w-0 flex-1 rounded-[10px] border border-line bg-surface2 px-2 text-sm2 text-ink';
  const when = (at: string) =>
    new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(at));

  const body = (
      <div className="flex flex-col gap-3">
        <section className="card p-4">
          <span className="text-meta text-ink3">{d.balance}</span>
          <div className="mt-1 flex items-end gap-2">
            <b className="font-en text-[calc(34px*var(--ui-scale,1))] font-bold leading-none text-ink">{s.points === 0 ? zero(lang).noPoints : num(s.points, lang)}</b>
            {s.points === 0 ? null : <span className="pb-1 text-meta text-ink3">{d.unit}</span>}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 text-meta text-ink2">
            <span>
              {d.level} <b>{smallOrdinal(level, lang)}</b>
            </span>
            <span className="min-w-0 truncate">{d.next.replace('{n}', num(LEVEL_STEP - into, lang))}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface2">
            <i className="block h-full rounded-full bg-goldgrad" style={{ width: into + '%' }} />
          </div>
        </section>

        <section className="card p-4">
          <h2 className="m-0 text-base2 font-bold">{d.how}</h2>
          <ul className="m-0 mt-2 flex list-none flex-col p-0">
            {RULES.map((r, i) => (
              <li
                key={r.key}
                className={'flex items-center justify-between gap-2 py-2 text-sm2 ' + (i ? 'border-t border-line' : '')}
              >
                <span className="text-ink2">{d.earned[r.key]}</span>
                <b className="flex-none font-en text-goldBright">+{num(r.n, lang)}</b>
              </li>
            ))}
          </ul>
          <p className="m-0 mt-2 border-t border-line pt-2 text-meta leading-[1.9] text-ink3">{d.keep}</p>
          <p className="m-0 text-meta leading-[1.9] text-ink3">{d.cap}</p>
        </section>

        <section className="card p-4">
          <h2 className="m-0 text-base2 font-bold">{d.history}</h2>
          {all.length > 0 ? (
            <div className="mt-2 flex gap-2">
              <select aria-label={d.fType} value={fType} onChange={(e) => setFType(e.target.value as typeof fType)} className={selectCls}>
                <option value="all">{d.fAllTypes}</option>
                {RULES.map((r) => (
                  <option key={r.key} value={r.key}>{d.earned[r.key]}</option>
                ))}
              </select>
              <select aria-label={d.fPeriod} value={fPeriod} onChange={(e) => setFPeriod(e.target.value as typeof fPeriod)} className={selectCls}>
                <option value="all">{d.fAllTime}</option>
                <option value="today">{d.fToday}</option>
                <option value="week">{d.fWeek}</option>
              </select>
            </div>
          ) : null}
          {log.length === 0 ? (
            <p className="m-0 mt-2 text-meta leading-[1.9] text-ink3">{all.length === 0 ? d.empty : d.fNone}</p>
          ) : (
            <ul className="m-0 mt-2 flex list-none flex-col p-0">
              {log.slice(0, 12).map((e, i) => (
                <li key={e.id} className={i ? 'border-t border-line' : ''}>
                  <Link to={SOURCE[e.label]} className="flex min-h-[44px] items-center gap-2 py-2 text-sm2 no-underline">
                    <span className="min-w-0 flex-1 truncate text-ink2">{d.earned[e.label]}</span>
                    <span className="flex-none font-en text-[calc(10px*var(--ui-scale,1))] text-ink3">{when(e.at)}</span>
                    <b className="flex-none font-en text-goldBright">+{num(e.n, lang)}</b>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.9] text-ink3">
          {d.local}{' '}
          <Link to="/support" className="hit44 tap24 font-semibold text-goldBright">
            {d.howLink}
          </Link>
        </p>
      </div>
    );
  if (embedded) return body;
  return (
    <Shell path="/points" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{d.title}</h1>}>
      {body}
    </Shell>
  );
}
