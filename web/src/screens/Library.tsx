import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import type { IconName } from '../ui/icons';
import { useI18n } from '../i18n';
import { num } from '../lib/numbers';
import { useStore } from '../store';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';
import { zero } from '../lib/zero';

/* 78 · 79 — /library. فلتر بالتصنيف فوق القائمة، صفوف على الموبايل وكروت بصور متدرجة على الديسكتوب،
   وكارت «كمل القراءة» اللي بيوصل لمكان الوقوف. العناوين والمستويات والدقايق بيانات في الملف. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

type Kind = 'story' | 'dialog' | 'article';

type Item = {
  id: string;
  kind: Kind;
  titleAr: string;
  titleEn: string;
  level: string;
  minutes: number;
};

const ITEMS: Item[] = [
  { id: 'a1', kind: 'story', titleAr: 'الرحلة إلى أسوان', titleEn: 'The journey to Aswan', level: 'A2', minutes: 6 },
  { id: 'a2', kind: 'dialog', titleAr: 'في المقهى', titleEn: 'At the café', level: 'A1', minutes: 4 },
  { id: 'a3', kind: 'article', titleAr: 'لماذا نتعلم لغة جديدة؟', titleEn: 'Why learn a new language?', level: 'B1', minutes: 8 },
  { id: 'a4', kind: 'story', titleAr: 'رسالة من القاهرة', titleEn: 'A letter from Cairo', level: 'A2', minutes: 5 },
  { id: 'a5', kind: 'dialog', titleAr: 'يوم في السوق', titleEn: 'A day at the market', level: 'A2', minutes: 7 },
  { id: 'a6', kind: 'story', titleAr: 'العودة إلى الإسكندرية', titleEn: 'Back to Alexandria', level: 'B1', minutes: 9 },
];

const KIND_ICON: Record<Kind, IconName> = { story: 'book', dialog: 'message', article: 'quote' };

/* الكارت اللي فوق: نفس القصة الأولى، متوقفة عند 42% */
const CONTINUE = { id: 'a1', pct: 42 };

