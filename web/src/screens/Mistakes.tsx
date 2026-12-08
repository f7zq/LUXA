import { useState } from 'react';
import { DisabledNote } from '../ui/DisabledNote';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Toast } from '../ui/Toast';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { num } from '../lib/numbers';
import { useStore } from '../store';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';
import { zero } from '../lib/zero';

/* 66 · 67 — /mistakes. أخطائي: كل كلمة غلطت فيها بصوتها وصورتها ومعناها وبديلها،
   وملخص الأخطاء وتصدير البطاقات على الشاشة الكبيرة. الأعداد في الملف مش في القاموس. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));


export function Mistakes() {
  const { t, lang } = useI18n();
  const m = t.mistakes;
  const nav = useNavigate();
  const { s, masterWord } = useStore();
  /* One row per word: a word missed twice is one word, and the number above the list is the number of rows the
     list actually draws. */
  /* الفترة بتفلتر بالتاريخ الحقيقي اللي اتسجل مع الخطأ، مش برقم مكتوب في الملف. */
  const [range, setRange] = useState<'all' | '7' | '30'>('all');
  const inRange = (w: { at?: string }) => {
    if (!w.at) return range === 'all';
    const days = (Date.now() - Date.parse(w.at)) / 86400000;
    return range === 'all' || days <= Number(range);
  };
  const rows = s.mistakes.filter(inRange).filter((w, k, all) => all.findIndex((x) => x.word === w.word) === k);
  /* الخطأ المتكرر يُعامل معاملة خاصة: يُعرض آخر القائمة، وله شارة، ونطقه يُقرأ أبطأ. */
  const missCount = (word: string) => s.mistakes.filter((x) => x.word === word).length;
  const ordered = [...rows].sort((a, b) => (missCount(a.word) >= 2 ? 1 : 0) - (missCount(b.word) >= 2 ? 1 : 0));
  const need = rows.length;
  const countText =
    lang === 'ar'
      ? need === 0
        ? m.countZero
        : need === 1
          ? m.countOne
          : need === 2
            ? m.countTwo
            : need <= 10
              ? fill(m.countFew, { n: num(need, lang) })
              : fill(m.countMany, { n: num(need, lang) })
      : fill(m.count, { n: String(need) });
  const [toast, setToast] = useState('');
  /* «أتقنتها» عدد حقيقي من الضغط على الزر في الجلسة، مش رقم مكتوب في الملف */
  const [fixed, setFixed] = useState(0);
  const week = s.mistakes.filter((w) => w.at && (Date.now() - Date.parse(w.at)) / 86400000 <= 7).length;
  const summary: Record<string, number> = { need: rows.length, week, fixed };
  const exportCsv = () => {
    if (!ordered.length) {
      say(m.exportEmpty);
      return;
    }
    const esc = (v: string) => '"' + v.replace(/"/g, '""') + '"';
    const lines = ['word,phonetic,ar,en,misses,firstSeen']
      .concat(ordered.map((w) => [w.word, w.phonetic, w.ar, w.en, String(missCount(w.word)), w.at ?? ''].map(esc).join(',')));
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'luxa-mistakes.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    say(m.exportToast);
  };
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const speak = (word: string, slow = false) => {
    try {
      const u = new SpeechSynthesisUtterance(word);
      u.lang = 'en-GB';
      if (slow) u.rate = 0.65;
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

          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{countText}</b>
            <span className="flex flex-wrap items-center gap-1.5">
              {([
                { id: 'all' as const, label: m.rangeAll },
                { id: '7' as const, label: m.range },
                { id: '30' as const, label: m.range30 },
              ]).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  data-range={r.id}
                  aria-pressed={range === r.id}
                  onClick={() => setRange(r.id)}
                  className={
                    'h-8 rounded-full border px-2.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
                    (range === r.id ? 'border-gold bg-gold/15 text-goldBright' : 'border-line text-ink3')
                  }
                >
                  {r.label}
                </button>
              ))}
            </span>

            <span className="w-full">
              <button
                type="button"
                data-export
                disabled={need === 0}
                onClick={exportCsv}
                className={
                  'h-8 rounded-[9px] border border-line px-3 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
                  (need === 0 ? 'cursor-default text-ink3/60' : 'text-ink2')
                }
              >
                {m.exportCsv}
              </button>
            </span>
            <button
              type="button"
              disabled={need === 0}
              onClick={() => nav('/review')}
              className={
                'order-last h-10 w-full rounded-[10px] text-[calc(11.5px*var(--ui-scale,1))] font-bold lg:order-none lg:w-auto lg:px-4 ' +
                (need === 0 ? 'cursor-default border border-line text-ink3' : 'bg-goldgrad text-goldInk')
              }
            >
              {m.start}
            </button>
            {need === 0 ? <DisabledNote text={t.whyOff.noMistakes} /> : null}
          </div>

          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {/* البطاقات من نفس صفوف المتجر: مفيش كروت تجريبية تحت عدّاد بيقول صفر، ومفيش صورة مكررة بتوحي إنها صورة الكلمة */}
            {ordered.map((w) => (
              <li key={w.word}>
                <article className="overflow-hidden rounded-[12px] border border-line bg-surface">
                  <div className="flex items-start gap-3 p-3">
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[calc(15px*var(--ui-scale,1))] font-bold leading-tight text-ink" dir="ltr">
                        {w.word}
                      </b>
                      <span className="block truncate text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{lang === 'ar' ? w.ar : w.en}</span>
                      {missCount(w.word) >= 2 ? (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-gold/45 px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright">
                          {m.repeatBadge} · {num(missCount(w.word), lang)}
                        </span>
                      ) : null}
                      <span className="mt-1.5 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          data-practice={w.word}
                          onClick={() => nav('/practice', { state: { word: w.word } })}
                          className="h-8 rounded-[8px] border border-line bg-surface px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2"
                        >
                          {m.practice}
                        </button>
                        {missCount(w.word) >= 2 ? (
                          <button
                            type="button"
                            data-slow={w.word}
                            onClick={() => speak(w.word, true)}
                            className="h-8 rounded-[8px] border border-line px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2"
                          >
                            {m.slowListen}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          data-master={w.word}
                          onClick={() => {
                            masterWord(w.word);
                            setFixed((n) => n + 1);
                            say(m.masteredToast);
                          }}
                          className="h-8 rounded-[8px] border border-gold/55 px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
                        >
                          {m.mastered}
                        </button>
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => speak(w.word)}
                      aria-label={w.word}
                      className="mt-1 grid h-8 w-8 flex-none place-items-center rounded-full border border-gold/55 text-goldBright"
                    >
                      <Icon name="play" size={13} />
                    </button>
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
                    {(summary[row.id] ?? 0) === 0 ? zero(lang).dash : num(summary[row.id] ?? 0, lang)}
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
              onClick={() => say(m.cards.locked)}
              className="mt-2.5 h-10 w-full rounded-[10px] border border-gold/45 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright"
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
