import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as Tabs from '@radix-ui/react-tabs';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { motion, useReducedMotion } from 'framer-motion';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { LatinText } from '../ui/Latin';
import { ofCount, pct } from '../lib/numbers';
import { CommentThread, MentionField, sampleRows } from '../ui/Mention';
import { mentionedHandles, startWithMention, stripHandle } from '../lib/mentions';
import { handleOf, storyAuthors } from '../content/members';
import { UserAvatar } from '../ui/UserAvatar';
import { Emoji } from '../ui/Emoji';
import { handleOf as accountHandle } from '../accountCrypto';
import { useStore, type OwnPost } from '../store';
import { storyRings } from '../content/storyData';
import { CAPS, nearCap } from '../lib/caps';
import { kidsMode } from '../lib/kidsPlan';
import { ClampText } from '../ui/ClampText';
import { Toast } from '../ui/Toast';
import { isBirthdayToday } from '../lib/birthday';
import { StressFeed, StressStories, StressStrip } from './stressParts';
import { imgFailed } from '../ui/img';
import { useFocusTrap } from '../ui/FocusTrap';
import { LearningLine } from '../ui/LiveNumbers';

/* 01 · الرئيسية (390) and 14 · الرئيسية (1440).
   Fixes applied against the approved set: the empty gradient "من مكتبة LUXA" block is gone (defect 1), the three
   composer tools are visibly disabled until upload exists (defect 2), story labels are short enough to read whole
   (defect 33), and the copy is Modern Standard Arabic.
   Every control on this screen answers a click: the stories open a viewer, the word button switches between play
   and stop, the composer adds the post to the top of the feed, and like, save, share and comment keep their own
   state. Nothing here talks to a server. */

const STORY_IMAGES = ['/images/story-1.jpg', '/images/story-2.jpg', '/images/story-3.jpg', '/images/story-4.jpg', '/images/story-5.jpg'];
const STORY_MS = 5000;
const STORY_REACTIONS = ['❤', '😂', '😮', '😢'];

