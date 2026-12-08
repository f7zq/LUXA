import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { nextExercise } from '../lib/nextExercise';
import { useI18n } from '../i18n';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';
import { LessonStep, LessonSub } from '../ui/LiveNumbers';
import { useStore } from '../store';
import { num, optMark } from '../lib/numbers';
import { zero } from '../lib/zero';

/* 11 · 25 — /lesson. رحلتك التعليمية: هيرو «تابع من حيث وقفت»، المستويات، والوحدات بخطوات الدروس
   (عيب 18: الأرقام بترتيبها الصح، وعيب 32: كل وحدة بتفتح خطواتها). */

export function Lesson() {
  const { t, lang } = useI18n();
  const l = t.lesson;
  const nav = useNavigate();
  const { s } = useStore();
  /* the levels are a curriculum outline: only what the reader finished fills them in */
  const done = s.lessonsDone.length;
  const PER_LEVEL = 12;
  const [open, setOpen] = useState<string | null>('u3');

  return (
    <Shell path="/lesson" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{l.title}</h1>}>
      <div className="flex flex-col gap-3">

        <section className="card overflow-hidden p-0">
          <div className="flex flex-col gap-2 p-3.5">
            <Eyebrow ar="" en={l.hero.kicker} />
            <h2 className="m-0 text-[calc(15px*var(--ui-scale,1))] font-bold leading-snug text-ink">{l.hero.unit}</h2>
            <p className="m-0 leading-[1.9] text-ink2" style={{ fontSize: 'calc(11.5px * var(--read-scale, 1))' }}><LessonSub /></p>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface2">
                <div className="h-full rounded-full bg-goldgrad" style={{ width: '50%' }} />
              </div>
              <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3"><LessonStep /></span>
            </div>
            <button
              type="button"
              onClick={() => nav(nextExercise('lesson'))}
              className="mt-1 flex h-10 items-center justify-center gap-2 rounded-[11px] bg-goldgrad text-[calc(12px*var(--ui-scale,1))] font-bold text-goldInk"
            >
              {l.hero.resume}
              <Icon name="chevron" size={14} />
            </button>
          </div>
        </section>

        <section className="card p-3.5">
          <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{l.levelsTitle}</h2>
          <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
            {l.levels.map((v, i) => {
              const finished = Math.min(Math.max(done - i * PER_LEVEL, 0), PER_LEVEL);
              const current = Math.floor(done / PER_LEVEL) === i;
              const note =
                finished >= PER_LEVEL
                  ? l.levelDone
                  : current || finished > 0
                    ? finished === 0
                      ? zero(lang).notStarted
                      : l.levelProgress.replace('{a}', num(finished, lang)).replace('{b}', num(PER_LEVEL, lang))
                    : l.levelLocked;
              return (
                <li key={v.id} className={'flex items-center gap-2 ' + (note === l.levelLocked ? 'opacity-55' : '')}>
                  <span className="w-[74px] flex-none text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink">{v.name}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface2">
                    {note === l.levelLocked ? null : (
                      <div className="h-full rounded-full bg-goldgrad" style={{ width: Math.round((finished / PER_LEVEL) * 100) + '%' }} />
                    )}
                  </div>
                  <span className="w-[68px] flex-none text-end text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{note}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card p-3.5">
          <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{l.unitsTitle}</h2>
          <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
            {l.units.map((u) => {
              const isOpen = open === u.id;
              return (
                <li key={u.id} className="rounded-[11px] border border-line bg-surface2/40">
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : u.id)}
                    className="flex w-full items-center gap-2 px-2.5 py-2 text-start"
                  >
                    {/* The circle repeats the unit number the name already carries, so it is decoration for a screen
                        reader, not a second fact. */}
                    <span
                      aria-hidden="true"
                      className={
                        'grid h-7 w-7 flex-none place-items-center rounded-full border text-[calc(10px*var(--ui-scale,1))] font-bold ' +
                        (u.state === 'done'
                          ? 'border-transparent bg-goldgrad text-goldInk'
                          : u.state === 'now'
                            ? 'border-gold text-goldBright'
                            : 'border-line text-ink3')
                      }
                    >
                      {u.state === 'done' ? <Icon name="check" size={11} /> : u.id.replace('u', '')}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{u.name}</b>
                      <span className="truncate text-[calc(10px*var(--ui-scale,1))] text-ink3">{u.sub}</span>
                    </span>
                    <span
                      className={
                        'ms-auto flex-none rounded-full border px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold ' +
                        (u.state === 'now' ? 'border-gold/50 text-goldBright' : 'border-line text-ink3')
                      }
                    >
                      {u.label}
                    </span>
                    <span className={'flex-none text-ink3 transition-transform ' + (isOpen ? 'rotate-180' : '')}>
                      <Icon name="chevron" size={12} />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-line px-2.5 py-2">
                      <p className="m-0 mb-1.5 text-[calc(9px*var(--ui-scale,1))] font-semibold uppercase tracking-[0.16em] text-goldBright">
                        {l.stepsTitle}
                      </p>
                      <ol className="m-0 flex list-none flex-col gap-1 p-0">
                        {Array.from({ length: 12 }, (_, i) => {
                          const done = u.state === 'done' || (u.state === 'now' && i < 6);
                          const now = u.state === 'now' && i === 6;
                          return (
                            <li key={i} className="grid h-7 grid-cols-[20px_1fr_52px] items-center gap-2">
                              <span
                                className={
                                  'grid h-[18px] w-[18px] place-items-center rounded-full border text-[calc(8.5px*var(--ui-scale,1))] font-semibold ' +
                                  (done
                                    ? 'border-transparent bg-goldgrad text-goldInk'
                                    : now
                                      ? 'border-gold text-goldBright'
                                      : 'border-line text-ink3')
                                }
                              >
                                {optMark(i, lang)}
                              </span>
                              <span className={'truncate text-[calc(11px*var(--ui-scale,1))] ' + (done ? 'text-ink2' : 'text-ink')}>{l.stepWord}</span>
                              <span className={'text-end text-[calc(9px*var(--ui-scale,1))] ' + (now ? 'font-semibold text-goldBright' : 'text-ink3')}>
                                {done ? l.stepDone : now ? l.stepNow : l.stepNext}
                              </span>
                            </li>
                          );
                        })}
                      </ol>
                      {u.state === 'locked' && (
                        <p className="m-0 mt-1.5 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{l.lockedNote}</p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        {/* سبب الخطأ يبقى بعد الجلسة: آخر أخطاء القارئ نفسه من المتجر، ومكان يرجعلها منه. */}
        <section className="card p-3.5">
          <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{l.mistTitle}</h2>
          <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{l.mistNote}</p>
          {s.mistakes.length === 0 ? (
            <p className="m-0 mt-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{l.mistEmpty}</p>
          ) : (
            <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
              {s.mistakes.slice(-3).reverse().map((w) => (
                <li key={w.word} className="flex items-center gap-2 rounded-[10px] border border-line bg-surface2/40 px-2.5 py-2">
                  <span className="flex min-w-0 flex-col">
                    <b dir="ltr" className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{w.word}</b>
                    <span className="truncate text-[calc(10px*var(--ui-scale,1))] text-ink3">{lang === 'ar' ? w.ar : w.en}</span>
                  </span>
                  <span className="ms-auto flex-none text-[calc(9px*var(--ui-scale,1))] text-ink3">{l.mistBack}</span>
                </li>
              ))}
            </ul>
          )}
          <Link
            to="/mistakes"
            className="mt-2 grid h-9 place-items-center rounded-[10px] border border-line bg-surface2 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
          >
            {l.mistAll}
          </Link>
        </section>

      </div>
      <NextSteps
        rows={[
            { to: '/review', icon: 'book', label: t.review.title },
            { to: '/practice', icon: 'pencil', label: t.practice.title },
            { to: '/unit/3', icon: 'layers', label: t.unit.title },
        ]}
      />
    </Shell>
  );
}
