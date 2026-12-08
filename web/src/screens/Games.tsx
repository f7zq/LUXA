import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import type { IconName } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore, REWARD } from '../store';
import { Toast } from '../ui/Toast';
import { NextSteps } from '../ui/ScreenLinks';
import { InviteDialog } from '../ui/InviteDialog';
import { members } from '../content/members';
import { GamePlay, type GameId } from '../ui/GamePlay';
import { num, count, smallCount, smallOrdinal } from '../lib/numbers';
import { zero } from '../lib/zero';

/* 05 · 18 — الألعاب والتحديات. الأرقام من الموكاب المعتمد: المستوى 450/600، تحدي اليوم، أفضل نتيجة لكل لعبة،
   المبارزات، ولوحة المتصدرين. الحالة محلية: فتح تفاصيل لعبة، دور في مبارزة، وتفاصيل صف في اللوحة.
   لعبة الموكاب 05 كانت بتعرض ترتيب متضارب (المركز 2 بنقاط أعلى من المركز 1)، فاتوحّد الترتيب مع الموكاب 18. */

type Duel = { id: string; name: string; score: string; state: string };

const GAME_ICON: Record<string, IconName> = {
  spelling: 'pencil',
  race: 'flag',
  sentence: 'poll',
  guess: 'search',
  duel: 'star',
  listening: 'video',
};

/* Arabic counts a small number differently from a large one, so the play count is worded, not glued to a noun. */
function playsLabel(n: number, lang: string) {
  if (n === 0) return lang === 'ar' ? 'لم تُلعب بعد' : 'not played yet';
  if (lang !== 'ar') return n === 1 ? '1 play' : `${n} plays`;
  if (n === 1) return 'مرة واحدة';
  if (n === 2) return 'مرتين';
  return count(n, lang, { zero: 'مرة', one: 'مرة', two: 'مرتين', few: 'مرات', many: 'مرة', other: 'مرة' });
}