function StoryViewer({ index, mine, onClose }: { index: number; mine: boolean; onClose: (note?: string) => void }) {
  const { t, lang } = useI18n();
  /* The story fills the screen and holds the keyboard until it closes. The focus starts on the viewer itself, not
     on a button, so the space bar still pauses the story instead of pressing whatever was focused. */
  const trap = useFocusTrap(true, onClose, 'container');
  const { s: store, markStorySeen } = useStore();
  /* The rings are records: one per member, each holding that member's pieces. «قصتك» steps through the stories the
     reader has posted; a member ring steps through theirs and then moves on to the next member. */
  const rings = useMemo(() => storyRings(), []);
  const own = store.stories ?? [];
  const [ringIdx, setRingIdx] = useState(index);
  /* وضع «قصصك» حالة مش خاصية: العارض بيكمّل من قصصك لقصص غيرك زي أي حلقة، بدل ما يقفل لوحده. */
  const [ownMode, setOwnMode] = useState(mine);
  const ring = rings[ringIdx];
  const total = ownMode ? Math.max(1, own.length) : Math.max(1, ring?.stories.length ?? 1);
  const [i, setI] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState(false);
  const [reactOpen, setReactOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLSpanElement>(null);
  /* قائمة الخيارات تقف مع القصة: ضغطة برة تقفلها، وقطعة جديدة تقفلها، والقصة ترجع تمشي لما تقفل. */
  useEffect(() => {
    if (!menuOpen) return;
    const down = (e: PointerEvent) => {
      const el = menuRef.current;
      if (el && e.target instanceof Node && el.contains(e.target)) return;
      setMenuOpen(false);
      setPaused(false);
    };
    window.addEventListener('pointerdown', down);
    return () => window.removeEventListener('pointerdown', down);
  }, [menuOpen]);
  useEffect(() => {
    setMenuOpen(false);
    setPaused(false);
  }, [i, ringIdx]);
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState('');
  const [reacted, setReacted] = useState('');
  /* The name and the line at the foot come from the record, not from a fixed sentence. */
  const member = ring ? (t.members as Record<string, { name: string }>)[ring.key] : undefined;
  const piece = ownMode ? undefined : ring?.stories[i];
  const name = ownMode ? t.home.storyMine : member?.name ?? '';
  const when = ownMode
    ? t.home.storyNow
    : piece
      ? new Date(piece.at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
      : '';
  const caption = ownMode ? own[i]?.body ?? t.home.storyMine : piece?.body ?? '';

  /* Opening a ring marks it read, and the mark is kept for the next visit. */
  useEffect(() => {
    if (!ownMode && ring) markStorySeen(ring.key);
  }, [ownMode, ring, markStorySeen]);

  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(''), 1800);
    return () => window.clearTimeout(id);
  }, [note]);

  /* The story runs on a clock of its own: a tick every 50ms moves the current segment forward while the viewer is
     not held, so the bar always shows the real time left rather than an animation running beside it. */
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setElapsed((e) => Math.min(STORY_MS, e + 50)), 50);
    return () => window.clearInterval(id);
  }, [paused, i]);

  /* The end of the last story closes the viewer, the way a story ends on its own. */
  /* The end of a piece moves to the next piece, and the end of a member's pieces moves to the next member. */
  const forward = (): boolean => {
    if (i + 1 < total) {
      setI(i + 1);
      setElapsed(0);
      return true;
    }
    if (ringIdx + 1 < rings.length) {
      if (ownMode) setOwnMode(false);
      setRingIdx(ringIdx + 1);
      setI(0);
      setElapsed(0);
      return true;
    }
    return false;
  };

  const back = (): boolean => {
    if (i > 0) {
      setI(i - 1);
      setElapsed(0);
      return true;
    }
    if (ringIdx > 0) {
      const prev = rings[ringIdx - 1];
      setRingIdx(ringIdx - 1);
      setI(Math.max(0, (prev?.stories.length ?? 1) - 1));
      setElapsed(0);
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (elapsed < STORY_MS) return;
    if (!forward()) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed]);

  const go = (dir: 1 | -1) => {
    setPaused(false);
    setElapsed(0);
    const moved = dir === 1 ? forward() : back();
    if (!moved) onClose();
  };

  /* A finger held down pauses the story where it is. A press that lifts within a tap moves the story instead,
     which is why the same press records both the moment and the side it started on. */
  const heldAt = useRef(0);
  const pressedSide = useRef<0 | 1 | -1>(0);
  const press = (dir: 1 | -1) => {
    heldAt.current = Date.now();
    pressedSide.current = dir;
    setPaused(true);
  };
  useEffect(() => {
    const up = () => {
      if (!pressedSide.current) return;
      const held = Date.now() - heldAt.current;
      const dir = pressedSide.current as 1 | -1;
      pressedSide.current = 0;
      setPaused(false);
      if (held < 260) go(dir);
    };
    const drop = () => {
      pressedSide.current = 0;
      setPaused(false);
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', drop);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', drop);
    };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const submit = () => {
    if (draft.trim()) setNote(t.home.storySent);
    setDraft('');
    setOpen(false);
    setReactOpen(false);
  };

  /* Copy the story link: the clipboard API first, then the old selection trick for a browser that refuses it. */
  const copyLink = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      return;
    } catch {
      /* fall through to the selection trick */
    }
    const field = document.createElement('textarea');
    field.value = url;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    try {
      document.execCommand('copy');
    } catch {
      /* nothing else to try */
    }
    document.body.removeChild(field);
  };

  const pickReaction = (emoji: string) => {
    setReacted(emoji);
    setNote(t.home.storyReactSent);
    setReactOpen(false);
  };

  return (
    <div ref={trap} className="fixed inset-0 z-50 flex flex-col bg-bg/95 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={caption}>
      <div className="relative z-40 mx-auto flex w-full max-w-[430px] flex-col gap-2.5 px-3.5 pt-3.5">
        <div className="flex items-center gap-2.5">
          <span ref={menuRef} className="relative flex-none">
            <button
              type="button"
              onClick={() => {
                const next = !menuOpen;
                setMenuOpen(next);
                setPaused(next);
              }}
              aria-label={t.home.storyMenu}
              aria-expanded={menuOpen}
              className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-ink2"
            >
              <Icon name="dots" size={16} />
            </button>
            {menuOpen ? (
              <div className="absolute start-0 top-full z-50 mt-2.5 w-52 rounded-[12px] border border-line bg-surface2 p-2 shadow-pop">
                {(ownMode
                  ? [{ label: t.home.storyCopyLink, done: t.home.storyLinkCopied, icon: 'link' as const }]
                  : [
                      { label: t.home.storyReport, done: t.home.storyReported, icon: 'flag' as const },
                      { label: t.home.storyHide, done: t.home.storyHidden, icon: 'eyeOff' as const },
                      { label: t.home.storyMute, done: t.home.storyMuted, icon: 'bellOff' as const },
                      { label: t.home.storyCopyLink, done: t.home.storyLinkCopied, icon: 'link' as const },
                    ]
                ).map(({ label, done, icon }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      if (done === t.home.storyLinkCopied) {
                        void copyLink().then(() => onClose(done));
                        return;
                      }
                      onClose(done);
                    }}
                    className="flex h-11 w-full items-center gap-2.5 rounded-[8px] px-2.5 text-start text-sm2 text-ink hover:bg-surface3"
                  >
                    <span className="grid h-5 w-5 flex-none place-items-center text-goldBright">
                      <Icon name={icon} size={15} />
                    </span>
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </span>
          {/* One segment per story: the ones behind are full, the current one fills with the clock, the ones
              ahead stay empty, so the reader sees where they are in the set and how much of this story is left. */}
          <span className="flex flex-1 items-center gap-1" aria-hidden="true">
            {Array.from({ length: total }, (_, j) => (
              <span key={j} className="h-1 flex-1 overflow-hidden rounded-full bg-ink3/25">
                <span
                  className="block h-full rounded-full bg-goldBright"
                  style={{ width: j < i ? '100%' : j === i ? `${(elapsed / STORY_MS) * 100}%` : '0%' }}
                />
              </span>
            ))}
          </span>
          <button
            type="button"
            onClick={() => onClose()}
            aria-label={t.home.storyClose}
            className="grid h-9 w-9 flex-none place-items-center rounded-full border border-line bg-surface text-ink2"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

      </div>

      {/* The picture is the story surface: the right half moves forward, the left half goes back, and a finger
          held down on either half stops the clock until it lifts. */}
      <div className="relative mx-auto mt-3 w-full max-w-[430px] flex-1 px-3.5 pb-2">
        <div className="relative h-full overflow-hidden rounded-xl border border-lineWarm bg-surface">
          {ownMode ? (
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface2 px-6 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full border border-gold/40 text-gold">
                <Icon name="plus" size={20} />
              </span>
              <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{t.home.storyNoMedia}</b>
              <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{t.home.storyNoMediaNote}</span>
            </span>
          ) : (
            <img loading="lazy" decoding="async" onError={imgFailed} src={STORY_IMAGES[i % STORY_IMAGES.length]} alt="" className="absolute inset-0 h-full w-full object-cover" />
          )}
          <span className="pointer-events-none absolute inset-0 bg-storyFoot" />
          {/* The author sits over the picture instead of in a band of their own, which hands that band's height to
              the picture. The scrim keeps the name readable on a dark frame without hiding the image. */}
          <span className="pointer-events-none absolute inset-x-0 top-0 block h-24 bg-gradient-to-b from-black/65 via-black/25 to-transparent" />
          {/* The author link takes the ring's own member key, so the handle on the link is the same person whose
              name sits over the picture. It sits above the two tap halves, which otherwise swallow the tap and
              step the story instead of opening the profile. */}
          <Link
            to={'/u/' + handleOf(ring.key)}
            aria-label={name}
            onClick={() => onClose()}
            className="absolute inset-x-0 top-0 z-20 flex items-center gap-2.5 p-3"
          >
            <span className="grid h-9 w-9 flex-none place-items-center rounded-full border border-gold/60 bg-black/45 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldBright backdrop-blur-sm">
              {name.slice(0, 1)}
            </span>
            <span className="flex min-w-0 flex-col items-start">
              <b className="truncate text-sm2 font-bold text-[#f7f2e7] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">{name}</b>
              <span className="text-[calc(10.5px*var(--ui-scale,1))] text-[#f7f2e7]/75">{when}</span>
            </span>
          </Link>
          <span className="pointer-events-none absolute inset-x-0 bottom-0 line-clamp-3 p-4 text-base2 font-semibold text-[#f7f2e7] [overflow-wrap:anywhere]"><LatinText text={caption} /></span>
          {paused ? (
            <span className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-black/45 text-[#f7f2e7] backdrop-blur-sm">
                <Icon name="pause" size={20} />
              </span>
            </span>
          ) : null}
          {/* الاتجاه يتبع اللغة: في العربي الشمال هو اللي بيقدّم، وفي الإنجليزي اليمين. */}
          <button
            type="button"
            aria-label={lang === 'ar' ? t.home.storyNext : t.home.storyPrev}
            onPointerDown={() => press(lang === 'ar' ? 1 : -1)}
            onContextMenu={(e) => e.preventDefault()}
            className="absolute inset-y-0 left-0 w-1/2 touch-none select-none"
          />
          <button
            type="button"
            aria-label={lang === 'ar' ? t.home.storyPrev : t.home.storyNext}
            onPointerDown={() => press(lang === 'ar' ? -1 : 1)}
            onContextMenu={(e) => e.preventDefault()}
            className="absolute inset-y-0 right-0 w-1/2 touch-none select-none"
          />
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[430px] px-3.5 pb-4">
        <p className="m-0 h-4 pb-2 text-center text-[calc(11px*var(--ui-scale,1))] text-goldBright" role="status">
          {note}
        </p>

        {reactOpen ? (
          <div className="absolute inset-x-3.5 bottom-[64px] z-10 flex items-center justify-center gap-2 rounded-full border border-line bg-surface2 p-2 shadow-pop">
            {STORY_REACTIONS.map((e) => (
              <button
                key={e}
                type="button"
                aria-label={`${t.home.storyReact} ${e}`}
                aria-pressed={reacted === e}
                onClick={() => pickReaction(e)}
                className={
                  'grid h-10 w-10 place-items-center rounded-full border text-[calc(18px*var(--ui-scale,1))] ' +
                  (reacted === e ? 'border-gold bg-gold/15' : 'border-line bg-surface')
                }
              >
                <Emoji char={e} size={20} />
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex items-center gap-2">
          {open ? (
            <MentionField
              autoFocus
              value={draft}
              onChange={setDraft}
              onSubmit={submit}
              ariaLabel={t.home.storyReply}
              placeholder={t.home.storyReply}
              className="min-w-0 flex-1"
              fieldClassName="h-11 w-full rounded-full border border-line bg-surface px-4 text-sm2 text-ink placeholder:text-ink3"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setOpen(true);
                /* The story is written by a member, so the reply opens already naming them. */
                const author = mine ? '' : handleOf(storyAuthors[i % storyAuthors.length]);
                if (author) setDraft((d) => startWithMention(d, author));
              }}
              className="h-11 flex-1 rounded-full border border-line bg-surface px-4 text-start text-sm2 text-ink3"
            >
              {t.home.storyReply}
            </button>
          )}
          <button
            type="button"
            aria-label={t.home.storyReact}
            aria-expanded={reactOpen}
            onClick={() => setReactOpen((v) => !v)}
            className={
              'grid h-9 w-9 flex-none place-items-center rounded-full border ' +
              (reactOpen ? 'border-gold/60 bg-gold/15 text-goldBright' : 'border-line bg-surface text-ink2')
            }
          >
            <Icon name="smile" size={16} />
          </button>
          <button
            type="button"
            onClick={open ? submit : () => setOpen(true)}
            aria-label={t.home.storySend}
            className="grid h-11 w-11 flex-none place-items-center rounded-full bg-goldgrad text-goldInk shadow-goldBtn"
          >
            <Icon name="plane" size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

function Stories({ onOpen }: { onOpen: (index: number, mine: boolean) => void }) {
  const { t } = useI18n();
  const { s } = useStore();
  const rings = useMemo(() => storyRings(), []);
  const seen = s.storySeen ?? [];
  const members = t.members as Record<string, { name: string; initials: string }>;
  return (
    <div className="flex gap-2.5 overflow-x-auto pb-0.5 [scrollbar-width:none] lg:gap-3 [&::-webkit-scrollbar]:hidden">
      {/* «قصتك» heads the row, so in Arabic it sits at the right-hand end of it however many rings follow. */}
      <button
        type="button"
        onClick={() => onOpen(0, true)}
        className="flex h-[118px] w-[78px] flex-none flex-col items-center justify-center gap-2 rounded-md border border-dashed border-gold/40 bg-surface lg:h-[138px] lg:w-[92px]"
      >
        <span className="grid h-[34px] w-[34px] place-items-center rounded-full border border-gold/40 text-gold [&_svg]:h-4 [&_svg]:w-4">
          <Icon name="plus" />
        </span>
        <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{t.home.storyMine}</span>
      </button>
      {rings.map((ring, i) => {
        const m = members[ring.key];
        const wasSeen = ring.stories.every((st) => seen.includes(st.id));
        const hasVideo = ring.stories.some((st) => st.kind === 'video');
        return (
          <button
            key={ring.key}
            type="button"
            onClick={() => onOpen(i, false)}
            className={
              'relative flex h-[118px] w-[78px] flex-none items-end justify-center overflow-hidden rounded-md border bg-story p-2 lg:h-[138px] lg:w-[92px] ' +
              (wasSeen ? 'border-lineWarm/60 opacity-80' : 'border-gold/60')
            }
          >
            <img loading="lazy" decoding="async" onError={imgFailed} src={STORY_IMAGES[i % STORY_IMAGES.length]} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute inset-0 bg-storyFoot" />
            {hasVideo ? (
              <span className="absolute start-2 top-2 grid h-4 w-4 place-items-center rounded-full bg-bg/60 text-ink2">
                <Icon name="video" size={9} />
              </span>
            ) : null}
            <span className="relative line-clamp-2 w-full text-center text-[calc(10.5px*var(--ui-scale,1))] leading-[1.35] text-ink [overflow-wrap:anywhere]">
              {m?.name ?? ''}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function WordCard() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => setPlaying(false), 4000);
    return () => window.clearTimeout(id);
  }, [playing]);

  return (
    <section className="overflow-hidden rounded-lg border border-gold/40 bg-surface">
      <div className="relative flex min-h-[172px] flex-col items-center justify-center gap-2.5 bg-wordart px-4 pb-[18px] pt-3.5">
        <span className="word-media absolute inset-0">
          <img loading="lazy" decoding="async" onError={imgFailed} src="/images/word.jpg" alt="" className="h-full w-full object-cover" />
          <span className="absolute inset-0 bg-storyTop" />
        </span>
        <span className="absolute start-3.5 top-3 z-[2] text-[calc(11px*var(--ui-scale,1))] text-goldBright">{t.home.word.kicker}</span>
        <button
          type="button"
          onClick={() => setPlaying((v) => !v)}
          aria-label={playing ? t.home.word.stop : t.home.word.play}
          aria-pressed={playing}
          className={
            'absolute end-3.5 top-3 z-[2] grid h-9 w-9 hit44 place-items-center rounded-full border bg-bg/35 text-goldBright [&_svg]:h-[13px] [&_svg]:w-[13px] ' +
            (playing ? 'border-gold ring-2 ring-gold/40' : 'border-gold/40')
          }
        >
          <Icon name={playing ? 'stop' : 'play'} />
        </button>
        {playing ? (
          <motion.span
            aria-hidden="true"
            className="absolute end-2.5 top-2 z-[1] h-11 w-11 rounded-full border border-gold/50"
            animate={reduce ? undefined : { scale: [1, 1.35, 1], opacity: [0.7, 0, 0.7] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
          />
        ) : null}
        <div className="relative z-[2] flex items-baseline gap-2.5">
          <b className="relative z-[2] font-en text-[calc(36px*var(--ui-scale,1))] font-bold leading-[1.1] text-ink">{t.home.word.term}</b>
          <i dir="ltr" className="font-en text-[calc(15px*var(--ui-scale,1))] not-italic text-ink2">{t.home.word.ipa}</i>
        </div>
        <p className="relative z-[2] m-0 text-center text-base2">{t.home.word.gloss}</p>
      </div>
      <div className="flex items-center justify-between gap-2.5 border-t border-line bg-wordFoot px-4 py-[11px]">
        <span className="text-meta text-ink3">{t.home.word.foot}</span>
        <Link to="/lesson/new-word" className="inline-flex items-center gap-1.5 text-sm2 font-semibold text-goldBright">
          {t.home.word.cta} <span aria-hidden="true">←</span>
        </Link>
      </div>
    </section>
  );
}

function Composer({ onPublish }: { onPublish: (text: string) => void }) {
  const { t, lang } = useI18n();
  const [draft, setDraft] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const empty = draft.trim().length === 0;

  const publish = () => {
    if (empty) return;
    onPublish(draft.trim());
    setDraft('');
    if (field.current) field.current.style.height = '';
  };

  return (
    <section className="rounded-lg border border-lineWarm bg-surface p-3">
      <div className="flex items-center gap-2.5">
        {/* A field that wraps: a run of letters with no spaces still breaks inside the box and grows the field
            up to four lines instead of running off in one line. */}
        <textarea
          ref={field}
          rows={1}
          maxLength={CAPS.post}
          aria-label={t.home.composer.placeholder}
          placeholder={t.home.composer.placeholder}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = Math.min(e.target.scrollHeight, 104) + 'px';
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              publish();
            }
          }}
          className="min-h-11 flex-1 resize-none overflow-y-auto rounded-md border border-line bg-surface3 px-3.5 py-2.5 text-sm2 leading-[1.7] text-ink placeholder:text-ink3 max-[639px]:min-h-[66px] max-[380px]:min-h-[76px] max-[380px]:text-[calc(11px*var(--ui-scale,1))]"
        />
        <UserAvatar className="h-11 w-11 rounded-[13px]" />
      </div>
      <div className="my-3 h-px bg-line" />
      <div className="flex items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={publish}
          disabled={empty}
          className="min-h-[34px] rounded-[10px] bg-goldgrad px-[22px] text-sm2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3 disabled:shadow-none"
        >
          {t.home.composer.publish}
        </button>
        {nearCap(draft.length, CAPS.post) ? (
          <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3">
            {ofCount(draft.length, CAPS.post, lang)}
          </span>
        ) : null}
        <div className="flex items-center gap-2">
          {[
            { icon: 'image' as const, label: t.home.composer.image },
            { icon: 'video' as const, label: t.home.composer.video },
            { icon: 'poll' as const, label: t.home.composer.poll },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              disabled
              aria-disabled="true"
              title={t.home.composer.disabledHint}
              className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-line bg-field px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2 shadow-sm transition-colors hover:bg-surface3 active:bg-surface3 disabled:cursor-not-allowed disabled:bg-field disabled:text-ink3 disabled:border-line [&_svg]:h-[15px] [&_svg]:w-[15px]"
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/* The options on a post itself. Everyone gets save, copy and report; the reader's own post carries edit and delete
   above them, because those two rewrite the post the feed is holding. */
function PostMenu({
  label,
  id,
  author,
  onEdit,
  onDelete,
}: {
  label: string;
  id: string;
  /** Who wrote the post, so the menu can mute or block them. The reader's own post carries no such row. */
  author?: { handle: string; name: string };
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const { t } = useI18n();
  const d = t.objectActions;
  const { s, toggleSave, toggleHide, toggleMute, toggleBlock, report } = useStore();
  const [toast, setToast] = useState('');
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const saved = s.saved[id] === true;
  const hidden = s.hidden[id] === true;
  const self = accountHandle(s.profile.username);
  const other = Boolean(author && author.handle && author.handle !== self);
  const muted = author ? s.muted.includes(author.handle) : false;
  const blocked = author ? s.blocked.includes(author.handle) : false;
  const item =
    'cursor-pointer rounded-[8px] px-3 py-2 text-sm2 text-ink2 outline-none data-[highlighted]:bg-surface3';
  return (
    <>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" aria-label={label} className="hit44 p-1 text-base leading-none tracking-[0.1em] text-ink3">
          ···
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="min-w-[200px] rounded-md border border-line bg-surface2 p-1 shadow-pop"
        >
          {onEdit ? (
            <DropdownMenu.Item className={item} onSelect={onEdit}>
              {t.home.postActions.edit}
            </DropdownMenu.Item>
          ) : null}
          {onDelete ? (
            <DropdownMenu.Item className={item} onSelect={onDelete}>
              {t.home.postActions.delete}
            </DropdownMenu.Item>
          ) : null}
          <DropdownMenu.Item className={item} onSelect={() => toggleSave(id)}>
            {saved ? t.home.postActions.unsave : t.home.postActions.save}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className={item}
            onSelect={() => {
              void navigator.clipboard?.writeText(location.href);
              setToast(d.copied);
            }}
          >
            {d.copy}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className={item}
            onSelect={() => {
              toggleHide(id);
              setToast(hidden ? d.shown : d.hidden);
            }}
          >
            {hidden ? d.unhide : d.hide}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className={item}
            onSelect={() => {
              report('post', id, author?.name ?? t.home.composer.you);
              setToast(d.reported);
            }}
          >
            {d.report}
          </DropdownMenu.Item>
          {other && author ? (
            <DropdownMenu.Item
              className={item}
              onSelect={() => {
                toggleMute(author.handle);
                setToast(muted ? d.unmuted : d.muted);
              }}
            >
              {muted ? d.unmute : d.mute}
            </DropdownMenu.Item>
          ) : null}
          {other && author ? (
            <DropdownMenu.Item
              className={item}
              onSelect={() => {
                toggleBlock(author.handle);
                setToast(blocked ? d.unblocked : d.blocked);
              }}
            >
              {blocked ? d.unblock : d.block}
            </DropdownMenu.Item>
          ) : null}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
    {toast ? <Toast text={toast} /> : null}
    </>
  );
}

/* The action row every post shares: like adds and removes, save keeps its own state, share copies the post link
   the same way the options menu does, and comment opens a field under the post that adds to the count. */
function PostActions({
  id,
  like,
  comments,
  share,
  save,
  owner = false,
}: {
  id: string;
  like: number;
  comments: number;
  share?: string;
  save?: string;
  /** True on a post the reader wrote: its author can pin one comment under it. */
  owner?: boolean;
}) {
  const { t } = useI18n();
  const { s, toggleLike, toggleSave, addComment, pinComment } = useStore();
  /* on the kids plan a post can be read but not answered: liking is a public write, the comment box is replaced */
  const kids = kidsMode(s);
  const liked = s.liked[id] === true;
  const saved = s.saved[id] === true;
  const extra = s.comments[id] ?? 0;
  const [open, setOpen] = useState(false);
  /* The comments sheet opens over the feed and holds the keyboard while it is open. */
  const trap = useFocusTrap(open, () => setOpen(false));
  const [draft, setDraft] = useState('');
  /* the comment this draft answers, if any: it travels with the posted reply so the list can hang it under
     the comment it was written on */
  const [reply, setReply] = useState<{ id: string; name: string } | null>(null);
  const selfHandle = accountHandle(s.profile.username);
  const thread = (s.commentLog ?? []).filter((c) => c.key === id);
  const rows = [
    ...sampleRows(t, id),
    ...thread.map((c) => ({
      id: c.id,
      name: t.home.composer.you,
      initials: '',
      handle: selfHandle,
      text: c.body,
      replyTo: c.replyTo,
      replyToName: c.replyToName,
    })),
  ];

  const submitComment = () => {
    const body = draft.trim();
    if (body.length === 0) return;
    addComment(id, body, mentionedHandles(body), reply);
    setDraft('');
    setReply(null);
    /* the thread stays open so the reply is seen landing under the comment it answers */
    setOpen(true);
  };

  return (
    <>
      <div className="flex items-center justify-between gap-2.5 pt-0.5">
        <div className="flex items-center gap-[18px]">
          <button
            type="button"
            onClick={kids ? undefined : () => toggleLike(id)}
            disabled={kids}
            aria-pressed={liked}
            aria-label={`${like} ${t.home.postActions.like}`}
            className={'hit44 -mx-[2.5px] px-[2.5px] inline-flex items-center gap-1.5 text-sm2 [&_svg]:h-[18px] [&_svg]:w-[18px] disabled:cursor-not-allowed ' + (liked ? 'text-goldBright' : 'text-ink2')}
          >
            <span className="font-en text-sm2">{liked ? like + 1 : like}</span>
            <Icon name="heart" />
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={`${comments + extra} ${t.home.postActions.comment}`}
            className="hit44 -mx-[6.5px] px-[6.5px] inline-flex items-center gap-1.5 text-sm2 text-ink2 [&_svg]:h-[18px] [&_svg]:w-[18px]"
          >
            <span className="font-en text-sm2">{comments + extra}</span>
            <Icon name="comment" />
          </button>
          {share ? (
            <button
              type="button"
              onClick={() => void navigator.clipboard?.writeText(location.href)}
              className="hit44 -mx-[6.5px] px-[6.5px] inline-flex items-center gap-1.5 text-sm2 text-ink2 [&_svg]:h-[18px] [&_svg]:w-[18px]"
            >
              <span>{share}</span>
              <Icon name="share" />
            </button>
          ) : null}
        </div>
        {save ? (
          <button
            type="button"
            onClick={() => toggleSave(id)}
            aria-pressed={saved}
            aria-label={save}
            className={'hit44 -mx-[13px] px-[13px] [&_svg]:h-[18px] [&_svg]:w-[18px] ' + (saved ? 'text-goldBright' : 'text-ink2')}
          >
            <Icon name="bookmark" />
          </button>
        ) : null}
      </div>
      {/* The thread opens over the feed the way the mockup draws it: an overlay with a header, the list, and the
          writing box under it, instead of stretching the post inside the feed. */}
      {open ? (
        <div
          ref={trap}
          className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.home.postActions.commentsTitle}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
        >
          <div className="flex max-h-[86vh] w-full max-w-[560px] flex-col overflow-hidden rounded-[14px] border border-line bg-surface shadow-pop">
            <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
              <h2 className="m-0 text-base2 font-bold text-ink">
                {t.home.postActions.commentsTitle} · <span className="font-en text-ink3">{comments + extra}</span>
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.home.postActions.close}
                className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
              >
                {t.home.postActions.close}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3.5 py-2">
              <CommentThread
                rows={rows}
                selfHandle={selfHandle}
                onReply={
                  kids
                    ? undefined
                    : (handle, row) => {
                        setDraft((d) => startWithMention(d, handle));
                        setReply({ id: row.id, name: row.name });
                      }
                }
                replyLabel={t.mentions.reply}
                replyToLabel={t.mentions.replyTo}
                showRepliesLabel={t.mentions.showReplies}
                hideRepliesLabel={t.mentions.hideReplies}
                pinnedId={owner ? (s.pinnedComment ?? {})[id] ?? '' : ''}
                onPin={owner ? (commentId) => pinComment(id, (s.pinnedComment ?? {})[id] === commentId ? null : commentId) : undefined}
                pinLabel={t.pins.pin}
                unpinLabel={t.pins.unpin}
                pinnedLabel={t.pins.badge}
              />
            </div>
            <div className="border-t border-line px-3.5 py-2.5">
              {kids ? (
                <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">{t.kidsSafe.allowed}</p>
              ) : (
                <MentionField
                  autoFocus
                  value={draft}
                  onChange={setDraft}
                  onSubmit={submitComment}
                  placeholder={t.home.postActions.writeComment}
                  fieldClassName="h-10 w-full rounded-md border border-line bg-surface3 px-3 text-sm2 text-ink placeholder:text-ink3"
                />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function NewPost({ post }: { post: OwnPost }) {
  const { t, lang } = useI18n();
  const { editPost, deletePost } = useStore();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.body);
  const [askDelete, setAskDelete] = useState(false);
  const when = new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' }).format(new Date(post.at));
  const saveEdit = () => {
    const body = draft.trim();
    if (!body) return;
    editPost(post.id, body);
    setEditing(false);
  };
  return (
    <article className="card flex flex-col gap-3 p-4">
      <div className="flex items-center gap-2.5">
        <Link to="/profile" className="flex-none">
          <UserAvatar className="h-10 w-10 rounded-full" />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="text-base2 font-bold">{t.home.composer.you}</b>
          <span className="text-meta text-ink3">
            {t.home.composer.now} · <span dir="ltr" className="font-en">{when}</span>
          </span>
        </div>
        <PostMenu
          label={t.home.posts[0].menu}
          id={post.id}
          onEdit={() => {
            setDraft(post.body);
            setEditing(true);
            setAskDelete(false);
          }}
          onDelete={() => {
            setAskDelete(true);
            setEditing(false);
          }}
        />
      </div>
      {editing ? (
        <div className="flex flex-col gap-2">
          <textarea
            autoFocus
            rows={3}
            maxLength={CAPS.post}
            aria-label={t.home.postActions.edit}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full resize-none rounded-md border border-gold/45 bg-surface3 px-3 py-2 text-body2 leading-[1.7] text-ink outline-none"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={saveEdit}
              disabled={draft.trim().length === 0}
              className="h-9 rounded-[10px] bg-goldgrad px-4 text-sm2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3 disabled:shadow-none"
            >
              {t.home.postActions.saveEdit}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setDraft(post.body);
              }}
              className="h-9 rounded-[10px] border border-line px-4 text-sm2 font-semibold text-ink2"
            >
              {t.home.postActions.cancel}
            </button>
          </div>
        </div>
      ) : (
        <ClampText text={post.body} className="text-body2 text-inkStrong" />
      )}
      {askDelete ? (
        <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-gold/40 bg-surface2 px-3 py-2">
          <span className="text-meta text-ink2">{t.home.postActions.deleteAsk}</span>
          <button
            type="button"
            onClick={() => deletePost(post.id)}
            className="ms-auto h-8 rounded-[8px] border border-gold/50 px-3 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldBright"
          >
            {t.home.postActions.deleteYes}
          </button>
          <button
            type="button"
            onClick={() => setAskDelete(false)}
            className="h-8 rounded-[8px] border border-line px-3 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2"
          >
            {t.home.postActions.cancel}
          </button>
        </div>
      ) : null}
      {editing || askDelete ? null : (
        <PostActions id={post.id} like={post.likes} comments={post.comments} share={t.home.posts[0].share} save={t.home.posts[0].save} owner />
      )}
    </article>
  );
}

function PostOne() {
  const { t } = useI18n();
  /* a post the reader hid leaves the feed on this device, and the menu brings it back */
  const hidden = useStore().s.hidden['post-1'] === true;
  const p = t.home.posts[0];
  if (hidden) return null;
  return (
    <article className="card flex flex-col gap-3 p-4">
      <div className="flex items-center gap-2.5">
        <Link to={'/u/' + p.handle} className="flex-none" aria-label={p.name}>
          <span className="avatar">{p.initials}</span>
        </Link>
        <Link to={'/u/' + p.handle} className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="text-base2 font-bold">{p.name}</b>
          <span className="text-meta text-ink3">
            <span dir="ltr">{stripHandle(p.handle)}</span> · {p.meta}
          </span>
        </Link>
        <PostMenu label={p.menu} id="post-1" author={{ handle: p.handle, name: p.name }} />
      </div>
      <p className="m-0 text-body2 text-inkStrong">
        {p.body} <strong className="font-bold text-inkStrong">{p.bodyStrong}</strong>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-meta text-ink3">{t.home.postsLabel}</span>
        {p.chips.map((c) => (
          <span key={c.en} className="word-chip">
            <b>{c.en}</b> {c.ar} <Icon name="chevron" />
          </span>
        ))}
      </div>
      <PostActions id="post-1" like={p.like} comments={p.comments} share={p.share} save={p.save} />
    </article>
  );
}

function PostTwo() {
  const { t, lang } = useI18n();
  const hidden = useStore().s.hidden['post-2'] === true;
  const p = t.home.posts[1];
  if (hidden) return null;
  return (
    <article className="card flex flex-col gap-3 p-4">
      <div className="flex items-center gap-2.5">
        <Link to={'/u/' + p.handle} className="flex-none" aria-label={p.name}>
          <span className="avatar">{p.initials}</span>
        </Link>
        <Link to={'/u/' + p.handle} className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="text-base2 font-bold">{p.name}</b>
          <span className="text-meta text-ink3">
            <span dir="ltr">{stripHandle(p.handle)}</span> · {p.meta}
          </span>
        </Link>
        <PostMenu label={p.menu} id="post-2" author={{ handle: p.handle, name: p.name }} />
      </div>
      <p className="m-0 text-body2 text-inkStrong">{p.body}</p>
      <div className="flex flex-col gap-2">
        {p.poll.map((o) => (
          <div key={o.label} className="relative flex h-10 items-center justify-between overflow-hidden rounded-[10px] border border-line bg-surface2 px-3.5 text-sm2">
            <span className="absolute inset-y-0 start-0 border-e border-gold/40 bg-gold/[0.16]" style={{ width: o.pct + '%' }} />
            <span className="relative font-en font-semibold">{o.label}</span>
            <span className="relative text-ink2">{pct(o.pct, lang)}</span>
          </div>
        ))}
      </div>
      {/* The vote line and the actions share a row until the phone is too narrow to hold both, then the
          actions drop under the line instead of pushing the card past the edge. */}
      <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-2">
        <span className="min-w-0 text-meta text-ink3">{p.votes}</span>
        <PostActions id="post-2" like={p.like} comments={p.comments} />
      </div>
    </article>
  );
}

/* Which of the two sample posts each filter keeps. Salwa's post is the one whose story carries the متابع flag,
   so it is what "following" means here; the poll is the community post around the reader, which is what
   "nearby" means in a build with no location. Both filters are real: they pick different posts from the feed. */
const FEED: Record<string, { following: boolean; nearby: boolean }> = {
  'post-1': { following: true, nearby: false },
  'post-2': { following: false, nearby: true },
};

export function Home() {
  const { t } = useI18n();
  const { s, publish } = useStore();
  /* on the kids plan the feed is read-only: the composer is replaced by the line that says so */
  const kids = kidsMode(s);
  const reduce = useReducedMotion();
  const [story, setStory] = useState<{ index: number; mine: boolean } | null>(null);
  const [filter, setFilter] = useState<'all' | 'following' | 'nearby'>('all');
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 2400);
    return () => window.clearTimeout(id);
  }, [toast]);

  return (
    <Shell path="/" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{t.home.title}</h1>}>
      <div className="flex flex-col gap-3.5">
        {/* the side rail is only drawn from 1280 up, so the way into the learning path sits here between */}
        <div className="hidden lg:block xl:hidden">
          <section className="card p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{t.side.learningTitle}</h2>
              <span className="font-en text-[calc(8.5px*var(--ui-scale,1))] font-bold uppercase tracking-[0.16em] text-gold">{t.side.learningKicker}</span>
            </div>
            <div className="mt-2">
              <LearningLine />
            </div>
          </section>
        </div>
        {s.stress ? <StressStories /> : <Stories onOpen={(index, mine) => setStory({ index, mine })} />}
        <StressStrip />
        <WordCard />
        {kids ? (
          <p className="card m-0 p-3 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">{t.kidsSafe.allowed}</p>
        ) : (
          <Composer onPublish={publish} />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-meta text-ink3">{t.home.filters.note}</span>
          <Tabs.Root value={filter} onValueChange={(v) => setFilter(v as 'all' | 'following' | 'nearby')} className="max-[400px]:w-full">
            <Tabs.List className="seg" aria-label={t.home.sortLabel}>
              <Tabs.Trigger value="all">{t.home.filters.all}</Tabs.Trigger>
              <Tabs.Trigger value="following">{t.home.filters.following}</Tabs.Trigger>
              <Tabs.Trigger value="nearby">{t.home.filters.nearby}</Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>
        </div>
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
          className="flex flex-col gap-3.5"
        >
          {isBirthdayToday(s.profile.birthDate) ? (
            <div className="card flex items-center gap-3 border-gold/45 bg-gold/[0.06] p-3.5">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-goldgrad text-goldMarkInk">
                <Icon name="flame" size={16} />
              </span>
              <div className="min-w-0">
                <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{t.birthday.feedTitle}</b>
                <span className="block text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink2">{t.birthday.feedBody}</span>
              </div>
            </div>
          ) : null}
          {s.stress ? (
            <StressFeed />
          ) : (
            <>
              {s.posts.map((p) => (
                <NewPost key={p.id} post={p} />
              ))}
              {filter === 'all' || FEED['post-1'][filter] ? <PostOne /> : null}
              {filter === 'all' || FEED['post-2'][filter] ? <PostTwo /> : null}
            </>
          )}
        </motion.div>
      </div>
      {toast ? (
        <p
          role="status"
          className="fixed inset-x-0 top-[68px] z-40 mx-auto w-fit rounded-full border border-gold/45 bg-surface2 px-4 py-2 text-sm2 font-semibold text-goldBright shadow-pop"
        >
          {toast}
        </p>
      ) : null}
      {story ? (
        <StoryViewer
          index={story.index}
          mine={story.mine}
          onClose={(note) => {
            setStory(null);
            if (note) setToast(note);
          }}
        />
      ) : null}
    </Shell>
  );
}
