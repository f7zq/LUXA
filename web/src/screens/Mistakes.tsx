import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Toast } from '../ui/Toast';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { num } from '../lib/numbers';
import { useStore } from '../store';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';
import { imgFailed } from '../ui/img';

/* 66 · 67 — /mistakes. أخطائي: كل كلمة غلطت فيها بصوتها وصورتها ومعناها وبديلها،
   وملخص الأخطاء وتصدير البطاقات على الشاشة الكبيرة. الأعداد في الملف مش في القاموس. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
const SUMMARY_VALUES: Record<string, number> = { need: 3, week: 3, fixed: 11 };

export function Mistakes() {
  const { t, lang } = useI18n();
  const m = t.mistakes;
  const nav = useNavigate();
  const { s, masterWord } = useStore();
  /* One row per word: a word missed twice is one word, and the number above the list is the number of rows the
     list actually draws. */
  const rows = s.mistakes.filter((w, k, all) => all.findIndex((x) => x.word === w.word) === k);
  const need = rows.length;
  const countText =
    lang === 'ar'
      ? need === 1
        ? m.countOne
        : need === 2
          ? m.countTwo
          : fill(m.count, { n: num(need, lang) })
      : fill(m.count, { n: String(need) });
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const speak = (word: string) => {
    try {
      const u = new SpeechSynthesisUtterance(word);
      u.lang = 'en-GB';
      window.speechSynthesis.speak(u);
    } catch {
      /* no speech in this browser */
    }
  };

  return (
    <Shell path="/mistakes" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{m.title}</h1>}>
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[1fr_260px] lg:items-start lg:gap-5">
        <div className="flex flex-col gap-3">
          <header className="flex flex-col gap-1 pt-1">
            <Eyebrow ar="" en={m.kicker} />
            <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.85] text-ink3">{m.lead}</p>
          </header>

          <section className="rounded-[12px] border border-line bg-surface p-3.5">
            <div className="flex items-center justify-between gap-2">
              <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{m.mineTitle}</b>
              <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">
                {num(s.mistakes.length, lang)}
              </span>
            </div>
            {rows.length === 0 ? (
              <p className="m-0 mt-1.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.85] text-ink3">{m.mineEmpty}</p>
            ) : (
              <ul className="m-0 mt-1.5 flex list-none flex-col gap-1.5 p-0">
                {rows.map((w) => (
                  <li key={w.word} className="flex items-center gap-2 rounded-[10px] border border-line bg-surface2 px-2.5 py-2">
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
                        {w.word}
                      </b>
                      <span className="block truncate text-[calc(10px*var(--ui-scale,1))] text-ink3">{lang === 'ar' ? w.ar : w.en}</span>
                    </span>
                    <button
                      type="button"
                      data-master={w.word}
                      onClick={() => {
                        masterWord(w.word);
                        say(m.masteredToast);
                      }}
                      className="h-8 flex-none rounded-[8px] border border-gold/55 px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
                    >
                      {m.mastered}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{countText}</b>
            <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{m.range}</span>
            <button
              type="button"
              onClick={() => nav('/review')}
              className="order-last h-10 w-full rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk lg:order-none lg:w-auto lg:px-4"
            >
              {m.start}
            </button>
          </div>

          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {m.words.map((w) => (
              <li key={w.id}>
                <article className="overflow-hidden rounded-[12px] border border-line bg-surface">
                  <div className="flex items-start gap-3 p-3">
                    <img loading="lazy" decoding="async" onError={imgFailed} src="/images/word.jpg" alt="" className="h-[78px] w-[90px] flex-none rounded-[8px] object-cover" />
                    <div className="flex flex-1 flex-col gap-0.5">
                      <b className="text-[calc(15px*var(--ui-scale,1))] font-bold leading-tight text-ink" dir="ltr">
                        {w.word}
                      </b>
                      <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3" dir="ltr">
                        {w.phonetic}
                      </span>
                      <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                        {w.unit} · {w.topic}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => speak(w.word)}
                      aria-label={w.word}
                      className="mt-1 grid h-8 w-8 flex-none place-items-center rounded-full border border-gold/55 text-goldBright"
                    >
                      <Icon name="play" size={13} />
                    </button>
                  </div>
                  <div className="border-t border-line px-3 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
                        {m.meaningLabel} <b className="text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">{w.meaning}</b>
                      </span>
                      <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
                        {m.insteadOf} <b className="text-[calc(11px*var(--ui-scale,1))] font-bold text-goldBright">{w.instead}</b>
                      </span>
                    </div>
                    <p className="m-0 mt-1.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink2" dir="ltr">
                      {w.sentence}
                    </p>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-3">
          <section className="hidden rounded-[12px] border border-line bg-surface px-3.5 py-3 lg:block">
            <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{m.summary.title}</h2>
            <ul className="m-0 mt-1 flex list-none flex-col p-0">
              {m.summary.rows.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{row.label}</span>
                  <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
                    {SUMMARY_VALUES[row.id]}
                  </b>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-[12px] border border-line bg-surface p-3.5">
            <div className="flex items-start justify-between gap-2">
              <span className="flex-none rounded-full border border-gold/45 px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright">
                {m.cards.chip}
              </span>
              <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{m.cards.title}</b>
            </div>
            <p className="m-0 mt-2 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{m.cards.note}</p>
            <button
              type="button"
              onClick={() => say(m.cards.sent)}
              className="mt-2.5 h-10 w-full rounded-[10px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2"
            >
              {m.cards.cta}
            </button>
          </section>
        </div>
      </div>
      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/review', icon: 'book', label: t.review.title },
            { to: '/flashcards', icon: 'layers', label: t.flashcards.title },
            { to: '/practice', icon: 'pencil', label: t.practice.title },
        ]}
      />
    </Shell>
  );
}
