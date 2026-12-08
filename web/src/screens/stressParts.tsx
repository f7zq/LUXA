import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { CommentThread, type ThreadRow } from '../ui/Mention';
import { AutoText } from '../ui/AutoText';
import { Icon } from '../ui/icons';
import { VirtualList } from '../ui/Virtual';
import { STRESS_COUNTS, stressData, stressRings, stressSearch, type SPost } from '../content/stress';
import { imgFailed } from '../ui/img';
import { useFocusTrap } from '../ui/FocusTrap';
import { Toast } from '../ui/Toast';
import { copyText } from '../lib/copy';
import { stripHandle } from '../lib/mentions';

/* The screens the heavy dataset reaches. Every card here is one record of the load-test set, drawn with the same
   markup the sample posts use, so the measurement is of the real feed and not of a stand-in.

   VIRTUAL is the one switch this file carries: false lays every record out at once, true keeps only the window
   on screen. The measurement runs the same build both ways. */
const VIRTUAL = true;

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

/** The line that says the heavy set is loaded, and how much of it. */
export function StressStrip() {
  const { t } = useI18n();
  const { s } = useStore();
  if (!s.stress) return null;
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-[9px] border border-gold/40 bg-gold/[0.06] px-3 py-2 text-[calc(10px*var(--ui-scale,1))] leading-[1.75] text-ink2">
      <b className="flex-none text-[calc(10.5px*var(--ui-scale,1))] text-goldBright">{t.stress.on}</b>
      <span className="min-w-0 flex-1">
        {fill(t.stress.body, {
          posts: STRESS_COUNTS.posts.toLocaleString('en-US'),
          comments: STRESS_COUNTS.comments.toLocaleString('en-US'),
          members: STRESS_COUNTS.members.toLocaleString('en-US'),
          messages: STRESS_COUNTS.messages.toLocaleString('en-US'),
        })}
      </span>
      <Link to="/admin" className="flex-none font-semibold text-goldBright no-underline">
        {t.stress.off}
      </Link>
    </p>
  );
}

function when(lang: string, iso: string): string {
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
}

/** One record from the heavy set, drawn as a feed card. */
export function StressCard({ post }: { post: SPost }) {
  const { t, lang } = useI18n();
  const { s, toggleLike, toggleSave } = useStore();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };
  /* The heavy thread sheet holds the keyboard while it is open. */
  const trap = useFocusTrap(open, () => setOpen(false));
  const liked = s.liked[post.id] === true;
  const saved = s.saved[post.id] === true;
  const rows = useMemo<ThreadRow[]>(() => {
    if (!open) return [];
    const list = stressData().comments.get(post.id) ?? [];
    return list.map((c) => ({ id: c.id, name: c.author.name, initials: c.author.initials, handle: c.author.handle, text: c.body }));
  }, [open, post.id]);

  return (
    <article className="card flex flex-col gap-3 p-4" data-stress-post={post.id}>
      <div className="flex items-center gap-2.5">
        <Link to={'/u/' + post.author.handle} className="flex-none" aria-label={post.author.name}>
          <span className="avatar">{post.author.initials}</span>
        </Link>
        <Link to={'/u/' + post.author.handle} className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="block truncate text-base2 font-bold">{post.author.name}</b>
          <span className="block truncate text-meta text-ink3">
            <span dir="ltr">{stripHandle(post.author.handle)}</span> · {when(lang, post.at)}
          </span>
        </Link>
        <span className="flex-none rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
          {post.community}
        </span>
      </div>
      <div className="text-body2 text-inkStrong">
        <AutoText text={post.body} />
      </div>
      <div className="flex items-center justify-between gap-2.5 pt-0.5">
        <div className="flex items-center gap-[18px]">
          <button
            type="button"
            onClick={() => toggleLike(post.id)}
            aria-pressed={liked}
            aria-label={`${post.likes} ${t.home.postActions.like}`}
            className={
              'hit44 inline-flex items-center gap-1.5 text-sm2 [&_svg]:h-[18px] [&_svg]:w-[18px] ' +
              (liked ? 'text-goldBright' : 'text-ink2')
            }
          >
            <span className="font-en text-sm2">{liked ? post.likes + 1 : post.likes}</span>
            <Icon name="heart" />
          </button>
          <button
            type="button"
            data-stress-comments={post.id}
            onClick={() => setOpen(true)}
            aria-expanded={open}
            aria-label={`${post.comments} ${t.home.postActions.comment}`}
            className="hit44 inline-flex items-center gap-1.5 text-sm2 text-ink2 [&_svg]:h-[18px] [&_svg]:w-[18px]"
          >
            <span className="font-en text-sm2">{post.comments}</span>
            <Icon name="comment" />
          </button>
          <button
            type="button"
            onClick={() => void copyText(location.href).then((ok) => say(ok ? t.objectActions.copied : t.failure.copyText))}
            className="hit44 inline-flex items-center gap-1.5 text-sm2 text-ink2 [&_svg]:h-[18px] [&_svg]:w-[18px]"
          >
            <span className="font-en text-sm2">{post.shares}</span>
            <Icon name="share" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => toggleSave(post.id)}
          aria-pressed={saved}
          aria-label={t.home.posts[0].save}
          className={'[&_svg]:h-[18px] [&_svg]:w-[18px] ' + (saved ? 'text-goldBright' : 'text-ink2')}
        >
          <Icon name="bookmark" />
        </button>
      </div>
      <Toast text={toast} />
      {open ? (
        <div ref={trap} className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-4" role="dialog" aria-modal="true" aria-label={t.stress.thread}>
          <div className="flex max-h-[86vh] w-full max-w-[560px] flex-col overflow-hidden rounded-[14px] border border-line bg-surface shadow-pop">
            <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
              <h2 className="m-0 text-base2 font-bold text-ink">
                {t.stress.thread} · <span className="font-en text-ink3">{rows.length}</span>
              </h2>
              <button type="button" onClick={() => setOpen(false)} aria-label={t.stress.close} className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                {t.stress.close}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3.5 py-2" data-stress-thread={post.id}>
              <CommentThread rows={rows} selfHandle="" replyLabel={t.mentions.reply} replyToLabel={t.mentions.replyTo} />
            </div>
          </div>
        </div>
      ) : null}
    </article>
  );
}

