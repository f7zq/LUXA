import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { useStore, REWARD } from '../store';
import { Icon } from './icons';
import { deck, shuffle, type GameWord } from '../content/gameDeck';
import { canSpeak, speak } from '../lib/speech';
import { count, num } from '../lib/numbers';

export type GameId = 'spelling' | 'race' | 'listening' | 'sentence' | 'guess' | 'duel';

const ROUNDS = 6;

/* One round engine for the six games: each game draws its question from the same deck and reports the score it
   earned, and the shell records the result. Nothing is simulated: a game the reader does not finish records
   nothing, and a card that cannot be played says so instead of opening an empty screen. */
export function GamePlay({ game, reward, onClose }: { game: GameId; reward?: number; onClose: () => void }) {
  const { t, lang } = useI18n();
  const p = t.games.play;
  const { s, recordGame, addPoints } = useStore();
  const words = useMemo(() => shuffle(deck(s)), [s]);
  const [score, setScore] = useState(0);
  /* The score the reader sees is state; the score a round records is this ref, because the last answer's points
     land in the same tick as the finish and a plain closure would save the total from one round earlier. */
  const scoreRef = useRef(0);
  const [over, setOver] = useState(false);
  const [tick, setTick] = useState(0);
  const bump = (n: number) => {
    scoreRef.current += n;
    setScore(scoreRef.current);
  };
  const restart = () => {
    scoreRef.current = 0;
    setScore(0);
    setOver(false);
    setTick((v) => v + 1);
  };
  const finish = () => {
    setOver(true);
    recordGame(game, scoreRef.current);
    addPoints(reward ?? REWARD.game, 'game');
  };
  const best = s.gameBest[game] ?? 0;
  /* The board is written as the round ends, so the result has to compare against what stood before it: this ref
     is taken at mount and is the only honest "before" the interpretation can use. */
  const before = useRef({ best: s.gameBest[game] ?? 0, plays: s.gamePlays[game] ?? 0 });

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-bg/85 p-4" role="dialog" aria-modal="true" aria-label={t.games.cards.find((c) => c.id === game)?.title}>
      <div className="flex w-full max-w-[420px] flex-col gap-3 rounded-[14px] border border-gold/35 bg-surface p-4 shadow-pop">
        <div className="flex items-center justify-between gap-2">
          <b className="min-w-0 text-[calc(13px*var(--ui-scale,1))] font-bold text-ink">{t.games.cards.find((c) => c.id === game)?.title}</b>
          <button type="button" onClick={onClose} aria-label={p.close} className="grid h-9 w-9 flex-none place-items-center rounded-full border border-line bg-surface2 text-ink2">
            <Icon name="close" size={14} />
          </button>
        </div>
        <div className="flex items-center justify-between text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
          <span>{p.score}: <b className="text-ink2">{count(score, lang, p.pointForms)}</b></span>
          <span>{p.best}: <b className="text-ink2">{best === 0 ? '—' : num(best, lang)}</b></span>
        </div>

        {over ? (
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            {/* A bare zero is a dot on the screen: the number carries its label here. */}
            <b className="text-[calc(15px*var(--ui-scale,1))] font-bold text-goldBright">
              {p.score}: {count(score, lang, p.pointForms)}
            </b>
            <span className="text-[calc(11px*var(--ui-scale,1))] text-ink2">{p.finished}</span>
            <span className="text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink2" data-round-read="1">
              {before.current.plays === 0
                ? p.firstRound
                : score > before.current.best
                  ? p.newBest.replace('{prev}', num(before.current.best, lang))
                  : score === before.current.best
                    ? p.sameBest.replace('{prev}', num(before.current.best, lang))
                    : p.belowBest
                        .replace('{prev}', num(before.current.best, lang))
                        .replace('{diff}', num(before.current.best - score, lang))}
            </span>
            <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
              {p.earned.replace('{n}', num(reward ?? REWARD.game, lang))}
            </span>
            <div className="mt-2 flex w-full gap-2">
              <button type="button" onClick={restart} className="h-10 flex-1 rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk">
                {p.again}
              </button>
              <button type="button" onClick={onClose} className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2">
                {p.close}
              </button>
            </div>
          </div>
        ) : (
          <Body key={tick} game={game} words={words} onScore={bump} onFinish={finish} />
        )}
      </div>
    </div>
  );
}

type BodyProps = { words: GameWord[]; onScore: (n: number) => void; onFinish: () => void };

function Body({ game, ...rest }: BodyProps & { game: GameId }) {
  if (game === 'spelling') return <Spelling {...rest} />;
  if (game === 'race') return <Race {...rest} />;
  if (game === 'listening') return <Listening {...rest} />;
  if (game === 'sentence') return <Sentence {...rest} />;
  if (game === 'guess') return <Guess {...rest} />;
  return <Duel {...rest} />;
}

const optionStyle =
  'h-10 w-full rounded-[10px] border border-line bg-surface2 px-3 text-start text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink';

