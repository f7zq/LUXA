import { useMemo, useState } from 'react';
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
import { num, count } from '../lib/numbers';
import { zero } from '../lib/zero';

/* 58 · 59 — /flashcards. البطاقة والكلمة، المعنى والمثال، وحالة المجموعة، وزرارين.
   الكلمات والأرقام بيانات في الملف، مش في القاموس. */

/* The deck is the reader's own words and nothing else: a new account opens on an empty deck, not on cards
   that belong to nobody. */

/* التصفية والترتيب يُحفظان على الجهاز، والبحث يعمل على ما في البطاقات نفسها. */

type Filter = 'all' | 'saved' | 'learned' | 'mistakes';
type Order = 'default' | 'random' | 'hard';
type Round = { i: number; known: number; unsure: number; seed?: number };

/* خلط ثابت داخل الجولة: نفس البذرة تعطي نفس الترتيب، فلا تتغيّر البطاقة مع كل رسم. */
function shuffled<T>(list: T[], seed: number): T[] {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...list];
  for (let k = out.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [out[k], out[j]] = [out[j], out[k]];
  }
  return out;
}

export function Flashcards() {
  const { t, lang } = useI18n();
  const f = t.flashcards;
  /* The round survives a reload: the position in the deck and the two counts are kept on the device, so a
     reader who comes back finds the round where they left it instead of at 1 of 2. */
  const [round, setRound] = useStored<Round>('luxa-fc-round', { i: 0, known: 0, unsure: 0 });
  const [filter, setFilter] = useStored<Filter>('luxa-fc-filter', 'all');
  const [order, setOrder] = useStored<Order>('luxa-fc-order', 'default');
  const [q, setQ] = useState('');
  /* وضع الكتابة: البطاقة نفسها تتحوّل لاختبار كتابة بضغطة، والكلمة تتخبّى لحد ما يجيبها. */
  const [write, setWrite] = useState(false);
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<'' | 'ok' | 'no'>('');
  const i = round.i;
  const known = round.known;
  const unsure = round.unsure;
  const setI = (v: number | ((n: number) => number)) => setRound((r) => ({ ...r, i: typeof v === 'function' ? v(r.i) : v }));
  const setKnown = (v: number | ((n: number) => number)) => setRound((r) => ({ ...r, known: typeof v === 'function' ? v(r.known) : v }));
  const setUnsure = (v: number | ((n: number) => number)) => setRound((r) => ({ ...r, unsure: typeof v === 'function' ? v(r.unsure) : v }));
  const [toast, setToast] = useState<string | null>(null);
  const { s, masterWord, missWord, touch } = useStore();
  /* Saved, learned and missed words all belong in the deck, so a word kept on the lesson or the dictionary
     comes back here, and a word got wrong in review comes back with its own tag. */
  const own = useMemo(
    () =>
      [...s.wordsSaved, ...s.wordsLearned, ...s.mistakes].map((w) => ({
        word: w.word,
        phonetic: w.phonetic,
        ar: w.ar,
        en: w.en,
        example: '',
      })),
    [s.wordsSaved, s.wordsLearned, s.mistakes],
  );
  const words = useMemo(() => own.filter((w, k, all) => all.findIndex((x) => x.word === w.word) === k), [own]);
  const savedSet = useMemo(() => new Set(s.wordsSaved.map((w) => w.word)), [s.wordsSaved]);
  const learnedSet = useMemo(() => new Set(s.wordsLearned.map((w) => w.word)), [s.wordsLearned]);
  const missSet = useMemo(() => new Set(s.mistakes.map((w) => w.word)), [s.mistakes]);
  /* One tag per card, by what the record says about it: a missed word needs review even if it is also saved. */
  const tagOf = (word: string): Filter | null =>
    missSet.has(word) ? 'mistakes' : savedSet.has(word) ? 'saved' : learnedSet.has(word) ? 'learned' : null;
  const countOf = (k: Filter) =>
    k === 'all' ? words.length : words.filter((w) => tagOf(w.word) === k).length;

  /* اسم تصفية مكتوب في البحث يُقرأ كتصفية، مش كنص بطاقة: «تحتاج مراجعة» تجيب بطاقات الوسم ده. */
  const chips: { key: Filter; label: string }[] = [
    { key: 'all', label: f.fAll },
    { key: 'saved', label: f.fSaved },
    { key: 'learned', label: f.fLearned },
    { key: 'mistakes', label: f.fMistakes },
  ];
  const tagFor = (needle: string): Filter | null => {
    const hit = chips.find((c) => c.label.trim().toLowerCase().includes(needle) || needle.includes(c.label.trim().toLowerCase()));
    return hit ? hit.key : null;
  };

  const deck = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = words.filter((w) => (filter === 'all' ? true : tagOf(w.word) === filter));
    if (needle) {
      const asTag = tagFor(needle);
      list = asTag
        ? list.filter((w) => asTag === 'all' || tagOf(w.word) === asTag)
        : list.filter(
            (w) =>
              w.word.toLowerCase().includes(needle) ||
              (w.ar ?? '').toLowerCase().includes(needle) ||
              (w.en ?? '').toLowerCase().includes(needle) ||
              w.word.toLowerCase().split(' ').some((part) => part.startsWith(needle)),
          );
    }
    if (order === 'hard') {
      /* الأصعب أولًا: ما أخطأ فيه القارئ يسبق غيره، وباقي البطاقات تبقى بترتيبها. */
      list = [...list].sort((a, b) => (missSet.has(b.word) ? 1 : 0) - (missSet.has(a.word) ? 1 : 0));
    } else if (order === 'random') {
      list = shuffled(list, round.seed ?? 1);
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, filter, order, q, round.seed, missSet, savedSet, learnedSet]);

  /* A round ends when the deck ends. No wrap-around, and the counter can never pass the deck size. */
  const ended = deck.length > 0 && i >= deck.length;
  const card = ended || !deck.length ? null : deck[i];
  const again = () => setRound({ i: 0, known: 0, unsure: 0, seed: round.seed });
  /* A new filter or a new order is a new pass: the position and the two counts start over with it. */
  const restart = (seed?: number) => setRound((r) => ({ i: 0, known: 0, unsure: 0, seed: seed ?? r.seed }));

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

  const cardTag = card ? tagOf(card.word) : null;
  const tagLabel = cardTag === 'mistakes' ? f.fMistakes : cardTag === 'saved' ? f.fSaved : cardTag === 'learned' ? f.fLearned : '';

  return (
    <Shell path="/flashcards" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{f.title}</h1>}>
      <div className="flex flex-col gap-3">
        {words.length > 0 ? (
          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={f.deckFilter}>
              {chips.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  data-deck-filter={c.key}
                  aria-pressed={filter === c.key}
                  onClick={() => {
                    setFilter(c.key);
                    restart();
                  }}
                  className={
                    'rounded-full px-3 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                    (filter === c.key
                      ? 'bg-goldgrad text-goldInk'
                      : 'border border-line bg-surface text-ink2 hover:text-ink') +
                    (countOf(c.key) === 0 && filter !== c.key ? ' opacity-60' : '')
                  }
                >
                  {c.label}
                  {countOf(c.key) > 0 ? (
                    <span className="font-en ms-1 opacity-70">{num(countOf(c.key), lang)}</span>
                  ) : null}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  restart();
                }}
                type="search"
                data-deck-search
                placeholder={f.searchPlaceholder}
                aria-label={f.searchPlaceholder}
                className="h-9 min-w-0 flex-1 rounded-[10px] border border-line bg-surface px-3 text-[calc(11px*var(--ui-scale,1))] text-ink placeholder:text-ink3"
              />
              <select
                value={order}
                data-deck-order
                aria-label={f.orderLabel}
                onChange={(e) => {
                  const v = e.target.value as Order;
                  setOrder(v);
                  restart(v === 'random' ? Date.now() : undefined);
                }}
                className="h-9 flex-none rounded-[10px] border border-line bg-surface px-2 text-[calc(11px*var(--ui-scale,1))] text-ink2"
              >
                <option value="default">{f.oDefault}</option>
                <option value="random">{f.oRandom}</option>
                <option value="hard">{f.oHard}</option>
              </select>
            </div>
          </section>
        ) : null}

        {words.length === 0 ? (
          <section data-empty className="rounded-[12px] border border-line bg-surface px-3.5 py-4 text-center">
            <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{f.emptyTitle}</h2>
            <p className="m-0 mt-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink2">{f.emptyBody}</p>
          </section>
        ) : deck.length === 0 ? (
          <section data-empty-filter className="rounded-[12px] border border-line bg-surface px-3.5 py-4 text-center">
            <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{f.filterEmpty}</h2>
            <p className="m-0 mt-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink2">{f.filterEmptyBody}</p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setQ('');
                restart();
              }}
              className="mt-2.5 h-9 rounded-[10px] border border-lineWarm bg-surface px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-ink"
            >
              {f.fAll}
            </button>
          </section>
        ) : ended ? (
          <section data-round className="rounded-[12px] border border-gold/40 bg-gold/[0.08] px-3.5 py-3">
            <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{f.roundTitle}</h2>
            <p className="m-0 mt-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink2">
              {(known + unsure === 0
                ? f.roundBodyNone
                : known === 0
                  ? f.roundBodyUnsure
                  : unsure === 0
                    ? f.roundBodySure
                    : f.roundBody
              )
                .replace('{k}', num(known, lang))
                .replace('{u}', count(unsure, lang, f.cardFormsAcc))
                .replace('{c}', count(known + unsure, lang, f.cardFormsAcc))}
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
            <TrainHead kicker={f.kicker} index={i + 1} total={deck.length} />

            <MediaCard
              src="/images/word.jpg"
              word={write ? '…' : card?.word ?? ''}
              phonetic={write ? '' : card?.phonetic ?? ''}
              onPlay={() => {
                if (write === false) speak(card?.word ?? '');
              }}
              playLabel={f.title}
            />

            {tagLabel ? (
              <p className="m-0 flex items-center gap-1.5 text-[calc(10px*var(--ui-scale,1))] text-ink3">
                <span className="rounded-full border border-gold/45 px-2 py-0.5 font-semibold text-goldBright">{tagLabel}</span>
                <span>{f.cardTag}</span>
              </p>
            ) : null}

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
              {card?.example && !write ? (
                <p className="m-0 mt-1.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3" dir="ltr">
                  {card?.example}
                </p>
              ) : null}

              {write ? (
                <div className="mt-2 flex flex-col gap-1.5">
                  <input
                    value={typed}
                    onChange={(e) => {
                      setTyped(e.target.value);
                      setVerdict('');
                    }}
                    dir="ltr"
                    data-write-input
                    placeholder={f.writePlaceholder}
                    aria-label={f.writeLabel}
                    className="h-10 rounded-[10px] border border-line bg-surface2 px-3 text-[calc(11.5px*var(--ui-scale,1))] text-ink placeholder:text-ink3"
                  />
                  {verdict === 'ok' ? (
                    <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">{f.writeOk}</p>
                  ) : null}
                  {verdict === 'no' ? (
                    <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2" dir="ltr">
                      {f.writeNo.replace('{w}', card?.word ?? '')}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (card === null) return;
                        const ok = typed.trim().toLowerCase() === card.word.trim().toLowerCase();
                        setVerdict(ok ? 'ok' : 'no');
                        if (ok) {
                          answer(true);
                          setWrite(false);
                          setTyped('');
                          setVerdict('');
                        }
                      }}
                      className="h-10 flex-1 rounded-[10px] bg-goldgrad px-3 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk"
                    >
                      {f.writeCheck}
                    </button>
                    {verdict === 'no' ? (
                      <button
                        type="button"
                        onClick={() => {
                          answer(false);
                          setWrite(false);
                          setTyped('');
                          setVerdict('');
                        }}
                        className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
                      >
                        {f.writeMiss}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setWrite(false);
                        setTyped('');
                        setVerdict('');
                      }}
                      className="h-10 rounded-[10px] border border-line px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink3"
                    >
                      {f.writeClose}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  data-write-open
                  onClick={() => {
                    setWrite(true);
                    setTyped('');
                    setVerdict('');
                  }}
                  className="mt-2 h-9 w-full rounded-[10px] border border-line bg-surface2 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
                >
                  {f.writeOpen}
                </button>
              )}
            </section>

            <RowsCard
              title={f.collection}
              kicker={count(deck.length, lang, f.cardForms)}
              rows={[
                { id: 'left', label: f.rowsLeft, value: deck.length - i === 0 ? zero(lang).none : count(deck.length - i, lang, f.cardForms) },
                { id: 'known', label: f.rowsKnown, value: known === 0 ? zero(lang).none : count(known, lang, f.cardForms) },
                { id: 'unsure', label: f.rowsUnsure, value: unsure === 0 ? zero(lang).none : count(unsure, lang, f.cardForms) },
              ]}
            />

            <TrainActions
              left={{ label: f.unsure, onClick: () => answer(false) }}
              right={{ label: f.know, onClick: () => answer(true) }}
            />
            <p className="m-0 text-center text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{f.note}</p>
            <p className="m-0 text-center text-[calc(9.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{f.deckNote}</p>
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
