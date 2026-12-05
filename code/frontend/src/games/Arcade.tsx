// LUXA arcade: ten English-learning games, weekly leagues and temporary multiplayer rooms.
// The server owns the catalogue, the score, the XP and the room; the page only plays and reports.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { flashDeck, learnOverview } from '../learn/api';
import * as api from './api';
import { AdSlot } from '../ads/AdSlot';

type Pair = { word: string; ar: string; def?: string; ex?: { ar?: string; en?: string }[] };
type Q = { q: string; opts: string[]; ok: number; img?: string; speak?: string };

const shuffle = <T,>(a: T[]): T[] => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};
const take = <T,>(a: T[], n: number): T[] => shuffle(a).slice(0, n);

/** Spelling practice uses vocabulary from the learner’s current level. */
function spellingQuestions(deck: Pair[]): Q[] {
  const letters = 'abcdefghijklmnoprstuwy'.split('');
  return take(deck, 8).map((p) => {
    const w = p.word;
    const at = Math.max(1, Math.floor(w.length / 2));
    const okLetter = w[at];
    const shown = w.slice(0, at) + '_' + w.slice(at + 1);
    const wrong = new Set<string>();
    while (wrong.size < 3) { const c = letters[Math.floor(Math.random() * letters.length)]; if (c !== okLetter) wrong.add(c); }
    const opts = shuffle([okLetter, ...wrong]);
    return { q: shown + '  (' + p.ar + ')', opts, ok: opts.indexOf(okLetter) };
  });
}

/**
 * The image challenge: a ready-made drawing and four English words, one of them the drawing. The pictures are ours,
 * shipped with the build; nothing is uploaded and nothing is fetched from outside.
 */
const PICTURES: { id: string; word: string }[] = [
  { id: 'apple', word: 'apple' }, { id: 'cup', word: 'cup' }, { id: 'key', word: 'key' },
  { id: 'sun', word: 'sun' }, { id: 'tree', word: 'tree' }, { id: 'book', word: 'book' },
  { id: 'clock', word: 'clock' }, { id: 'cat', word: 'cat' }, { id: 'house', word: 'house' },
  { id: 'car', word: 'car' }, { id: 'umbrella', word: 'umbrella' }, { id: 'fish', word: 'fish' },
];

function imageQuestions(): Q[] {
  return take(PICTURES, 10).map((p) => {
    const wrong = take(PICTURES.filter((x) => x.id !== p.id), 3).map((x) => x.word);
    const opts = shuffle([p.word, ...wrong]);
    return { q: p.id, img: p.id, opts, ok: opts.indexOf(p.word) };
  });
}

/** The quiz: an English word the member opened, four Arabic meanings, one right. */
function quizQuestions(deck: Pair[]): Q[] {
  const pool = deck.slice(0, 40);
  return take(pool, Math.min(10, pool.length)).map((p) => {
    const wrong = take(pool.filter((x) => x.ar !== p.ar), 3).map((x) => x.ar);
    const opts = shuffle([p.ar, ...wrong]);
    return { q: p.word, opts, ok: opts.indexOf(p.ar) };
  });
}

/** A definition becomes the prompt; the learner chooses the English word it describes. */
function definitionQuestions(deck: Pair[]): Q[] {
  const pool = deck.filter((p) => p.def && p.word);
  return take(pool, Math.min(8, pool.length)).map((p) => {
    const wrong = take(pool.filter((x) => x.word !== p.word), 3).map((x) => x.word);
    const opts = shuffle([p.word, ...wrong]);
    return { q: p.def!, opts, ok: opts.indexOf(p.word) };
  });
}

/** The learner hears an English word and identifies it without seeing its spelling first. */
function listeningQuestions(deck: Pair[]): Q[] {
  return take(deck, Math.min(8, deck.length)).map((p) => {
    const wrong = take(deck.filter((x) => x.word !== p.word), 3).map((x) => x.word);
    const opts = shuffle([p.word, ...wrong]);
    return { q: '', speak: p.word, opts, ok: opts.indexOf(p.word) };
  });
}