/* 1 · spelling: the meaning is the clue, the reader writes the English word. */
function Spelling({ words, onScore, onFinish }: BodyProps) {
  const { t } = useI18n();
  const p = t.games.play;
  const [i, setI] = useState(0);
  const [value, setValue] = useState('');
  const [said, setSaid] = useState<'' | 'right' | 'wrong'>('');
  const word = words[i % words.length];
  const check = () => {
    const ok = value.trim().toLowerCase() === word.word.toLowerCase();
    if (ok) onScore(10);
    setSaid(ok ? 'right' : 'wrong');
    window.setTimeout(() => {
      setSaid('');
      setValue('');
      if (i + 1 >= ROUNDS) onFinish();
      else setI(i + 1);
    }, 700);
  };
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[calc(11px*var(--ui-scale,1))] text-ink3">{p.spellingHint}</span>
      <b className="text-[calc(14px*var(--ui-scale,1))] font-bold text-ink">{word.ar}</b>
      <button type="button" onClick={() => speak(word.word)} className="flex h-9 w-fit items-center gap-2 rounded-full border border-gold/40 bg-gold/[0.08] px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
        <Icon name="play" size={12} />
        {p.hear}
      </button>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && check()}
        aria-label={p.typeAnswer}
        placeholder={p.typeAnswer}
        dir="ltr"
        className="h-11 rounded-[10px] border border-line bg-surface2 px-3 font-en text-[calc(13px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3"
      />
      <button type="button" onClick={check} disabled={!value.trim()} className="h-10 rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk disabled:opacity-50">
        {p.check}
      </button>
      {said ? <span className={'text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' + (said === 'right' ? 'text-goldBright' : 'text-danger')}>{said === 'right' ? p.right : p.wrong}</span> : null}
    </div>
  );
}

