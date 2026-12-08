import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { stripHandle } from '../lib/mentions';
import { useStore } from '../store';
import { SEARCH_ROWS, KINDS, type Kind, type SearchRow } from '../lib/searchIndex';
import { members } from '../content/members';
import { nearest } from '../lib/spell';
import { StressResults, StressStrip } from './stressParts';

/* 26 · 89 — /search. بحث واحد على كل المحتوى: كلمات ودرس ومكتبة.
   الكتابة بترشّح فعلًا، وشرائح النوع بترشّح بالتصنيف، والعدّاد بيتحرّك معاهم. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

/* The rows live in one index the top bar's field reads too, so a word typed there finds what this page finds. */
type Row = SearchRow;
const RESULTS: SearchRow[] = SEARCH_ROWS;
type K = keyof typeof import('../content/strings.en').en.searchPage;

export function Search() {
  const { t, lang } = useI18n();
  const d = t.searchPage;
  const { s, rememberSearch, forgetSearches } = useStore();
  /* a search that arrives from another screen carries its term in the address, so the field opens on it
     instead of on the sample word */
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [kind, setKind] = useState<Kind | 'all'>('all');
  /* members are their own tab: a person and a piece of content are two different answers, so the screen never
     mixes them in one list */
  const [view, setView] = useState<'content' | 'members'>('content');
  const field = useRef<HTMLInputElement>(null);
  const submit = () => {
    rememberSearch(q);
    field.current?.blur();
  };

  /* The wording of a result in the language on screen. */
  const pick = (r: Row) => (lang === 'ar' ? { term: r.term, gloss: r.gloss } : r.en);

  /* what the field matches, before the kind narrows it: the same test feeds the list and the count on each
     filter, so a filter never promises a number the list does not show */
  const matched = useMemo(() => {
    const term = q.trim().toLowerCase();
    return RESULTS.filter((r) => {
      const text = [r.term, r.gloss, r.en.term, r.en.gloss, r.kw, d[r.sub as K]].join(' ').toLowerCase();
      return term === '' || text.includes(term);
    });
  }, [q, d]);

  const shown = useMemo(() => (kind === 'all' ? matched : matched.filter((r) => r.kind === kind)), [matched, kind]);

  /* Before a letter is typed the screen offers the paths that were opened last, named the way the index names
     them, so the reader goes back where they were without searching for it */
  const emptyQ = q.trim() === '';
  const recentOpened = useMemo(() => {
    if (!emptyQ) return [];
    const byTo = new Map(RESULTS.map((r) => [r.to, r]));
    return (s.recentOpens ?? [])
      .map((o) => byTo.get(o.to))
      .filter((r): r is Row => !!r)
      .slice(0, 3);
  }, [emptyQ, s.recentOpens]);

  /* a search that finds nothing offers the nearest word the index carries, in the language on screen */
  const suggestion = useMemo(() => {
    if (shown.length > 0 || q.trim().length < 2) return null;
    const words = new Set<string>();
    for (const r of RESULTS) {
      words.add(lang === 'ar' ? r.term : r.en.term);
      for (const k of r.kw.split(/\s+/)) if (k) words.add(k);
    }
    return nearest(q, [...words]);
  }, [shown.length, q, lang]);

  /* suggestions while typing: the communities the hub already lists and the members the app already shows,
     so a suggestion never names a place or a person the reader cannot open */
  const sugCommunities = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return [];
    return t.communities.cards.filter((c) => (c.name + ' ' + c.sub).toLowerCase().includes(term)).slice(0, 3);
  }, [q, t]);
  const sugMembers = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return [];
    return members
      .filter((m) => (t.members[m.key].name + ' ' + m.handle).toLowerCase().includes(term))
      .slice(0, 3);
  }, [q, t]);

  /* the members the field matches, on the same test the content list uses */
  const memberMatches = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return members.filter((m) => (t.members[m.key].name + ' ' + m.handle).toLowerCase().includes(term));
  }, [q, t]);

  /* the number the count line and the tab chips both read */
  const countN = view === 'content' ? shown.length : memberMatches.length;

  const counts = useMemo(() => {
    const byKind = { all: matched.length, word: 0, lesson: 0, library: 0 } as Record<Kind | 'all', number>;
    for (const r of matched) byKind[r.kind] += 1;
    return byKind;
  }, [matched]);

  return (
    <Shell path="/search" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{d.title}</h1>}>
      <div className="flex flex-col gap-3">


        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={submit}
            className="grid min-h-10 flex-none place-items-center rounded-[9px] bg-goldgrad px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk"
          >
            {d.searchBtn}
          </button>
          <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-[9px] border border-line bg-surface2 px-3">
            <span className="flex-none text-ink3">
              <Icon name="search" size={13} />
            </span>
            <input
              ref={field}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
              }}
              placeholder={d.placeholder}
              aria-label={d.placeholder}
              className="min-w-0 flex-1 -my-[11px] bg-transparent py-[11px] text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3/70"
            />
            {q ? (
              <button type="button" onClick={() => setQ('')} aria-label={d.clear} className="flex-none text-ink3">
                <Icon name="close" size={12} />
              </button>
            ) : null}
          </div>
        </div>

        {s.stress || emptyQ ? null : (
          <div className="flex items-center gap-1.5" data-search-tabs="1">
            {(['content', 'members'] as const).map((v) => (
              <button
                key={v}
                type="button"
                data-tab={v}
                onClick={() => setView(v)}
                className={
                  'min-h-8 rounded-full border px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                  (view === v ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line text-ink3')
                }
              >
                {v === 'content' ? d.tabContent : d.tabMembers}
                <span className={'ms-1.5 ' + (view === v ? 'text-goldBright/70' : 'text-ink3')}>
                  {v === 'content' ? shown.length : memberMatches.length}
                </span>
              </button>
            ))}
          </div>
        )}

        {!s.stress && view === 'content' && (sugCommunities.length > 0 || sugMembers.length > 0) ? (
          <section className="card flex flex-col p-0" data-suggest="1">
            {sugCommunities.length ? (
              <div className="flex flex-col">
                <span className="px-3.5 pb-1 pt-2.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
                  {d.sugCommunities}
                </span>
                {sugCommunities.map((c) => (
                  <Link
                    key={c.name}
                    to="/communities?tab=hub"
                    data-sug-community={c.name}
                    className="flex items-center gap-2.5 px-3.5 py-2.5"
                  >
                    <span className="flex-none text-ink3">
                      <Icon name="arrowUpRight" size={12} />
                    </span>
                    <span className="min-w-0 flex-1 text-end text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{c.name}</span>
                    <span className="flex-none text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{c.sub}</span>
                  </Link>
                ))}
              </div>
            ) : null}
            {sugMembers.length ? (
              <div className={'flex flex-col' + (sugCommunities.length ? ' border-t border-line' : '')}>
                <span className="px-3.5 pb-1 pt-2.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
                  {d.sugMembers}
                </span>
                {sugMembers.map((m) => (
                  <Link
                    key={m.handle}
                    to={'/u/' + m.handle}
                    data-sug-member={m.handle}
                    className="flex items-center gap-2.5 px-3.5 py-2.5"
                  >
                    <span className="flex-none text-ink3">
                      <Icon name="arrowUpRight" size={12} />
                    </span>
                    <span className="min-w-0 flex-1 text-end text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{t.members[m.key].name}</span>
                    <bdi dir="ltr" className="flex-none font-en text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{stripHandle(m.handle)}</bdi>
                  </Link>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        <StressStrip />
        <div className={'flex flex-wrap items-center justify-end gap-1.5' + (s.stress || emptyQ || view === 'members' || shown.length === 0 ? ' hidden' : '')}>
          <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{d.filterLabel}</span>
          {(['all', ...KINDS] as const).map((k) => (
            <button
              key={k}
              type="button"
              data-kind={k}
              onClick={() => setKind(k)}
              className={
                'min-h-8 rounded-full border px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                (kind === k ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line text-ink3')
              }
            >
              {k === 'all' ? d.all : d[('kind_' + k) as K]}
              <span className={'ms-1.5 ' + (kind === k ? 'text-goldBright/70' : 'text-ink3')}>{counts[k]}</span>
            </button>
          ))}
        </div>

        {s.stress || emptyQ || countN === 0 ? null : (
          <span className="text-end text-[calc(10px*var(--ui-scale,1))] text-ink3">
            {fill(d[('results_' + new Intl.PluralRules(lang).select(countN)) as K], { n: countN })}
          </span>
        )}

        {s.stress ? (
          <StressResults q={q} />
        ) : emptyQ ? (
          recentOpened.length ? (
            <section className="card flex flex-col p-0" data-recent-opened="1">
              <span className="px-3.5 pb-1 pt-2.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
                {d.recentOpened}
              </span>
              {recentOpened.map((r, i) => (
                <Link
                  key={r.to}
                  to={r.to}
                  data-recent-to={r.to}
                  className={'flex items-center gap-2.5 px-3.5 py-2.5' + (i ? ' border-t border-line' : '')}
                >
                  <span className="flex-none text-ink3">
                    <Icon name="arrowUpRight" size={12} />
                  </span>
                  <span className="min-w-0 flex-1 text-end text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">
                    {pick(r).gloss ? pick(r).term + ' · ' + pick(r).gloss : pick(r).term}
                  </span>
                  <span className="flex-none rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink3">
                    {d[('kind_' + r.kind) as K]}
                  </span>
                </Link>
              ))}
            </section>
          ) : null
        ) : view === 'members' ? (
          memberMatches.length ? (
            <section className="card flex flex-col p-0" data-member-results="1">
              {memberMatches.map((m, i) => (
                <Link
                  key={m.handle}
                  to={'/u/' + m.handle}
                  data-member-row={m.handle}
                  className={'flex items-center gap-2.5 px-3.5 py-3' + (i ? ' border-t border-line' : '')}
                >
                  <span className="mt-0.5 flex-none text-ink3">
                    <Icon name="arrowUpRight" size={12} />
                  </span>
                  <span className="min-w-0 flex-1 text-end text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">
                    {t.members[m.key].name}
                  </span>
                  <bdi dir="ltr" className="flex-none font-en text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                    {stripHandle(m.handle)}
                  </bdi>
                </Link>
              ))}
            </section>
          ) : (
            <p className="m-0 rounded-[10px] border border-line bg-surface px-3.5 py-4 text-center text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
              {d.membersEmpty}
            </p>
          )
        ) : shown.length ? (
          <section className="card flex flex-col p-0">
            {shown.map((r, i) => {
              const label = pick(r);
              return (
              <Link
                key={r.term}
                to={r.to}
                onClick={() => rememberSearch(q)}
                className={'flex items-start gap-2.5 px-3.5 py-3 ' + (i ? 'border-t border-line' : '')}
              >
                <span className="mt-0.5 flex-none text-ink3">
                  <Icon name="arrowUpRight" size={12} />
                </span>
                <div className="min-w-0 flex-1 text-end">
                  <b className="block text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">
                    {label.gloss ? label.term + ' · ' + label.gloss : label.term}
                  </b>
                  <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d[r.sub as K]}</span>
                </div>
                <span className="mt-0.5 flex-none rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink3">
                  {d[('kind_' + r.kind) as K]}
                </span>
              </Link>
              );
            })}
          </section>
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 py-4">
            <p className="m-0 text-center text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.empty}</p>
            {suggestion ? (
              <button
                type="button"
                data-didyoumean={suggestion}
                onClick={() => {
                  setQ(suggestion);
                  field.current?.focus();
                }}
                className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
              >
                {d.didYouMean} <bdi>{suggestion}</bdi>
                {d.didYouMeanTail}
              </button>
            ) : null}
          </div>
        )}

        {s.recentSearches.length ? (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{d.recent}</span>
            {s.recentSearches.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setQ(r);
                  field.current?.focus();
                }}
                className="min-h-8 rounded-full border border-line px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink2"
              >
                {r}
              </button>
            ))}
            <button type="button" onClick={forgetSearches} className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright">
              {d.clearRecent}
            </button>
          </div>
        ) : null}
      </div>
    </Shell>
  );
}
