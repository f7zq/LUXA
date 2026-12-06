import { Link } from 'react-router-dom';
import * as Tabs from '@radix-ui/react-tabs';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { motion, useReducedMotion } from 'framer-motion';
import { PageHead, Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { UserAvatar } from '../ui/UserAvatar';

/* 01 · الرئيسية (390) and 14 · الرئيسية (1440).
   Fixes applied against the approved set: the empty gradient "من مكتبة LUXA" block is gone (defect 1), the three
   composer tools are visibly disabled until upload exists (defect 2), story labels are short enough to read whole
   (defect 33), and the copy is Modern Standard Arabic. */

const STORY_IMAGES = ['/images/story-1.jpg', '/images/story-2.jpg', '/images/story-3.jpg', '/images/story-4.jpg', '/images/story-5.jpg'];

function Stories() {
  const { t } = useI18n();
  return (
    <div className="flex gap-2.5 overflow-hidden pb-0.5 lg:gap-3">
      {t.home.stories.map((s, i) => (
        <button
          key={s.label}
          type="button"
          className="relative flex h-[118px] w-[78px] flex-none items-end justify-center overflow-hidden rounded-md border border-lineWarm bg-story p-2 lg:h-[138px] lg:w-[92px]"
        >
          <img src={STORY_IMAGES[i % STORY_IMAGES.length]} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-0 bg-storyFoot" />
          {s.flag ? <span className="absolute start-2 top-2 rounded-full bg-bg/60 px-1.5 py-px text-[8.5px] text-ink2">{s.flag}</span> : null}
          <span className="relative text-center text-[10.5px] leading-[1.35] text-ink">{s.label}</span>
        </button>
      ))}
      <button
        type="button"
        className="flex h-[118px] w-[78px] flex-none flex-col items-center justify-center gap-2 rounded-md border border-dashed border-gold/40 bg-surface lg:h-[138px] lg:w-[92px]"
      >
        <span className="grid h-[34px] w-[34px] place-items-center rounded-full border border-gold/40 text-gold [&_svg]:h-4 [&_svg]:w-4">
          <Icon name="plus" />
        </span>
        <span className="text-[10.5px] text-ink2">{t.home.storyMine}</span>
      </button>
    </div>
  );
}

function WordCard() {
  const { t } = useI18n();
  return (
    <section className="overflow-hidden rounded-lg border border-gold/40 bg-surface">
      <div className="relative flex min-h-[172px] flex-col items-center justify-center gap-2.5 bg-wordart px-4 pb-[18px] pt-3.5">
        <span className="word-media absolute inset-0">
          <img src="/images/word.jpg" alt="" className="h-full w-full object-cover" />
          <span className="absolute inset-0 bg-storyTop" />
        </span>
        <span className="absolute start-3.5 top-3 z-[2] text-[11px] text-goldBright">{t.home.word.kicker}</span>
        <button
          type="button"
          aria-label={t.home.word.play}
          className="absolute end-3.5 top-3 z-[2] grid h-9 w-9 place-items-center rounded-full border border-gold/40 bg-bg/35 text-goldBright [&_svg]:ms-0.5 [&_svg]:h-[13px] [&_svg]:w-[13px]"
        >
          <Icon name="play" />
        </button>
        <div className="relative z-[2] flex items-baseline gap-2.5">
          <b className="relative z-[2] font-en text-[36px] font-bold leading-[1.1] text-ink">{t.home.word.term}</b>
          <i dir="ltr" className="font-en text-[15px] not-italic text-ink2">{t.home.word.ipa}</i>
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

function Composer() {
  const { t } = useI18n();
  return (
    <section className="rounded-lg border border-lineWarm bg-surface p-3">
      <div className="flex items-center gap-2.5">
        <input
          aria-label={t.home.composer.placeholder}
          placeholder={t.home.composer.placeholder}
          className="h-11 flex-1 rounded-md border border-line bg-surface3 px-3.5 text-sm2 text-ink placeholder:text-ink3"
        />
        <UserAvatar className="h-11 w-11 rounded-[13px]" />
      </div>
      <div className="my-3 h-px bg-line" />
      <div className="flex items-center justify-between gap-2.5">
        <button type="button" className="min-h-[34px] rounded-[10px] bg-goldgrad px-[22px] text-sm2 font-bold text-goldInk">
          {t.home.composer.publish}
        </button>
        <div className="flex items-center gap-3.5">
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
              className="inline-flex cursor-not-allowed items-center gap-1.5 text-meta text-ink3/60 [&_svg]:h-[17px] [&_svg]:w-[17px] [&_svg]:stroke-ink3/60"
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

function PostMenu({ label }: { label: string }) {
  const { t } = useI18n();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" aria-label={label} className="p-1 text-base leading-none tracking-[0.1em] text-ink3">
          ···
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="min-w-[180px] rounded-md border border-line bg-surface2 p-1 shadow-pop"
        >
          <DropdownMenu.Item
            className="cursor-pointer rounded-[8px] px-3 py-2 text-sm2 text-ink2 outline-none data-[highlighted]:bg-surface3"
            onSelect={() => void navigator.clipboard?.writeText(location.href)}
          >
            {t.home.copyLink}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function PostOne() {
  const { t } = useI18n();
  const p = t.home.posts[0];
  return (
    <article className="card flex flex-col gap-3 p-4">
      <div className="flex items-center gap-2.5">
        <span className="avatar">{p.initials}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="text-base2 font-bold">{p.name}</b>
          <span className="text-meta text-ink3">
            <span dir="ltr">{p.handle}</span> · {p.meta}
          </span>
        </div>
        <PostMenu label={p.menu} />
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
      <div className="flex items-center justify-between gap-2.5 pt-0.5">
        <div className="flex items-center gap-[18px]">
          <button type="button" aria-label={`${p.like} ${t.home.postActions.like}`} className="inline-flex items-center gap-1.5 text-sm2 text-goldBright [&_svg]:h-[18px] [&_svg]:w-[18px]">
            <span className="font-en text-sm2">{p.like}</span>
            <Icon name="heart" />
          </button>
          <button type="button" aria-label={`${p.comments} ${t.home.postActions.comment}`} className="inline-flex items-center gap-1.5 text-sm2 text-ink2 [&_svg]:h-[18px] [&_svg]:w-[18px]">
            <span className="font-en text-sm2">{p.comments}</span>
            <Icon name="comment" />
          </button>
          <button type="button" className="inline-flex items-center gap-1.5 text-sm2 text-ink2 [&_svg]:h-[18px] [&_svg]:w-[18px]">
            <span>{p.share}</span>
            <Icon name="share" />
          </button>
        </div>
        <button type="button" aria-label={p.save} className="text-ink2 [&_svg]:h-[18px] [&_svg]:w-[18px]">
          <Icon name="bookmark" />
        </button>
      </div>
    </article>
  );
}

function PostTwo() {
  const { t } = useI18n();
  const p = t.home.posts[1];
  return (
    <article className="card flex flex-col gap-3 p-4">
      <div className="flex items-center gap-2.5">
        <span className="avatar">{p.initials}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="text-base2 font-bold">{p.name}</b>
          <span className="text-meta text-ink3">
            <span dir="ltr">{p.handle}</span> · {p.meta}
          </span>
        </div>
        <PostMenu label={p.menu} />
      </div>
      <p className="m-0 text-body2 text-inkStrong">{p.body}</p>
      <div className="flex flex-col gap-2">
        {p.poll.map((o) => (
          <div key={o.label} className="relative flex h-10 items-center justify-between overflow-hidden rounded-[10px] border border-line bg-surface2 px-3.5 text-sm2">
            <span className="absolute inset-y-0 start-0 border-e border-gold/40 bg-gold/[0.16]" style={{ width: o.pct + '%' }} />
            <span className="relative font-en font-semibold">{o.label}</span>
            <span className="relative font-en text-ink2">{o.pct}%</span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2.5">
        <span className="text-meta text-ink3">{p.votes}</span>
        <div className="flex items-center gap-[18px]">
          <button type="button" aria-label={`${p.like} ${t.home.postActions.like}`} className="inline-flex items-center gap-1.5 text-sm2 text-ink2 [&_svg]:h-[18px] [&_svg]:w-[18px]">
            <span className="font-en text-sm2">{p.like}</span>
            <Icon name="heart" />
          </button>
          <button type="button" aria-label={`${p.comments} ${t.home.postActions.comment}`} className="inline-flex items-center gap-1.5 text-sm2 text-ink2 [&_svg]:h-[18px] [&_svg]:w-[18px]">
            <span className="font-en text-sm2">{p.comments}</span>
            <Icon name="comment" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function Home() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  return (
    <Shell path="/">
      <PageHead title={t.home.title} eyebrow={t.home.eyebrow} />
      <div className="flex flex-col gap-3.5">
        <Stories />
        <WordCard />
        <Composer />
        <div className="flex items-center justify-between gap-2.5">
          <span className="text-meta text-ink3">{t.home.filters.note}</span>
          <Tabs.Root defaultValue="all">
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
          <PostOne />
          <PostTwo />
        </motion.div>
      </div>
    </Shell>
  );
}