/** The feed itself: every record in the heavy set, or the records of one community. */
export function StressFeed({ community }: { community?: string }) {
  const posts = useMemo(() => {
    const all = stressData().posts;
    return community ? all.filter((p) => p.community === community) : all;
  }, [community]);

  if (!VIRTUAL) {
    return (
      <div className="flex flex-col gap-3.5" data-stress-feed={posts.length}>
        {posts.map((post) => (
          <StressCard key={post.id} post={post} />
        ))}
      </div>
    );
  }
  return (
    <VirtualList
      count={posts.length}
      estimate={230}
      gap={14}
      rowKey={(i) => posts[i].id}
      row={(i) => <StressCard post={posts[i]} />}
      label={String(posts.length)}
    />
  );
}

/* ---- the story row and its viewer, over the heavy set ---- */

const STORY_IMAGES = ['/images/story-1.jpg', '/images/story-2.jpg', '/images/story-3.jpg', '/images/story-4.jpg', '/images/story-5.jpg'];
const STORY_MS = 5000;

/** The ring row for the heavy set: one tile per member with pieces, newest first. */
export function StressStories() {
  const { t } = useI18n();
  const { s } = useStore();
  const rings = useMemo(() => stressRings(), []);
  const seen = s.storySeen ?? [];
  const [at, setAt] = useState<number | null>(null);
  return (
    <>
      <div
        className="flex gap-2.5 overflow-x-auto pb-0.5 [scrollbar-width:none] lg:gap-3 [&::-webkit-scrollbar]:hidden"
        data-stress-rings={rings.length}
      >
        <button
          type="button"
          onClick={() => setAt(-1)}
          className="flex h-[118px] w-[78px] flex-none flex-col items-center justify-center gap-2 rounded-md border border-dashed border-gold/40 bg-surface lg:h-[138px] lg:w-[92px]"
        >
          <span className="grid h-[34px] w-[34px] place-items-center rounded-full border border-gold/40 text-gold [&_svg]:h-4 [&_svg]:w-4">
            <Icon name="plus" />
          </span>
          <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{t.home.storyMine}</span>
        </button>
        {rings.map((ring, i) => {
          const wasSeen = ring.pieces.every((p) => seen.includes(p.id));
          return (
            <button
              key={ring.author.key}
              type="button"
              onClick={() => setAt(i)}
              className={
                'relative flex h-[118px] w-[78px] flex-none items-end justify-center overflow-hidden rounded-md border bg-story p-2 lg:h-[138px] lg:w-[92px] ' +
                (wasSeen ? 'border-lineWarm/60 opacity-80' : 'border-gold/60')
              }
            >
              <img loading="lazy" decoding="async" onError={imgFailed} src={STORY_IMAGES[i % STORY_IMAGES.length]} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <span className="absolute inset-0 bg-storyFoot" />
              {ring.pieces.some((p) => p.video) ? (
                <span className="absolute start-2 top-2 grid h-4 w-4 place-items-center rounded-full bg-bg/60 text-ink2">
                  <Icon name="video" size={9} />
                </span>
              ) : null}
              <span className="relative line-clamp-2 w-full text-center text-[calc(10.5px*var(--ui-scale,1))] leading-[1.35] text-ink [overflow-wrap:anywhere]">
                {ring.author.name}
              </span>
            </button>
          );
        })}
      </div>
      {at !== null ? <StressStoryViewer rings={rings} index={at} onClose={() => setAt(null)} /> : null}
    </>
  );
}