export function Library() {
  const { t, lang } = useI18n();
  const L = t.library;
  const nav = useNavigate();
  const [filter, setFilter] = useState<'all' | Kind>('all');
  const { s, toggleSavedWord, openLibraryItem } = useStore();
  /* The day's library number comes from the plan; the piece opens only while there is room left today. */
  const open = (id: string) => {
    if (openLibraryItem(id)) nav('/library/story');
  };

  const shown = filter === 'all' ? ITEMS : ITEMS.filter((i) => i.kind === filter);
  const kindName = (k: Kind) => (k === 'story' ? L.stories : k === 'dialog' ? L.dialogues : L.articles);
  const title = (i: Item) => (lang === 'ar' ? i.titleAr : i.titleEn);
  /* Where to continue is whatever the reader was last in; with nothing read yet it is the sample card. */
  const lastRead = Object.entries(s.reading).sort((a, b) => b[1].at.localeCompare(a[1].at))[0];
  const current = ITEMS.find((i) => i.id === (lastRead?.[0] ?? CONTINUE.id)) ?? ITEMS[0];
  /* No reading history means no percentage: the card invites a start instead of inventing 42%. */
  const currentPct = lastRead ? lastRead[1].pct : null;
  const finished = (currentPct ?? 0) >= 100;
  const state = (id: string) => {
    const r = s.reading[id];
    if (!r) return '';
    return r.pct >= 100 ? L.read : L.reading;
  };

  const chips: { key: 'all' | Kind; label: string }[] = [
    { key: 'all', label: L.all },
    { key: 'story', label: L.stories },
    { key: 'dialog', label: L.dialogues },
    { key: 'article', label: L.articles },
  ];

  const meta = (i: Item) => (
    <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
      {kindName(i.kind)} · {fill(L.levelValue, { l: i.level })} · {fill(L.minutes, { n: i.minutes })}
    </span>
  );

  return (
    <Shell path="/library" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{L.title}</h1>}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.9] text-ink3">{L.subtitle}</p>

        <section className="card-warm hidden items-center gap-4 px-4 py-3.5 lg:flex">
          <div className="min-w-0 flex-1">
            <Eyebrow ar={currentPct === null ? L.startKicker : finished ? L.doneKicker : L.continueKickerAr} en={currentPct === null ? L.startKicker : finished ? L.doneKicker : L.continueKicker} />
            <b className="mt-0.5 block text-[calc(14px*var(--ui-scale,1))] font-bold text-ink">{title(current)}</b>
            <div className="mt-1">{meta(current)}</div>
            {currentPct === null ? (
              <span className="mt-1 block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{L.notStarted}</span>
            ) : (
              <>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface3">
                  <span className="block h-full rounded-full bg-goldgrad" style={{ width: `${currentPct}%` }} />
                </div>
                <span className="mt-0.5 block text-end text-[calc(9px*var(--ui-scale,1))] text-ink3">
                  {finished ? L.finished : fill(L.stoppedAt, { n: num(currentPct, lang) })}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => open(current.id)}
            className="h-10 flex-none rounded-[10px] border border-lineWarm bg-surface px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink"
          >
            {currentPct === null ? L.startCta : L.continueCta}
          </button>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setFilter(c.key)}
              aria-pressed={filter === c.key}
              className={
                'rounded-full px-3.5 py-1.5 text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
                (filter === c.key
                  ? 'bg-goldgrad text-goldInk'
                  : 'border border-line bg-surface text-ink2 hover:text-ink')
              }
            >
              {c.label}
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <p className="card m-0 p-4 text-center text-[calc(11px*var(--ui-scale,1))] text-ink3">{L.empty}</p>
        ) : (
          <>
            {/* الموبايل: صفوف */}
            <div className="flex flex-col gap-2.5 lg:hidden">
              {shown.map((i) => (
                <button
                  key={i.id}
                  type="button"
                  onClick={() => open(i.id)}
                  className="card flex items-center gap-2.5 p-3 text-start"
                >
                  <span
                    className="relative grid h-10 w-10 flex-none place-items-center overflow-hidden rounded-[9px] border border-gold/30 bg-gradient-to-br from-surface2 via-surface to-surface3 text-goldBright"
                  >
                    <span
                      aria-hidden
                      className="absolute inset-0"
                      style={{ background: 'radial-gradient(120% 90% at 80% 0%, rgba(212,175,55,0.18), transparent 65%)' }}
                    />
                    <Icon name={KIND_ICON[i.kind]} size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{title(i)}</b>
                    <span className="mt-0.5 block">{meta(i)}</span>
                  </span>
                  {state(i.id) ? (
                    <span className="flex-none rounded-full border border-gold/45 px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright">
                      {state(i.id)}
                    </span>
                  ) : null}
                  <span className="flex-none text-ink3">
                    <Icon name="chevron" size={14} />
                  </span>
                </button>
              ))}
            </div>

            {/* الديسكتوب: شبكة كروت */}
            <div className="hidden gap-3 lg:grid lg:grid-cols-3">
              {shown.map((i) => (
                <button
                  key={i.id}
                  type="button"
                  onClick={() => open(i.id)}
                  className="card overflow-hidden p-0 text-start"
                >
                  <span className="relative grid h-[96px] place-items-center overflow-hidden bg-gradient-to-br from-surface2 via-surface to-surface3">
                    <span
                      aria-hidden
                      className="absolute inset-0"
                      style={{ background: 'radial-gradient(120% 90% at 82% 0%, rgba(212,175,55,0.16), transparent 62%)' }}
                    />
                    <span className="absolute start-2.5 top-2 rounded-full border border-gold/40 px-1.5 py-0.5 text-[calc(8.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                      {fill(L.levelValue, { l: i.level })}
                    </span>
                    <span className="grid h-10 w-10 place-items-center rounded-[10px] border border-gold/35 bg-bg/50 text-goldBright">
                      <Icon name={KIND_ICON[i.kind]} size={17} />
                    </span>
                    <span className="absolute bottom-2 end-2.5 text-[calc(8.5px*var(--ui-scale,1))] text-ink3">{kindName(i.kind)}</span>
                  </span>
                  <span className="flex flex-col gap-1 p-3">
                    <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{title(i)}</b>
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{fill(L.minutes, { n: i.minutes })}</span>
                      {state(i.id) ? (
                        <span className="rounded-full border border-gold/45 px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright">
                          {state(i.id)}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        <section className="card flex flex-col p-0">
          <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
            <span className="font-en text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{s.wordsSaved.length === 0 ? zero(lang).dash : s.wordsSaved.length}</span>
            <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{L.savedTitle}</h2>
          </div>
          {s.wordsSaved.length === 0 ? (
            <p className="m-0 px-3.5 py-4 text-center text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{L.savedEmpty}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {s.wordsSaved.map((w, i) => (
                <li key={w.word} className={'flex items-center gap-2.5 px-3.5 py-2.5 ' + (i ? 'border-t border-line' : '')}>
                  <button
                    type="button"
                    data-unsave={w.word}
                    onClick={() => toggleSavedWord(w)}
                    aria-label={w.word}
                    className="grid h-7 w-7 flex-none place-items-center rounded-full border border-line text-ink3"
                  >
                    <Icon name="close" size={12} />
                  </button>
                  <span className="min-w-0 flex-1 text-end">
                    <b className="block font-en text-[calc(12px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
                      {w.word}
                    </b>
                    <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] text-ink3">{lang === 'ar' ? w.ar : w.en}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <NextSteps
        rows={[
            { to: '/dictionary', icon: 'search', label: t.dictionary.title },
            { to: '/library/story', icon: 'book', label: t.library.stories },
            { to: '/review', icon: 'layers', label: t.review.title },
        ]}
      />
    </Shell>
  );
}
