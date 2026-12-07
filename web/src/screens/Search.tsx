import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Eyebrow } from '../ui/Eyebrow';

/* 26 · 89 — /search. بحث واحد على كل المحتوى: كلمات ودرس ومكتبة.
   الكتابة بترشّح فعلًا، وشرائح النوع بترشّح بالتصنيف، والعدّاد بيتحرّك معاهم. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

type Kind = 'word' | 'lesson' | 'library';

/* Every result opens the screen that holds it, so a search is a way into the app and not a list to look at. */
type Row = { kind: Kind; term: string; gloss: string; en: { term: string; gloss: string }; sub: string; kw: string; to: string };

/* Each row carries its own English wording, because these results are sample content rather than dictionary
   strings: an English screen has to show English results instead of Arabic ones sitting inside it. The search
   text matches either language, so the same query works whichever language the reader is in. */
const RESULTS: Row[] = [
  { kind: 'word', term: 'context', gloss: 'السياق', en: { term: 'context', gloss: 'the context' }, sub: 'r1', kw: 'context سياق context', to: '/dictionary' },
  { kind: 'word', term: 'content', gloss: 'المحتوى', en: { term: 'content', gloss: 'the content' }, sub: 'r2', kw: 'content محتوى context', to: '/dictionary' },
  { kind: 'lesson', term: 'كلمات في السياق', gloss: '', en: { term: 'Words in context', gloss: '' }, sub: 'r3', kw: 'context سياق كلمات lesson', to: '/lesson/new-word' },
  { kind: 'library', term: 'إزاي نتعلم من السياق مش من الحفظ', gloss: '', en: { term: 'Learning from context, not memorising', gloss: '' }, sub: 'r4', kw: 'context سياق تعلم article', to: '/library/story' },
  { kind: 'lesson', term: 'المفردات اللي بتتشابه', gloss: '', en: { term: 'Words that look alike', gloss: '' }, sub: 'r5', kw: 'context مفردات lesson', to: '/practice' },
];

const KINDS: Kind[] = ['word', 'lesson', 'library'];
type K = keyof typeof import('../content/strings.en').en.searchPage;

export function Search() {
  const { t, lang } = useI18n();
  const d = t.searchPage;
  const { s, rememberSearch, forgetSearches } = useStore();
  /* a search that arrives from another screen carries its term in the address, so the field opens on it
     instead of on the sample word */
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? 'context');
  const [kind, setKind] = useState<Kind | 'all'>('all');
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

  const counts = useMemo(() => {
    const byKind = { all: matched.length, word: 0, lesson: 0, library: 0 } as Record<Kind | 'all', number>;
    for (const r of matched) byKind[r.kind] += 1;
    return byKind;
  }, [matched]);

  return (
    <Shell path="/search">
      <div className="flex flex-col gap-3">
        <header className="flex flex-col gap-1 pt-1">
          <div className="flex flex-col items-end gap-1 md:flex-row-reverse md:items-baseline md:justify-between">
            <h1 className="m-0 text-title font-bold text-ink">{d.title}</h1>
            <Eyebrow ar="" en={d.kicker} />
          </div>
          <span className="text-end text-[10.5px] leading-[1.7] text-ink3">{d.sub}</span>
        </header>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={submit}
            className="grid min-h-10 flex-none place-items-center rounded-[9px] bg-goldgrad px-4 text-[11px] font-bold text-goldInk"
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
              className="min-w-0 flex-1 bg-transparent text-[11.5px] text-ink outline-none placeholder:text-ink3/70"
            />
            {q ? (
              <button type="button" onClick={() => setQ('')} aria-label={d.clear} className="flex-none text-ink3">
                <Icon name="close" size={12} />
              </button>
            ) : null}
          </div>
        </div>

        <span className="text-end text-[10px] text-ink3">
          {fill(d[('results_' + new Intl.PluralRules(lang).select(shown.length)) as K], { n: shown.length })}
        </span>

        {shown.length ? (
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
                  <b className="block text-[12px] font-bold text-ink">
                    {label.gloss ? label.term + ' · ' + label.gloss : label.term}
                  </b>
                  <span className="mt-0.5 block text-[10px] leading-[1.7] text-ink3">{d[r.sub as K]}</span>
                </div>
                <span className="mt-0.5 flex-none rounded-full border border-line px-2 py-0.5 text-[9px] font-semibold text-ink3">
                  {d[('kind_' + r.kind) as K]}
                </span>
              </Link>
              );
            })}
          </section>
        ) : (
          <p className="m-0 rounded-[10px] border border-line bg-surface px-3.5 py-4 text-center text-[10.5px] text-ink3">
            {d.empty}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <span className="text-[9.5px] text-ink3">{d.filterLabel}</span>
          {(['all', ...KINDS] as const).map((k) => (
            <button
              key={k}
              type="button"
              data-kind={k}
              onClick={() => setKind(k)}
              className={
                'min-h-8 rounded-full border px-3 text-[10px] font-semibold ' +
                (kind === k ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line text-ink3')
              }
            >
              {k === 'all' ? d.all : d[('kind_' + k) as K]}
              <span className={'ms-1.5 ' + (kind === k ? 'text-goldBright/70' : 'text-ink3')}>{counts[k]}</span>
            </button>
          ))}
        </div>

        {s.recentSearches.length ? (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <span className="text-[9.5px] text-ink3">{d.recent}</span>
            {s.recentSearches.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setQ(r);
                  field.current?.focus();
                }}
                className="min-h-8 rounded-full border border-line px-3 text-[10px] font-semibold text-ink2"
              >
                {r}
              </button>
            ))}
            <button type="button" onClick={forgetSearches} className="text-[10px] font-semibold text-goldBright">
              {d.clearRecent}
            </button>
          </div>
        ) : null}
      </div>
    </Shell>
  );
}