function StressStoryViewer({
  rings,
  index,
  onClose,
}: {
  rings: { author: { name: string; initials: string }; pieces: { id: string; body: string; at: string; video: boolean }[] }[];
  index: number;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { markStorySeen } = useStore();
  const [ring, setRing] = useState(Math.max(0, index));
  const [i, setI] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  /* The story fills the screen and holds the keyboard; the focus starts on it so its own keys still work. */
  const trap = useFocusTrap(true, onClose, 'container');
  const current = rings[ring];
  const total = Math.max(1, current?.pieces.length ?? 1);

  useEffect(() => {
    if (current) markStorySeen(current.pieces[0].id);
  }, [current, markStorySeen]);

  const step = (dir: 1 | -1) => {
    setElapsed(0);
    if (dir === 1) {
      if (i + 1 < total) return setI(i + 1);
      if (ring + 1 < rings.length) {
        setRing(ring + 1);
        return setI(0);
      }
      return onClose();
    }
    if (i > 0) return setI(i - 1);
    if (ring > 0) {
      setRing(ring - 1);
      return setI(Math.max(0, (rings[ring - 1]?.pieces.length ?? 1) - 1));
    }
    return onClose();
  };

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setElapsed((e) => e + 50), 50);
    return () => window.clearInterval(id);
  }, [paused]);

  useEffect(() => {
    if (elapsed >= STORY_MS) step(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed]);

  if (!current) return null;
  const piece = current.pieces[i];

  return (
    <div ref={trap} className="fixed inset-0 z-50 flex flex-col bg-bg/95 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={current.author.name}>
      <div className="relative mx-auto flex w-full max-w-[430px] flex-1 flex-col gap-2.5 px-3.5 pb-4 pt-3.5">
        <div className="flex gap-1">
          {Array.from({ length: total }).map((_, k) => (
            <span key={k} className="h-[3px] flex-1 overflow-hidden rounded-full bg-ink3/30">
              <span
                className="block h-full bg-goldBright"
                style={{ width: k < i ? '100%' : k === i ? `${Math.min(100, (elapsed / STORY_MS) * 100)}%` : '0%' }}
              />
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2.5">
          <span className="avatar h-9 w-9 flex-none">{current.author.initials}</span>
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{current.author.name}</b>
            <span className="block truncate text-[calc(10px*var(--ui-scale,1))] text-ink3">
              {new Intl.DateTimeFormat('ar-EG', { hour: '2-digit', minute: '2-digit' }).format(new Date(piece.at))}
            </span>
          </span>
          <button type="button" onClick={onClose} aria-label={t.stress.close} className="flex-none text-ink2">
            <Icon name="close" size={16} />
          </button>
        </div>
        <div
          className="relative flex-1 overflow-hidden rounded-[14px] border border-line bg-story"
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
        >
          <img loading="lazy" decoding="async" onError={imgFailed} src={STORY_IMAGES[ring % STORY_IMAGES.length]} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-0 bg-storyFoot" />
          {piece.video ? (
            <span className="absolute start-3 top-3 rounded-full bg-bg/70 px-2 py-1 text-[calc(9.5px*var(--ui-scale,1))] text-ink2">{t.home.composer.video}</span>
          ) : null}
          <p className="absolute inset-x-0 bottom-0 m-0 px-4 pb-5 text-[calc(13px*var(--ui-scale,1))] leading-[1.9] text-ink [overflow-wrap:anywhere]">
            {piece.body}
          </p>
          <button type="button" aria-label="prev" onClick={() => step(-1)} className="absolute inset-y-0 start-0 w-1/3" />
          <button type="button" aria-label="next" onClick={() => step(1)} className="absolute inset-y-0 end-0 w-1/3" />
        </div>
      </div>
    </div>
  );
}

/** The search page's results over the heavy set: members by name or handle, then posts by body. */
export function StressResults({ q }: { q: string }) {
  const { t } = useI18n();
  const hits = useMemo(() => stressSearch(q), [q]);
  const row = (i: number) => {
    const h = hits[i];
    return (
      <Link to={h.to} className="flex items-start gap-2.5 px-3.5 py-3" data-stress-hit={h.id}>
        <span className="mt-0.5 flex-none text-ink3">
          <Icon name="arrowUpRight" size={12} />
        </span>
        <div className="min-w-0 flex-1 text-end">
          <b className="block truncate text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{h.title}</b>
          <span className="mt-0.5 block truncate text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{h.sub}</span>
        </div>
        <span className="mt-0.5 flex-none rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink3">
          {h.kind === 'member' ? t.stress.member : t.stress.post}
        </span>
      </Link>
    );
  };
  if (hits.length === 0) {
    return (
      <p className="m-0 rounded-[10px] border border-line bg-surface px-3.5 py-4 text-center text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
        {t.searchPage.empty}
      </p>
    );
  }
  const count = <span className="text-end text-[calc(10px*var(--ui-scale,1))] text-ink3">{fill(t.stress.count, { n: hits.length })}</span>;
  if (!VIRTUAL) {
    return (
      <>
        {count}
        <section className="card flex flex-col p-0" data-stress-results={hits.length}>
          {hits.map((h, i) => (
            <div key={h.kind + h.id} className={i ? 'border-t border-line' : ''}>
              {row(i)}
            </div>
          ))}
        </section>
      </>
    );
  }
  return (
    <>
      {count}
      <section className="card flex flex-col p-0">
        <VirtualList count={hits.length} estimate={62} row={row} rowKey={(i) => hits[i].kind + hits[i].id} label={String(hits.length)} />
      </section>
    </>
  );
}