/** Learners rebuild a real example sentence from the academy dictionary. */
function sentenceQuestions(deck: Pair[]): Q[] {
  const examples = deck.flatMap((p) => (p.ex ?? [])
    .filter((x) => typeof x.en === 'string' && x.en.trim().split(/\s+/).length >= 4)
    .map((x) => ({ en: x.en!.trim(), ar: x.ar ?? p.ar })));
  return take(examples, Math.min(8, examples.length)).map((example) => {
    const words = example.en.match(/[A-Za-z]+(?:['’][A-Za-z]+)?|[^\w\s]/g) ?? [];
    const distractors = new Set<string>();
    for (let tries = 0; distractors.size < 3 && tries < 30; tries += 1) {
      const shuffled = shuffle(words);
      const sentence = shuffled.reduce((out, token) => /[.,!?;:]/.test(token) ? out.trimEnd() + token : (out ? out + ' ' : '') + token, '');
      if (sentence && sentence !== example.en) distractors.add(sentence);
    }
    const opts = shuffle([example.en, ...distractors]);
    return { q: example.ar, opts, ok: opts.indexOf(example.en) };
  });
}

function speakEnglish(word: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = 'en-US';
  utterance.rate = 0.86;
  window.speechSynthesis.speak(utterance);
}

type RoundProps = { deck: Pair[]; onDone: (score: number, durMs: number) => void };

/** A question round: the configured time limit is measured against the clock; right answers add 10 and wrong answers subtract 4. */
function ChoiceRound({ qs, onDone, timeLimit = 10 }: { qs: Q[]; onDone: (score: number, durMs: number) => void; timeLimit?: number }) {
  const { t } = useSettings();
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(timeLimit);
  const start = useRef(0);
  useEffect(() => { start.current = Date.now(); return () => { if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel(); }; }, []);
  const q = qs[i];
  const finish = useCallback((s: number) => onDone(Math.max(0, Math.min(1000, s)), Date.now() - start.current), [onDone]);
  const next = useCallback((delta: number) => {
    const s = Math.max(0, score + delta);
    setScore(s);
    setPicked(null);
    setLeft(timeLimit);
    if (i + 1 >= qs.length) finish(s); else setI(i + 1);
  }, [finish, i, qs.length, score, timeLimit]);
  // Ten seconds a question: the deadline is read from the clock, so a slow tab cannot buy extra time.
  useEffect(() => {
    if (!q) return undefined;
    const t0 = Date.now();
    const id = setInterval(() => {
      const el = Math.floor((Date.now() - t0) / 1000);
      if (el >= timeLimit) { clearInterval(id); next(-4); return; }
      setLeft(timeLimit - el);
    }, 300);
    return () => clearInterval(id);
  }, [i, q, next, timeLimit]);
  if (!q) return null;
  return (
    <div className="stack">
      <div className="row between"><span className="chip" dir="ltr">{i + 1 + ' / ' + qs.length}</span><span className="chip" dir="ltr">{t('gTime') + ' ' + left}</span><span className="chip" dir="ltr">{t('gScore') + ' ' + score}</span></div>
      {q.img ? <img className="gimg" src={'/images/challenge/' + q.img + '.svg'} alt={t('gPick')} width={240} height={160} />
        : q.speak ? <div className="stack"><p className="gq">{t('gListenPrompt')}</p>{typeof window !== 'undefined' && 'speechSynthesis' in window ? <button type="button" className="btn ghost" onClick={() => speakEnglish(q.speak!)}>{t('gListen')}</button> : <p className="muted tiny">{t('gListenUnsupported')}</p>}</div>
          : <p className="gq" dir="auto">{q.q}</p>}
      <div className="gopts">
        {q.opts.map((o, k) => (
          <button key={k} type="button" dir="auto" className={'btn gopt' + (picked === k ? (k === q.ok ? ' primary' : ' ghost') : '')} disabled={picked !== null} onClick={() => { setPicked(k); setTimeout(() => next(k === q.ok ? 10 : -4), 450); }}>{o}</button>
        ))}
      </div>
    </div>
  );
}

/** A pairing round: match the English word with its Arabic meaning (or, in memory mode, turn cards over). */
function PairRound({ pairs, memory, onDone }: { pairs: Pair[]; memory: boolean; onDone: (score: number, durMs: number) => void }) {
  const { t } = useSettings();
  const start = useRef(0);
  useEffect(() => { start.current = Date.now(); }, []);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [miss, setMiss] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const cards = useMemo(() => shuffle(pairs.flatMap((p, i) => [{ i, text: p.word, side: 'w' }, { i, text: p.ar, side: 'a' }])), [pairs]);
  useEffect(() => {
    if (found.length === pairs.length) onDone(Math.max(0, Math.min(1000, pairs.length * 10 - miss * 4)), Date.now() - start.current);
  }, [found, miss, onDone, pairs.length]);
  const tap = (idx: number) => {
    if (found.includes(cards[idx].i) || open.includes(idx)) return;
    if (memory) {
      const o = [...open, idx];
      setOpen(o);
      if (o.length === 2) {
        const [x, y] = o;
        if (cards[x].i === cards[y].i) { setFound((f) => [...f, cards[x].i]); setOpen([]); } else { setMiss((m) => m + 1); setTimeout(() => setOpen([]), 700); }
      }
      return;
    }
    if (sel === null) { setSel(idx); return; }
    if (cards[sel].i === cards[idx].i && cards[sel].side !== cards[idx].side) { setFound((f) => [...f, cards[sel].i]); setSel(null); }
    else { setMiss((m) => m + 1); setSel(null); }
  };
  return (
    <div className="stack">
      <div className="row between"><span className="chip" dir="ltr">{t('gRight') + ' ' + found.length + '/' + pairs.length}</span><span className="chip" dir="ltr">{t('gWrong') + ' ' + miss}</span></div>
      <div className={'gpair' + (memory ? ' mem' : '')}>
        {cards.map((c, idx) => {
          const shown = memory ? (open.includes(idx) || found.includes(c.i)) : (!found.includes(c.i) && (sel === idx || c.side === 'w'));
          return (
            <button key={idx} type="button" dir="auto" className={'btn gcard' + (found.includes(c.i) ? ' primary' : '') + (sel === idx ? ' on' : '')} disabled={found.includes(c.i)} onClick={() => tap(idx)}>
              {shown ? c.text : '؟'}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Each vocabulary game uses the learner’s current CEFR level rather than mixing beginner and advanced words. */
function Round({ game, deck, onDone }: { game: string } & RoundProps) {
  const { t } = useSettings();
  const qs = useMemo(() => {
    if (game === 'math_sprint') return quizQuestions(deck);
    if (game === 'pattern') return sentenceQuestions(deck);
    if (game === 'spelling') return spellingQuestions(deck);
    if (game === 'quick_quiz') return quizQuestions(deck);
    if (game === 'image_match') return imageQuestions();
    if (game === 'definition_match') return definitionQuestions(deck);
    if (game === 'listen_pick') return listeningQuestions(deck);
    return [];
  }, [game, deck]);
  const pairs = useMemo(() => take(deck, game === 'memory_grid' ? 6 : 6), [deck, game]);
  if (game === 'word_match' || game === 'memory_grid') {
    if (pairs.length < 6) return <p className="card muted">{t('gNeedContent')}</p>;
    return <PairRound pairs={pairs} memory={game === 'memory_grid'} onDone={onDone} />;
  }
  if (!qs.length) return <p className="card muted">{t('gNeedContent')}</p>;
  return <ChoiceRound qs={qs} onDone={onDone} timeLimit={game === 'math_sprint' ? 6 : 10} />;
}


/** Bus complete inside a room: five answers on one letter, ninety seconds, three rounds, and the objection vote. */
function BusRoom({ code, onLeave }: { code: string; onLeave: () => void }) {
  const { t } = useSettings();
  const [st, setSt] = useState<api.BusState | null>(null);
  const [a, setA] = useState<Record<string, string>>({ human: '', animal: '', plant: '', object: '', country: '' });
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(() => api.busState(code).then((s) => {
    setSt(s);
    if (s.mine && !s.closed) setA({ human: s.mine.human ?? '', animal: s.mine.animal ?? '', plant: s.mine.plant ?? '', object: s.mine.object ?? '', country: s.mine.country ?? '' });
    return s;
  }).catch((e) => setErr(t(api.errKey(e)))), [code, t]);
  useEffect(() => { void load(); const id = setInterval(() => { if (!document.hidden) void load(); }, 3000); return () => clearInterval(id); }, [load]);
  const cats: [string, string][] = [['human', 'إنسان'], ['animal', 'حيوان'], ['plant', 'نبات'], ['object', 'جماد'], ['country', 'بلاد']];
  if (!st) return <div className="skeleton" />;
  if (!st.started) {
    return (
      <div className="stack">
        <p className="muted tiny" dir="ltr">{code}</p>
        <button type="button" className="btn primary sm" onClick={() => api.busStart(code).then(load).catch((e) => setErr(t(api.errKey(e))))}>{t('gStart')}</button>
        {err ? <div className="notice" role="status"><span>{err}</span></div> : null}
        <button type="button" className="btn ghost sm" onClick={onLeave}>{t('gLeave')}</button>
      </div>
    );
  }
  return (
    <div className="stack">
      <div className="row between"><span className="chip" dir="ltr">{t('busRound') + ' ' + st.round + ' / 3'}</span><span className="chip" dir="ltr">{t('busLetter') + ' ' + st.letter}</span><span className="chip" dir="ltr">{st.closed ? t('gDone') : st.left + 's'}</span></div>
      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}
      {err ? <div className="notice" role="status"><span>{err}</span></div> : null}
      {st.closed ? (
        <div className="stack">
          <b>{t('busPoints')}</b>
          <ul className="board">
            {(st.round_points ?? []).filter((p) => p.points > 0).map((p, i) => (
              <li key={i} className="row between"><span>{p.name.name + ' · ' + p.category + ' · ' + (p.word ?? '')}</span><span dir="ltr">{p.points}</span></li>
            ))}
            {(st.round_points ?? []).every((p) => p.points === 0) ? <p className="muted tiny">{t('busEmpty')}</p> : null}
          </ul>
          <ul className="board">
            {st.scores.map((p, i) => <li key={i} className={'row between' + (p.mine ? ' mine' : '')}><span>{p.name.name}</span><span dir="ltr">{p.score}</span></li>)}
          </ul>
          <button type="button" className="btn primary sm" onClick={() => api.busNext(code).then((r) => { if (r.done) { onLeave(); return undefined; } setNote(''); return load(); }).catch((e) => setErr(t(api.errKey(e))))}>{t('busNextRound')}</button>
        </div>
      ) : (
        <div className="stack">
          {cats.map(([k, label]) => (
            <input key={k} className="input" dir="ltr" value={a[k]} maxLength={24} placeholder={label} aria-label={label} onChange={(e) => setA((o) => ({ ...o, [k]: e.target.value }))} />
          ))}
          <div className="row wrap">
            <button type="button" className="btn primary sm" onClick={() => api.busSubmit(code, a, true).then(() => load()).catch((e) => setErr(t(api.errKey(e))))}>{t('busStop')}</button>
            <button type="button" className="btn ghost sm" onClick={() => api.busSubmit(code, a, false).then(() => setNote(t('busSubmitted'))).catch((e) => setErr(t(api.errKey(e))))}>{t('feedSave')}</button>
          </div>
          <p className="muted tiny" dir="ltr">{st.submitted + ' / ' + st.players + ' ' + t('busSubmitted')}</p>
        </div>
      )}
      <button type="button" className="btn ghost sm" onClick={onLeave}>{t('gLeave')}</button>
    </div>
  );
}

export function Arcade() {
  const { t } = useSettings();
  useTitle(t('gTitle'));
  const [list, setList] = useState<{ level: number; items: api.GameRow[] } | null>(null);
  const [deck, setDeck] = useState<Pair[]>([]);
  const [playing, setPlaying] = useState<api.GameRow | null>(null);
  const [result, setResult] = useState<{ xp: number; best: number; score: number; bot: number | null; elo: number | null } | null>(null);
  const [vsBot, setVsBot] = useState(false);
  const [board, setBoard] = useState<api.Board | null>(null);
  const [league, setLeague] = useState<api.League | null>(null);
  const [table, setTable] = useState<{ title: string; data: api.LeagueTable } | null>(null);
  const [err, setErr] = useState('');
  const [rooms, setRooms] = useState<api.Lobby[] | null>(null);
  const [code, setCode] = useState('');
  const [room, setRoom] = useState<api.LobbyState | null>(null);
  const [tab, setTab] = useState<'solo' | 'group' | 'leagues' | 'rooms'>('solo');
  const load = useCallback(() => api.gameList().then(setList).catch(() => setErr(t('errGeneric'))), [t]);
  const loadLeague = useCallback(() => api.leagueMe().then(setLeague).catch(() => setLeague(null)), []);
  const openTable = (game: string, title: string) => api.leagueBoard(game).then((data) => setTable({ title, data })).catch((e) => setErr(t(api.errKey(e))));
  const loadRooms = useCallback(() => api.lobbyList().then((r) => setRooms(r.items)).catch(() => setRooms([])), []);
  useEffect(() => {
    void load(); void loadRooms(); void loadLeague();
    void learnOverview().then((overview) => flashDeck(overview.level === 'Foundation' ? 'A1' : overview.level, ''))
      .then((d) => setDeck(d.items.map((c) => ({ word: c.word, ar: c.ar, def: c.def ?? undefined, ex: Array.isArray(c.ex) ? c.ex as { ar?: string; en?: string }[] : [] }))))
      .catch(() => setDeck([]));
  }, [load, loadRooms, loadLeague]);
  useEffect(() => {
    if (!room) return undefined;
    const id = setInterval(() => { if (!document.hidden) void api.lobbyState(room.code).then(setRoom).catch(() => undefined); }, 4000);
    return () => clearInterval(id);
  }, [room]);
  const openGame = (g: api.GameRow) => { setPlaying(g); setResult(null); setBoard(null); setErr(''); };
  // The bot plays the same round on this device with a human spread of accuracy: it wins some and loses some, and
  // nothing about it ever reaches the server.
  const botRun = () => Math.round(100 * Math.min(0.95, 0.4 + Math.random() * 0.5));
  const report = (score: number, dur: number) => {
    if (!playing) return;
    const done = (r: { xp: number; elo?: number | null }) => { setResult({ xp: r.xp, best: score, score, bot: vsBot ? botRun() : null, elo: r.elo ?? null }); void load(); void loadLeague(); void api.gameBoard(playing.id).then(setBoard).catch(() => undefined); if (room) void api.lobbyScore(room.code, score).catch(() => undefined); };
    if (room && room.status === 'playing') api.lobbyScore(room.code, score).then(done).catch((e) => setErr(t(api.errKey(e))));
    else api.gameScore(playing.id, score, dur).then(done).catch((e) => setErr(t(api.errKey(e))));
  };
  const createRoom = (g: string) => api.lobbyCreate(g).then((r) => { setCode(r.code); return api.lobbyState(r.code); }).then((s) => { setRoom(s); setTab('rooms'); return loadRooms(); }).catch((e) => setErr(t(api.errKey(e))));
  const joinRoom = () => api.lobbyJoin(code).then((r) => api.lobbyState(r.code)).then((s) => { setRoom(s); return loadRooms(); }).catch((e) => setErr(t(api.errKey(e))));
  const leaveRoom = () => { const c = room?.code; setRoom(null); if (c) void api.lobbyLeave(c).then(loadRooms); };
  const startRoom = () => { if (room) void api.lobbyStart(room.code).then(() => api.lobbyState(room.code)).then(setRoom).catch((e) => setErr(t(api.errKey(e)))); };
  const gameOf = (id: string) => (list?.items ?? []).find((g) => g.id === id) ?? null;

  if (playing) {
    return (
      <div className="stack">
        <div className="row between"><h1>{playing.title}</h1><button type="button" className="btn ghost sm" onClick={() => { setPlaying(null); setResult(null); setBoard(null); }}>{t('gExit')}</button></div>
        {room ? <p className="muted tiny">{t('gRoom') + ': ' + room.code}</p> : null}
        {err ? <div className="notice" role="status"><span>{err}</span></div> : null}
        {result ? (
          <div className="card stack">
            <b>{t('gDone')}</b>
            <p className="gscore" dir="ltr">{result.score}</p>
            <p className="muted tiny" dir="ltr">{t('gXp') + ' +' + result.xp}</p>
            {result.elo !== null ? <p className="muted tiny" dir="ltr">{t('gRating') + ': ' + result.elo}</p> : null}
            {result.bot !== null ? (
              <p className="muted tiny" dir="ltr">{t('gBotScore') + ': ' + result.bot + ' · ' + (result.score > result.bot ? t('gWin') : result.score < result.bot ? t('gLose') : t('gDraw'))}</p>
            ) : null}
            <div className="row wrap">
              <button type="button" className="btn primary sm" onClick={() => { setResult(null); setBoard(null); }}>{t('gAgain')}</button>
              <button type="button" className="btn ghost sm" onClick={() => { setPlaying(null); setResult(null); setBoard(null); }}>{t('gExit')}</button>
            </div>
            {board ? (
              <div className="board">
                <b>{t('gBoard')}</b>
                {board.top.length ? board.top.map((r, i) => (
                  <div key={i} className={'row between' + (r.mine ? ' mine' : '')}><span>{i + 1 + '. ' + r.name.name}</span><span dir="ltr">{r.score}</span></div>
                )) : <p className="muted tiny">{t('gNone')}</p>}
              </div>
            ) : null}
          </div>
        ) : (
          <>
            {room ? null : (
              <div className="row wrap">
                <button type="button" aria-pressed={vsBot} className={'btn sm' + (vsBot ? ' primary' : ' ghost')} onClick={() => setVsBot((v) => !v)}>{t('gBot')}</button>
                {vsBot ? <span className="muted tiny">{t('gBotNote')}</span> : null}
              </div>
            )}
            <Round game={playing.id} deck={deck} onDone={report} />
          </>
        )}
        <div className="panelend" />
      </div>
    );
  }
  return (
    <div className="stack">
      <h1>{t('gTitle')}</h1>
      <p className="muted tiny">{t('gIntro')}</p>
      {err ? <div className="notice" role="status"><span>{err}</span></div> : null}
      <nav className="section-tabs" aria-label={t('gTitle')}>
        {(['solo', 'group', 'leagues', 'rooms'] as const).map((key) => <button key={key} type="button" className={'section-tab' + (tab === key ? ' active' : '')} aria-pressed={tab === key} onClick={() => setTab(key)}>{t('gTab' + key[0].toUpperCase() + key.slice(1))}</button>)}
      </nav>
      {tab === 'leagues' && table ? (
        <div className="card stack">
          <div className="row between"><b>{t('gTable') + ' · ' + table.title}</b>
            <button type="button" className="btn ghost sm" onClick={() => setTable(null)}>{t('gTableClose')}</button></div>
          {table.data.tiers.length === 0 ? <p className="muted tiny">{t('gNoPoints')}</p> : table.data.tiers.map((tier) => (
            <div key={tier.tier} className="stack">
              <b className="muted tiny">{t('gTier') + ' ' + tier.tier}</b>
              <ul className="board">
                {tier.rows.map((r, i) => (
                  <li key={i} className={'row between' + (r.mine ? ' mine' : '')}><span>{i + 1 + '. ' + r.name.name}</span><span dir="ltr">{r.points}</span></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
      {tab === 'leagues' && league ? (
        <div className="card stack">
          <div className="row between"><b>{t('gLeague')}</b><span className="chip" dir="ltr">{league.week}</span></div>
          {league.items.length === 0 ? <p className="muted tiny">{t('gLeagueNone')}</p> : (
            <>
              <p className="muted tiny">{t('gLeagueIntro')}</p>
              <ul className="rows">
                {league.items.map((it) => (
                  <li key={it.game}>
                    <span className="row between"><span className="teamname">{it.title}</span><span className="chip">{t('gTier') + ' ' + it.tier}</span></span>
                    <span className="row between"><b dir="ltr" className="nowrap">{t('gRank') + ' ' + it.rank + ' ' + t('gOf') + ' ' + it.in_group}</b><span className="muted tiny" dir="ltr">{it.points + ' ' + t('gPoints') + ' · ' + t('gRating') + ' ' + (it.rating ?? '—')}</span></span>
                    <span className="row wrap">
                      <button type="button" className="btn ghost sm" onClick={() => openTable(it.game, it.title)}>{t('gTable')}</button>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : null}
      {tab === 'solo' ? (list === null ? <div className="skeleton" /> : (
        <div className="arcgrid">
          {list.items.map((g) => (
            <div key={g.id} className="card stack arcard">
              <div className="row between"><b>{g.title}</b><span className="chip">{t('gPlays') + ' ' + g.plays}</span></div>
              <p className="muted tiny" dir="ltr">{g.title_en}</p>
              <p className="muted tiny" dir="ltr">{t('gBest') + ': ' + (g.best ?? '—')}</p>
              {g.elo !== null ? <p className="muted tiny" dir="ltr">{t('gRating') + ': ' + g.elo}</p> : null}
              <div className="row wrap">
                <button type="button" className="btn primary sm" disabled={g.locked} onClick={() => openGame(g)}>{g.locked ? (g.disabled ? t('gUnavailable') : g.access_mode === 'premium' ? t('gPremiumOnly') : t('gLocked')) : t('gPlay')}</button>
                {g.id === 'bus_complete' ? <button type="button" className="btn ghost sm" disabled={g.locked} onClick={() => createRoom(g.id)}>{t('gCreate')}</button> : null}
              </div>
            </div>
          ))}
        </div>
      )) : null}
      {tab === 'solo' ? <AdSlot slot="games" /> : null}
      {tab === 'group' ? <div className="card stack">
        <b>{t('gGroupGames')}</b>
        <p className="muted tiny">{t('gGroupGamesIntro')}</p>
        <div className="arcgrid">
          {['word_match', 'quick_quiz', 'definition_match', 'listen_pick', 'bus_complete'].map((id) => {
            const game = gameOf(id);
            return game ? (
              <div className="stack" key={game.id}>
                <b>{game.title}</b>
                <button type="button" className="btn primary sm" disabled={game.id !== 'bus_complete' || game.locked} onClick={() => createRoom(game.id)}>{game.id === 'bus_complete' ? t('gCreate') : t('gMultiplayerSoon')}</button>
              </div>
            ) : null;
          })}
        </div>
      </div> : null}
      {tab === 'rooms' ? <div className="card stack">
        <b>{t('gRoom')}</b>
        <p className="muted tiny">{t('gRoomIntro')}</p>
        {room && room.game === 'bus_complete' ? <BusRoom code={room.code} onLeave={leaveRoom} /> : null}
        {room && room.game !== 'bus_complete' ? (
          <div className="stack">
            <p className="muted tiny"><b dir="ltr">{room.code}</b> · {room.status === 'playing' ? t('gPlaying') : t('gWaiting')}</p>
            <ul className="board">
              {room.players.map((pl, i) => (
                <li key={i} className={'row between' + (pl.mine ? ' mine' : '')}><span>{pl.name.name}{pl.host ? ' · ' + t('gHost') : ''}</span><span dir="ltr">{pl.score}</span></li>
              ))}
            </ul>
            <div className="row wrap">
              {room.host && room.status === 'open' ? <button type="button" className="btn primary sm" onClick={startRoom}>{t('gStart')}</button> : null}
              {room.status === 'playing' ? <button type="button" className="btn primary sm" onClick={() => openGame(gameOf(room.game) ?? list!.items[0])}>{t('gPlay')}</button> : null}
              <button type="button" className="btn ghost sm" onClick={leaveRoom}>{t('gLeave')}</button>
            </div>
          </div>
        ) : room ? null : (
          <div className="stack">
            <div className="row">
              <input className="input" dir="ltr" value={code} maxLength={6} placeholder={t('gCode')} aria-label={t('gCode')} onChange={(e) => setCode(e.target.value.toUpperCase())} />
              <button type="button" className="btn primary sm" disabled={code.trim().length < 6} onClick={joinRoom}>{t('gJoin')}</button>
            </div>
          </div>
        )}
        {rooms && rooms.length ? (
          <ul className="board">
            {rooms.map((r) => (
              <li key={r.code} className="row between">
                <span>{r.title + ' · ' + r.host.name}</span>
                <span className="row"><span className="chip" dir="ltr">{r.code}</span><button type="button" className="btn sm" disabled={r.in} onClick={() => api.lobbyJoin(r.code).then(() => api.lobbyState(r.code)).then(setRoom).then(loadRooms).catch((e) => setErr(t(api.errKey(e))))}>{r.in ? t('gPlayers') : t('gJoin')}</button></span>
              </li>
            ))}
          </ul>
        ) : null}
      </div> : null}
      <div className="panelend" />
    </div>
  );
}