export function Games() {
  const { t, lang } = useI18n();
  const g = t.games;
  const [toast, setToast] = useState('');
  const { s, addPoints, touch } = useStore();
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };
  /* A card elsewhere can point at one game by name (`/games?play=listening`), so the promise made on that card
     opens the game itself instead of the hub. */
  const [params] = useSearchParams();
  const asked = params.get('play');
  const [play, setPlay] = useState<{ game: GameId; reward: number } | null>(() =>
    asked && GAME_ICON[asked] ? { game: asked as GameId, reward: REWARD.game } : null,
  );
  const [inviteFor, setInviteFor] = useState<string | null>(null);
  const [duels, setDuels] = useState<Duel[]>(() => g.duels.map((d) => ({ id: d.id, name: d.name, score: d.score, state: d.state })));
  const [allDuels, setAllDuels] = useState(false);
  const [allBoard, setAllBoard] = useState(false);
  const [row, setRow] = useState<string | null>(null);

  /* Playing a duel is a finished piece of work, so it pays the way a lesson does and keeps the streak. */
  const playDuel = (id: string) => {
    /* The plan's daily game limit is counted where the play is recorded: past it the duel stays open and the bar
       under the app bar says why. */
    if (!addPoints(REWARD.game, 'game')) return;
    setDuels((ds) => ds.map((d) => (d.id === id ? { ...d, state: 'waiting' } : d)));
    touch();
    say(g.played);
  };

  /* the board names the same members the rest of the app shows, so a name or an avatar opens that member's page;
     the reader's own row opens their profile */
  const handleByName = Object.fromEntries(members.map((m) => [t.members[m.key].name, m.handle]));
  const hrefFor = (name: string, id: string) =>
    id === 'b4'
      ? s.boardName === 'anonymous'
        ? ''
        : '/profile'
      : handleByName[name]
        ? '/u/' + handleByName[name]
        : '';

  /* the level is the points the reader holds, and the bar is what is left of the current hundred */
  const level = 1 + Math.floor(s.points / 100);
  const inLevel = s.points % 100;
  /* صف «أنت» بيقرا من الحساب: الاسم من الملف والنقاط من المتجر، ولو مفيش حساب الصف مايتعرضش خالص */
  /* The board shows the name the reader chose in settings: their own, a pseudonym, or none at all. */
  const boardMode = s.boardName ?? 'name';
  /* «بلا اسم» keeps the row and drops the name: the reader is still on the board, just not named. Leaving the
     board altogether is the stats switch, not this choice. */
  const meName =
    boardMode === 'anonymous'
      ? g.member
      : boardMode === 'alias'
        ? (s.boardAlias || '').trim() || g.member
        : (s.profile.name || '').trim();
  /* A board is a ranking: the most points first, and the printed rank is the row's place after sorting, so a
     reader with no points sits last instead of above someone with more. */
  const board = g.board
    .map((r) => (r.id === 'b4' ? { ...r, name: meName || r.name, points: s.points } : r))
    .filter((r) => (r.id === 'b4' ? Boolean(meName) : true))
    .sort((a, b) => Number(b.points) - Number(a.points))
    .map((r, i) => ({ ...r, rank: i + 1 }));
  const top3 = board.slice(0, 3);

  return (
    <Shell
      path="/games"
      head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{g.title}</h1>}
    >
      <div className="flex flex-col gap-3">

        <section className="card p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <b className="block text-[calc(13px*var(--ui-scale,1))] font-bold text-ink">{g.levelNow.replace('{n}', smallOrdinal(level, lang))}</b>
              <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{inLevel === 0 ? zero(lang).notStarted : g.levelSubFmt.replace('{a}', num(inLevel, lang)).replace('{b}', num(100, lang))}</span>
            </div>
            <span className="flex-none rounded-full border border-gold/45 px-2 py-0.5 text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright">
              {s.streak > 0 ? g.streakChip.replace('{n}', count(s.streak, lang, g.streakForms)) : null}
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface3">
            <span className="block h-full rounded-full bg-goldgrad" style={{ width: Math.round((inLevel / 100) * 100) + '%' }} />
          </div>
        </section>

        {g.daily.title ? (
        <section className="card p-3.5">
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <b className="block text-[calc(13px*var(--ui-scale,1))] font-bold text-ink">{g.daily.title}</b>
              <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{g.daily.meta}</span>
            </div>
            <button
              type="button"
              onClick={() => setPlay({ game: 'race', reward: REWARD.dailyGame })}
              className="h-9 flex-none rounded-[9px] bg-goldgrad px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
            >
              {g.daily.start}
            </button>
          </div>

        </section>
        ) : null}

        <div className="flex items-baseline justify-between">
          <h2 className="m-0 text-sm2 font-bold text-ink">{g.section.games}</h2>
          {g.section.count ? (
            <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{g.section.count}</span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
          {g.cards.map((c) => (
            <div key={c.id} className="card flex flex-col gap-1 p-3">
              {/* the whole card is the way in: the game opens on this tap, and the score under it is the real one */}
              <button
                type="button"
                onClick={() => setPlay({ game: c.id as GameId, reward: REWARD.game })}
                className="flex flex-col items-start gap-1 text-start"
              >
                <span className="flex w-full items-center justify-between">
                  <span className="text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">{c.tag}</span>
                  <Icon name={GAME_ICON[c.id] ?? 'star'} size={15} />
                </span>
                <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{c.title}</b>
                <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{c.sub}</span>
                <span className="mt-1 flex w-full items-baseline justify-between text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                  <span>{g.section.best}</span>
                  <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink2">{s.gamePlays[c.id] && (s.gameBest[c.id] ?? 0) > 0 ? num(s.gameBest[c.id] ?? 0, lang) : '—'}</b>
                </span>
              </button>
              <div className="mt-1 flex items-center justify-between gap-1.5 border-t border-line pt-1.5 text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                <span>{playsLabel(s.gamePlays[c.id] ?? 0, lang)}</span>
                <button
                  type="button"
                  onClick={() => setInviteFor(c.title)}
                  aria-label={t.invite.title + ': ' + c.title}
                  className="rounded-full border border-gold/40 bg-gold/[0.08] px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-goldBright"
                >
                  {t.invite.title}
                </button>
              </div>
            </div>
          ))}
        </div>
        {g.cards.length === 0 ? (
          <p className="card m-0 p-4 text-center text-base2 text-ink2">{g.section.emptyGames}</p>
        ) : null}

        <div className="flex items-baseline justify-between">
          <h2 className="m-0 text-sm2 font-bold text-ink">{g.section.duels}</h2>
          {duels.length > 0 ? (
            <button
              type="button"
              onClick={() => setAllDuels((v) => !v)}
              className="hit44 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright lg:hidden"
            >
              {allDuels ? g.section.less : g.section.duelsAll}
            </button>
          ) : null}
        </div>

        <ul className="m-0 flex list-none flex-col gap-2 p-0 lg:grid lg:grid-cols-3">
          {duels.map((d) => (
            <li
              key={d.id}
              className={
                'card flex items-center gap-2 p-2.5 ' +
                (d.state === 'turn' ? 'border-gold/45 ' : '') +
                (d.state === 'turn' || allDuels ? 'flex' : 'hidden lg:flex')
              }
            >
              {hrefFor(d.name, d.id) ? (
                <Link
                  to={hrefFor(d.name, d.id)}
                  aria-label={d.name}
                  className="grid h-8 w-8 flex-none place-items-center rounded-full border border-line bg-surface2 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldBright"
                >
                  {d.name.slice(0, 1)}
                </Link>
              ) : (
                <span className="grid h-8 w-8 flex-none place-items-center rounded-full border border-line bg-surface2 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldBright">
                  {d.name.slice(0, 1)}
                </span>
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                {hrefFor(d.name, d.id) ? (
                  <Link to={hrefFor(d.name, d.id)} className="block truncate text-[calc(12px*var(--ui-scale,1))] font-bold text-ink hover:underline">
                    {d.name}
                  </Link>
                ) : (
                  <b className="block truncate text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{d.name}</b>
                )}
                <span className="flex items-center gap-1.5">
                  {/* A bare «٢ – ١» does not say whose is which: each number carries its side. */}
                  <span className="flex items-center gap-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">
                    <span>{g.duelYou}</span>
                    <bdi className="font-en">{d.score.split('–')[0].trim()}</bdi>
                    <span aria-hidden="true">·</span>
                    <span>{g.duelThem}</span>
                    <bdi className="font-en">{(d.score.split('–')[1] || '').trim()}</bdi>
                  </span>
                  {d.state === 'turn' ? (
                    <button
                      type="button"
                      onClick={() => playDuel(d.id)}
                      className="h-7 rounded-[7px] bg-goldgrad px-2 text-[calc(10px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
                    >
                      {g.states.turn}
                    </button>
                  ) : (
                    <span className="rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink3">
                      {g.states.waiting}
                    </span>
                  )}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {duels.length === 0 ? (
          <p className="card m-0 p-4 text-center text-base2 text-ink2">{g.section.emptyDuels}</p>
        ) : null}

        <div className="flex items-baseline justify-between">
          <h2 className="m-0 text-sm2 font-bold text-ink lg:hidden">{g.section.podium}</h2>
          <h2 className="m-0 hidden text-sm2 font-bold text-ink lg:block">{g.section.board}</h2>
          {board.length > 0 ? (
            <button
              type="button"
              onClick={() => setAllBoard((v) => !v)}
              className="hit44 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright lg:hidden"
            >
              {allBoard ? g.section.less : g.section.all}
            </button>
          ) : null}
        </div>
        {board.length === 0 ? (
          <p className="card m-0 p-4 text-center text-base2 text-ink2">{g.section.emptyBoard}</p>
        ) : null}

        {/* The rules of the board are read before a round, not discovered after it: how a point is counted,
            when the board starts over, and whether a mistake costs anything. */}
        <section className="flex flex-col gap-1.5 rounded-[10px] border border-line bg-surface2 p-3" data-board-rules="1">
          <b className="text-end text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">{g.section.rules}</b>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {[
              g.section.rulePoint.replace('{n}', num(REWARD.game, lang)).replace('{d}', num(REWARD.dailyGame, lang)),
              g.section.ruleReset,
              g.section.ruleMiss,
            ].map((line) => (
              <li key={line} className="flex items-start gap-1.5 text-end text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink2">
                <span className="mt-1.5 h-1 w-1 flex-none rounded-full bg-gold/70" />
                <span className="min-w-0 flex-1">{line}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className={'grid grid-cols-3 items-stretch gap-2 ' + (allBoard ? 'hidden' : 'lg:hidden')}>
          {top3.map((r) => (
            <div key={r.id} className="flex h-full flex-col items-center gap-1">
              {/* the rank sits above the card on one baseline, and the three cards share one height: the name
                  wraps inside its card and the points stay pinned to the bottom of every card */}
              <span className="text-[calc(10px*var(--ui-scale,1))] font-bold text-ink3">{r.rank}</span>
              <div className="card flex w-full flex-1 flex-col items-center gap-1 p-2.5">
                <b className="flex w-full flex-1 items-center justify-center text-center text-[calc(11px*var(--ui-scale,1))] font-bold leading-[1.45] text-ink">
                  {hrefFor(r.name, r.id) ? (
                    <Link to={hrefFor(r.name, r.id)} className="hover:underline">
                      {r.name}
                    </Link>
                  ) : (
                    r.name
                  )}
                </b>
                <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{num(r.points, lang)}</span>
              </div>
            </div>
          ))}
        </div>

        <ul className={'card m-0 list-none p-0 px-3 ' + (allBoard ? 'block' : 'hidden lg:block')}>
          {board.map((r) => (
            <li key={r.id} className="border-b border-line last:border-0">
              <div className="flex w-full items-center gap-2 py-2 text-start">
                <span className="w-3 flex-none text-[calc(10.5px*var(--ui-scale,1))] font-bold text-ink3">{num(r.rank, lang)}</span>
                {hrefFor(r.name, r.id) ? (
                  <Link
                    to={hrefFor(r.name, r.id)}
                    aria-label={r.name}
                    className="grid h-7 w-7 flex-none place-items-center rounded-full border border-line bg-surface2 text-[calc(10px*var(--ui-scale,1))] font-bold text-goldBright"
                  >
                    {r.name.slice(0, 1)}
                  </Link>
                ) : (
                  <span className="grid h-7 w-7 flex-none place-items-center rounded-full border border-line bg-surface2 text-[calc(10px*var(--ui-scale,1))] font-bold text-goldBright">
                    {r.name.slice(0, 1)}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <b className="block text-[calc(12px*var(--ui-scale,1))] font-bold leading-[1.45] text-ink">
                    {hrefFor(r.name, r.id) ? (
                      <Link to={hrefFor(r.name, r.id)} className="hover:underline">
                        {r.name}
                      </Link>
                    ) : (
                      r.name
                    )}
                    {r.id === 'b4' ? <span className="ms-1.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright">{g.me}</span> : null}
                  </b>
                  {row === r.id ? <span className="block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{num(r.detail, lang)}</span> : null}
                </span>
                <b className="flex-none text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink2">{num(r.points, lang)}</b>
                <button
                  type="button"
                  aria-expanded={row === r.id}
                  aria-label={r.name}
                  onClick={() => setRow(row === r.id ? null : r.id)}
                  className="grid h-7 w-7 flex-none place-items-center rounded-full border border-line bg-surface2 text-ink3"
                >
                  <Icon name="chevron" size={12} />
                </button>
              </div>
            </li>
          ))}
        </ul>

        {/* الرقم في التصنيف بيقود لصاحب الحساب نفسه وللطريق اللي بيرفعه */}
        <p className="m-0 mt-2 text-center text-[calc(10.5px*var(--ui-scale,1))] leading-[1.9] text-ink3">
          {g.yourPoints}{' '}
          <b className="text-ink2">{smallCount(s.points, lang)}</b>{' '}
          <Link to="/points" className="hit44 tap24 font-semibold text-goldBright underline underline-offset-4">
            {g.howPoints}
          </Link>
        </p>
      </div>
      {play ? <GamePlay game={play.game} reward={play.reward} onClose={() => setPlay(null)} /> : null}
      {inviteFor ? (
        <InviteDialog
          open
          heading={t.invite.gameHeading}
          link={`${window.location.origin}/games`}
          onClose={() => setInviteFor(null)}
        />
      ) : null}
      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/practice', icon: 'pencil', label: t.practice.title },
            { to: '/communities', icon: 'users', label: t.communities.title },
            { to: '/profile/achievements', icon: 'trophy', label: t.profile.tabs.achievements },
        ]}
      />
    </Shell>
  );
}