/* 2 · race: the clock is the game, one meaning per question. */
function Race({ words, onScore, onFinish }: BodyProps) {
  const { t, lang } = useI18n();
  const p = t.games.play;
  const [left, setLeft] = useState(45);
  const [i, setI] = useState(0);
  const done = useRef(false);
  useEffect(() => {
    const id = window.setInterval(() => setLeft((v) => (v <= 1 ? 0 : v - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (left === 0 && !done.current) {
      done.current = true;
      onFinish();
    }
  }, [left, onFinish]);
  const word = words[i % words.length];
  const options = useMemo(() => shuffle([word, ...shuffle(words.filter((w) => w.word !== word.word)).slice(0, 2)]), [word, words]);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
        <span>{p.timeLeft}: <b className="text-ink2">{num(left, lang)}</b></span>
      </div>
      <b className="font-en text-[calc(17px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">{word.word}</b>
      {options.map((o) => (
        <button
          key={o.word}
          type="button"
          className={optionStyle}
          onClick={() => {
            if (o.word === word.word) onScore(10);
            setI(i + 1);
          }}
        >
          {o.ar}
        </button>
      ))}
    </div>
  );
}

/* 3 · listening: the word is spoken and the reader picks the meaning. Without speech the round says so and
   shows the definition instead of going silent. */
function Listening({ words, onScore, onFinish }: BodyProps) {
  const { t } = useI18n();
  const p = t.games.play;
  const [i, setI] = useState(0);
  const word = words[i % words.length];
  const options = useMemo(() => shuffle([word, ...shuffle(words.filter((w) => w.word !== word.word)).slice(0, 2)]), [word, words]);
  const supported = canSpeak();
  return (
    <div className="flex flex-col gap-2.5">
      {supported ? (
        <button type="button" onClick={() => speak(word.word)} className="flex h-11 items-center justify-center gap-2 rounded-[10px] border border-gold/40 bg-gold/[0.08] text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright">
          <Icon name="play" size={13} />
          {p.playWord}
        </button>
      ) : (
        <span className="rounded-[10px] border border-dashed border-line px-3 py-2 text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{p.noSpeech}</span>
      )}
      <span className="text-[calc(11px*var(--ui-scale,1))] text-ink3">{p.pickMeaning}</span>
      {options.map((o) => (
        <button
          key={o.word}
          type="button"
          className={optionStyle}
          onClick={() => {
            if (o.word === word.word) onScore(10);
            if (i + 1 >= ROUNDS) onFinish();
            else setI(i + 1);
          }}
        >
          {o.ar}
        </button>
      ))}
    </div>
  );
}

/* 4 · sentence: the words are shuffled and the reader puts them back in order. */
function Sentence({ words, onScore, onFinish }: BodyProps) {
  const { t } = useI18n();
  const p = t.games.play;
  const [i, setI] = useState(0);
  const target = words[i % words.length].sentence.replace(/[.]$/, '');
  const parts = useMemo(() => target.split(' '), [target]);
  const [picked, setPicked] = useState<string[]>([]);
  const pool = useMemo(() => shuffle(parts.map((w, k) => ({ w, k }))), [parts]);
  const [used, setUsed] = useState<number[]>([]);
  const [said, setSaid] = useState<'' | 'right' | 'wrong'>('');
  const submit = () => {
    const ok = picked.join(' ') === target;
    if (ok) onScore(10);
    setSaid(ok ? 'right' : 'wrong');
    window.setTimeout(() => {
      setSaid('');
      setPicked([]);
      setUsed([]);
      if (i + 1 >= ROUNDS) onFinish();
      else setI(i + 1);
    }, 700);
  };
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[calc(11px*var(--ui-scale,1))] text-ink3">{p.arrange}</span>
      <div className="min-h-[42px] rounded-[10px] border border-line bg-surface2 px-2 py-2 text-start font-en text-[calc(11.5px*var(--ui-scale,1))] text-ink" dir="ltr">
        {picked.join(' ')}
      </div>
      {/* The English words read left to right even inside the RTL page, so the pool carries its own direction and the
          sentence is built in the order the reader taps, not in the order the chips happen to be laid out. */}
      <div dir="ltr" className="flex flex-wrap justify-start gap-1.5">
        {pool.map((x) => (
          <button
            key={x.k}
            type="button"
            disabled={used.includes(x.k)}
            onClick={() => {
              setPicked([...picked, x.w]);
              setUsed([...used, x.k]);
            }}
            className="rounded-full border border-line bg-surface2 px-2.5 py-1 font-en text-[calc(11px*var(--ui-scale,1))] text-ink2 disabled:opacity-35"
          >
            {x.w}
          </button>
        ))}
      </div>
      <button type="button" onClick={submit} disabled={picked.length !== parts.length} className="h-10 rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk disabled:opacity-50">
        {p.check}
      </button>
      {said ? <span className={'text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' + (said === 'right' ? 'text-goldBright' : 'text-danger')}>{said === 'right' ? p.right : p.wrong}</span> : null}
    </div>
  );
}

/* 5 · guess: six wrong letters, then the word is shown. */
function Guess({ words, onScore, onFinish }: BodyProps) {
  const { t, lang } = useI18n();
  const p = t.games.play;
  const [i, setI] = useState(0);
  const word = words[i % words.length];
  const letters = word.word.toLowerCase().split('');
  const [tried, setTried] = useState<string[]>([]);
  const wrong = tried.filter((l) => !letters.includes(l)).length;
  const solved = letters.every((l) => !/[a-z]/.test(l) || tried.includes(l));
  const lost = wrong >= 6;
  const next = useCallback(() => {
    setTried([]);
    if (i + 1 >= ROUNDS) onFinish();
    else setI(i + 1);
  }, [i, onFinish]);
  useEffect(() => {
    if (solved || lost) {
      if (solved) onScore(10);
      const id = window.setTimeout(next, 900);
      return () => window.clearTimeout(id);
    }
  }, [solved, lost, next, onScore]);
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[calc(11px*var(--ui-scale,1))] text-ink3">{p.guessHint.replace('{n}', num(6 - wrong, lang))}</span>
      <b className="text-[calc(13px*var(--ui-scale,1))] font-bold text-ink">{word.ar}</b>
      <div className="flex justify-center gap-1 font-en text-[calc(18px*var(--ui-scale,1))] font-bold tracking-[0.12em] text-ink" dir="ltr">
        {letters.map((l, k) => (
          <span key={k}>{tried.includes(l) || solved || lost || !/[a-z]/.test(l) ? l : '_'}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {'abcdefghijklmnopqrstuvwxyz'.split('').map((l) => (
          <button
            key={l}
            type="button"
            disabled={tried.includes(l) || solved || lost}
            onClick={() => setTried([...tried, l])}
            className="h-8 rounded-[7px] border border-line bg-surface2 font-en text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2 disabled:opacity-30"
          >
            {l}
          </button>
        ))}
      </div>
      <span className="text-center text-[calc(10px*var(--ui-scale,1))] text-ink3">{lang === 'ar' ? word.en : word.ar}</span>
    </div>
  );
}

/* 6 · duel: the same questions against a bot that answers on a timer. The result is a comparison, not a prize. */
function Duel({ words, onScore, onFinish }: BodyProps) {
  const { t, lang } = useI18n();
  const p = t.games.play;
  const [i, setI] = useState(0);
  const [bot, setBot] = useState(0);
  const [you, setYou] = useState(0);
  const word = words[i % words.length];
  const options = useMemo(() => shuffle([word, ...shuffle(words.filter((w) => w.word !== word.word)).slice(0, 2)]), [word, words]);
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (Math.random() < 0.65) setBot((v) => v + 1);
    }, 1600);
    return () => window.clearTimeout(id);
  }, [i]);
  const answer = (right: boolean) => {
    const nextYou = right ? you + 1 : you;
    setYou(nextYou);
    if (i + 1 >= 6) {
      if (nextYou > bot) onScore(20);
      else if (nextYou === bot) onScore(10);
      window.setTimeout(onFinish, 200);
    } else setI(i + 1);
  };
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink3">
        <span>{p.you}: <b className="text-goldBright">{num(you, lang)}</b></span>
        <span>{p.bot}: <b className="text-ink2">{num(bot, lang)}</b></span>
      </div>
      <b className="font-en text-[calc(16px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">{word.word}</b>
      {options.map((o) => (
        <button key={o.word} type="button" className={optionStyle} onClick={() => answer(o.word === word.word)}>
          {o.ar}
        </button>
      ))}
    </div>
  );
}
