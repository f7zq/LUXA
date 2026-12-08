import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { TrainHead, MediaCard, RowsCard, TrainActions } from './trainParts';
import { useStore } from '../store';
import { useStored } from '../lib/useStored';
import { NextSteps } from '../ui/ScreenLinks';
import { speak } from '../lib/speech';
import { num } from '../lib/numbers';

/* 58 · 59 — /flashcards. البطاقة والكلمة، المعنى والمثال، وحالة المجموعة، وزرارين.
   الكلمات والأرقام بيانات في الملف، مش في القاموس. */

/* The deck is the reader's own words and nothing else: a new account opens on an empty deck, not on cards
   that belong to nobody. */

export function Flashcards() {
  const { t, lang } = useI18n();
  const f = t.flashcards;
  /* The round survives a reload: the position in the deck and the two counts are kept on the device, so a
     reader who comes back finds the round where they left it instead of at 1 of 2. */
  const [round, setRound] = useStored<{ i: number; known: number; unsure: number }>('luxa-fc-round', { i: 0, known: 0, unsure: 0 });
  const i = round.i;
  const known = round.known;
  const unsure = round.unsure;
  const setI = (v: number | ((n: number) => number)) => setRound((r) => ({ ...r, i: typeof v === 'function' ? v(r.i) : v }));
  const setKnown = (v: number | ((n: number) => number)) => setRound((r) => ({ ...r, known: typeof v === 'function' ? v(r.known) : v }));
  const setUnsure = (v: number | ((n: number) => number)) => setRound((r) => ({ ...r, unsure: typeof v === 'function' ? v(r.unsure) : v }));
  const [toast, setToast] = useState<string | null>(null);
  const { s, masterWord, missWord, touch } = useStore();
  /* Saved and learned words join the deck, so a word kept on the lesson or dictionary screen comes back here. */
  const own = [...s.wordsSaved, ...s.wordsLearned].map((w) => ({ word: w.word, phonetic: w.phonetic, ar: w.ar, en: w.en, example: '' }));
  const cards = own.filter((w, k, all) => all.findIndex((x) => x.word === w.word) === k);
  /* A round ends when the deck ends. No wrap-around, and the counter can never pass the deck size. */
  const ended = cards.length > 0 && i >= cards.length;
  const card = ended || !cards.length ? null : cards[i];
  const again = () => setRound({ i: 0, known: 0, unsure: 0 });

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 2000);
  };

  const answer = (ok: boolean) => {
    if (card === null) return;
    if (ok) {
      masterWord(card.word);
      setKnown((v) => v + 1);
    } else {
      missWord({ word: card.word, phonetic: card.phonetic, ar: card.ar, en: card.en });
      setUnsure((v) => v + 1);
    }
    touch();
    say(ok ? f.knowToast : f.unsureToast);
    setI((v) => v + 1);
  };


  return (
    <Shell path="/flashcards" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{f.title}</h1>}>
      <div className="flex flex-col gap-3">
        {cards.length === 0 ? (
          <section data-empty className="rounded-[12px] border border-line bg-surface px-3.5 py-4 text-center">
            <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{f.emptyTitle}</h2>
            <p className="m-0 mt-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink2">{f.emptyBody}</p>
          </section>
        ) : ended ? (
          <section data-round className="rounded-[12px] border border-gold/40 bg-gold/[0.08] px-3.5 py-3">
            <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{f.roundTitle}</h2>
            <p className="m-0 mt-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink2">
              {f.roundBody
                .replace('{k}', num(known, lang))
                .replace('{u}', num(unsure, lang))
                .replace('{n}', num(known + unsure, lang))}
            </p>
            <div className="mt-2.5 flex flex-col gap-2 lg:flex-row lg:items-center">
              <button
                type="button"
                onClick={again}
                className="h-11 flex-1 rounded-[11px] bg-goldgrad text-[calc(12px*var(--ui-scale,1))] font-bold text-goldInk"
              >
                {f.roundCta}
              </button>
              <Link to="/review" className="mx-auto text-[calc(10px*var(--ui-scale,1))] text-ink3 lg:mx-0 lg:flex-none">
                {t.review.title}
              </Link>
            </div>
          </section>
        ) : (
          <>
        <TrainHead kicker={f.kicker} index={i + 1} total={cards.length} />

        <MediaCard src="/images/word.jpg" word={card?.word ?? ''} phonetic={card?.phonetic ?? ''} onPlay={() => speak(card?.word ?? '')} playLabel={f.title} />

        <section className="rounded-[12px] border border-line bg-surface px-3.5 py-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{f.meaningLabel}</h2>
            <button
              type="button"
              onClick={() => speak(card?.example ?? '')}
              aria-label={f.playExample}
              className="grid h-7 w-7 place-items-center rounded-full border border-line text-ink3"
            >
              <Icon name="play" size={11} />
            </button>
          </div>
          <p className="m-0 mt-1 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{lang === 'ar' ? card?.ar : card?.en}</p>
          {card?.example ? (
            <p className="m-0 mt-1.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3" dir="ltr">
              {card?.example}
            </p>
          ) : null}
        </section>

        <RowsCard
          title={f.collection}
          kicker={`${num(cards.length, lang)} ${f.cardWord}`}
          rows={[
            { id: 'left', label: f.rowsLeft, value: `${num(cards.length - i, lang)} ${f.cardWord}` },
            { id: 'known', label: f.rowsKnown, value: `${num(known, lang)} ${f.cardWord}` },
            { id: 'unsure', label: f.rowsUnsure, value: `${num(unsure, lang)} ${f.cardWord}` },
          ]}
        />

        <TrainActions
          left={{ label: f.unsure, onClick: () => answer(false) }}
          right={{ label: f.know, onClick: () => answer(true) }}
        />
        <p className="m-0 text-center text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{f.note}</p>
          </>
        )}
      </div>

      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/review', icon: 'book', label: t.review.title },
            { to: '/speed', icon: 'flame', label: t.speed.title },
            { to: '/practice', icon: 'pencil', label: t.practice.title },
        ]}
      />
    </Shell>
  );
}
