import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CommunityHub } from './CommunityHub';
import { Link } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { countRow } from '../lib/numbers';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { handleOf, members, type MemberKey } from '../content/members';

/* The faces on the featured community are four of the members the app already shows, so each one opens that
   member's page instead of being a decoration. */
const FEATURED_MEMBERS: MemberKey[] = ['mariam', 'karim', 'nourhan', 'salma'];
import { useI18n } from '../i18n';
import { CommentThread, MentionField, sampleRows } from '../ui/Mention';
import { mentionedHandles, startWithMention } from '../lib/mentions';
import { kidsMode } from '../lib/kidsPlan';
import { handleOf as accountHandle } from '../accountCrypto';
import { useStore } from '../store';
import { useStored } from '../lib/useStored';
import { ClampText } from '../ui/ClampText';
import { StressFeed, StressStrip } from './stressParts';
import { imgFailed } from '../ui/img';
import { useFocusTrap } from '../ui/FocusTrap';
import { zero } from '../lib/zero';
import { copyText } from '../lib/copy';

/* 04 · المجتمعات (390) and 17 · المجتمعات (1440).
   Every control answers: the three cards and "افتح المجتمع" lead to the community page, "انضم" keeps its own state,
   the filter really filters the activity list, like, comment and share keep their own state, "استكشف كل المجتمعات"
   opens the rest of the list, and "أنشئ مجتمعًا" adds the community you name. No server and no real people. */

const IMAGES = ['/images/story-1.jpg', '/images/story-2.jpg', '/images/story-3.jpg', '/images/story-4.jpg', '/images/story-5.jpg'];

export function Communities() {
  const { t, lang } = useI18n();
  const c = t.communities;
  const { s, toggleJoin, addComment } = useStore();
  /* the kids plan keeps communities open for reading: no new community, no join, no like, no comment */
  const kids = kidsMode(s);
  const selfHandle = accountHandle(s.profile.username);
  const joined = s.joined.includes('featured');
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'list' | 'hub'>(params.get('tab') === 'hub' ? 'hub' : 'list');
  const [filter, setFilter] = useState<'all' | 'posts' | 'comments'>('all');
  const [liked, setLiked] = useState(false);
  const [commenting, setCommenting] = useState(false);
  const [comment, setComment] = useState('');
  const [reply, setReply] = useState<{ id: string; name: string } | null>(null);
  const [explore, setExplore] = useState(false);
  const [sheet, setSheet] = useState(false);
  /* joining runs through three declared steps, so nobody is inside before knowing the rules, their role and what
     they came for */
  const [joining, setJoining] = useState(false);
  const [step, setStep] = useState(0);
  const [role, setRole] = useState<string | null>(null);
  const [interests, setInterests] = useState<string[]>([]);
  const j = t.joinSteps;
  const joinTrap = useFocusTrap(joining, () => setJoining(false));
  /* The new-community sheet holds the keyboard while it is open. */
  const trap = useFocusTrap(sheet, () => setSheet(false));
  const [name, setName] = useState('');
  /* المجتمع الجديد محفوظ بمفتاحه على الجهاز، فبيفضل بعد الريفريش بدل ما يختفي */
  const [made, setMade] = useStored<string[]>('luxa-made-communities', []);
  const [toast, setToast] = useState('');

  /* an activity row names a person the member directory already knows, so the row can open that person's page
     without the copy file carrying a second list */
  const handleByName = Object.fromEntries(members.map((m) => [t.members[m.key].name, m.handle]));

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };

  const cards = [...c.cards.map((card, i) => ({ ...card, image: IMAGES[i % IMAGES.length] })), ...made.map((n, i) => ({ name: n, sub: c.sheet.title, pinned: false, image: IMAGES[(i + 3) % IMAGES.length] }))];
  /* المجتمع اللي أنشأه القارئ بيتعرض دايمًا، مش مستخبي ورا «استكشف»: أول تلاتة وبعده مجتمعاته */
  const shown = cards.slice(0, explore || made.length > 0 ? cards.length : 3);
  const posts = s.stress ? [] : c.activity.items.filter((it) => filter === 'all' || it.kind === (filter === 'posts' ? 'post' : 'comment'));

  return (
    <Shell path="/communities" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{c.title}</h1>}>
      {/* C2 صار تبويبًا داخل C1 كما في 12-SITE-IA: نفس السطح، وصف الأقراص هو الموجود أصلًا. */}
      <ul className="mt-3 grid list-none grid-cols-2 gap-2 p-0">
        {[
          { key: 'list' as const, label: c.yourTitle },
          { key: 'hub' as const, label: t.communityHub.title },
        ].map((m) => (
          <li key={m.key}>
            <button
              type="button"
              aria-pressed={mode === m.key}
              onClick={() => setMode(m.key)}
              className={
                'h-10 w-full rounded-[10px] px-2 text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
                (mode === m.key ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface text-ink2')
              }
            >
              {m.label}
            </button>
          </li>
        ))}
      </ul>

      {mode === 'hub' ? <CommunityHub embedded /> : (
      <>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-[calc(11px*var(--ui-scale,1))] text-ink3">
          {cards.length === 0 ? zero(lang).none : countRow(cards.length, lang, c.countForms)}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2">
        {shown.map((card, i) => (
          <Link
            key={card.name}
            to="/community/hub"
            className="relative flex h-[86px] items-end overflow-hidden rounded-[10px] border border-lineWarm bg-surface p-2"
          >
            <img loading="lazy" decoding="async" onError={imgFailed} src={card.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
            <span className="absolute inset-0 bg-storyFoot" />
            {card.pinned ? (
              <span className="absolute start-1.5 top-1.5 rounded-full bg-bg/70 px-1.5 py-px text-[calc(8.5px*var(--ui-scale,1))] text-goldBright">{t.home.stories[3].flag}</span>
            ) : null}
            <span className="relative flex flex-col">
              <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{card.name}</b>
              <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink2">{card.sub}</span>
            </span>
            <span className="sr-only">{i + 1}</span>
          </Link>
        ))}
      </div>

      <div className={'mt-2.5 flex justify-start' + (kids ? ' hidden' : '')}>
        <button
          type="button"
          onClick={() => setSheet(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gold/45 bg-surface2 px-3.5 text-meta font-semibold text-goldBright"
        >
          <Icon name="plus" size={13} />
          {c.create}
        </button>
      </div>

      <section className="card mt-3 flex flex-col p-0" data-spaces="1">
        <div className="px-3.5 pb-1 pt-3">
          <h2 className="m-0 text-base2 font-bold text-ink">{t.spaces.title}</h2>
          <p className="mb-0 mt-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">{t.spaces.note}</p>
        </div>
        {t.spaces.items.map((sp, i) => (
          <div key={sp.name} className={'px-3.5 py-2.5' + (i ? ' border-t border-line' : '')} data-space={sp.name}>
            <div className="flex items-center justify-end gap-2">
              <b className="min-w-0 flex-1 text-end text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{sp.name}</b>
              <span className="flex-none rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink3">
                {sp.open ? t.spaces.visibilityPublic : t.spaces.visibilityMembers}
              </span>
            </div>
            <p className="mb-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.7] text-ink2">{sp.desc}</p>
            <p className="mb-0 mt-1 text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">
              {t.spaces.rulesLabel} {sp.rules}
            </p>
          </div>
        ))}
      </section>

      {c.featured.title ? (
      <section className="card mt-3 overflow-hidden">
        <div className="relative h-[132px]">
          <img loading="lazy" decoding="async" onError={imgFailed} src={IMAGES[0]} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-0 bg-storyFoot" />
          <span className="absolute end-2.5 top-2.5 rounded-full border border-gold/50 bg-bg/70 px-2 py-0.5 text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright">
            {c.featured.badge}
          </span>
        </div>
        <div className="flex flex-col gap-2 p-3.5">
          <h3 className="m-0 text-base2 font-bold text-ink">{c.featured.title}</h3>
          <div className="flex items-center gap-3 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
            {c.featured.stats.map((s) => (
              <span key={s.label} className="flex items-baseline gap-1">
                <b className="text-sm2 font-bold text-ink2">{s.value && s.value !== '0' && s.value !== '٠' ? s.value : '—'}</b>
                {s.label}
              </span>
            ))}
          </div>
          <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3" data-moderation="1">
            <span className="me-1 inline-block align-[-2px] text-goldBright">
              <Icon name="shield" size={11} />
            </span>
            <b className="font-semibold text-ink2">{t.moderationNote.label}</b> {t.moderationNote.text}
          </p>
          <ClampText text={c.featured.body} className="text-sm2 leading-[1.8] text-ink2" />
          <div className="flex items-center gap-2">
            <span className="flex -space-x-1.5 rtl:space-x-reverse">
              {FEATURED_MEMBERS.map((key) => (
                <Link
                  key={key}
                  to={'/u/' + handleOf(key)}
                  aria-label={t.members[key].name}
                  className="grid h-7 w-7 place-items-center rounded-full border border-line bg-surface3 text-[calc(10px*var(--ui-scale,1))] font-bold text-ink2"
                >
                  {/* حرف واحد في دايرة أوسع: حرفين مضغوطين في ٢٤ بكسل مش مقروءين */}
                  {t.members[key].name.trim().charAt(0)}
                </Link>
              ))}
            </span>
            <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{c.featured.moreMembers}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            {/* a member sees the way in; someone who is not a member sees the way to join, and never both */}
            {joined ? (
              <Link
                to="/community/hub"
                data-open-community="1"
                className="grid h-10 flex-1 place-items-center rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
              >
                {c.featured.open}
              </Link>
            ) : (
              <button
                type="button"
                disabled={kids}
                onClick={() => {
                  setStep(0);
                  setRole(null);
                  setInterests([]);
                  setJoining(true);
                }}
                className="h-10 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:opacity-55"
              >
                {c.featured.join}
              </button>
            )}
          </div>
        </div>
      </section>
      ) : null}

      <div className="mt-4 flex items-center justify-between gap-2">
        <h2 className="m-0 text-base2 font-bold text-ink">{c.activity.title}</h2>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger className="flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-line bg-surface2 px-3 text-[calc(11px*var(--ui-scale,1))] text-ink2">
            {c.activity.filters[filter]}
            <Icon name="chevron" size={12} />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" className="z-50 min-w-[140px] rounded-[10px] border border-line bg-surface2 p-1 shadow-pop">
              {(['all', 'posts', 'comments'] as const).map((k) => (
                <DropdownMenu.Item
                  key={k}
                  onSelect={() => setFilter(k)}
                  className="cursor-pointer rounded-[8px] px-3 py-2 text-[calc(12px*var(--ui-scale,1))] text-ink outline-none data-[highlighted]:bg-surface3"
                >
                  {c.activity.filters[k]}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      <div className="mt-2 flex flex-col gap-2">
        <StressStrip />
        {s.stress ? <StressFeed /> : null}
        {posts.length === 0 && !s.stress ? <p className="m-0 py-6 text-center text-meta text-ink3">{c.activity.empty}</p> : null}
        {posts.map((it, idx) => (
          <article key={it.name} className="card p-3.5">
            <header className="flex items-start gap-2.5">
              {handleByName[it.name] ? (
                <Link
                  to={'/u/' + handleByName[it.name]}
                  aria-label={it.name}
                  className="grid h-9 w-9 flex-none place-items-center rounded-full border border-gold/45 bg-surface3 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldBright"
                >
                  {it.name.slice(0, 1)}
                </Link>
              ) : (
                <span className="grid h-9 w-9 flex-none place-items-center rounded-full border border-gold/45 bg-surface3 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldBright">
                  {it.name.slice(0, 1)}
                </span>
              )}
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate text-sm2 font-bold text-ink">
                  {handleByName[it.name] ? (
                    <Link to={'/u/' + handleByName[it.name]} className="hover:underline">
                      {it.name}
                    </Link>
                  ) : (
                    it.name
                  )}{' '}
                  <span className="font-normal text-ink3">{it.place}</span>
                </b>
                <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{it.time}</span>
              </span>
              <button type="button" aria-label={c.activity.share} className="grid h-7 w-7 place-items-center rounded-full border border-line bg-surface2 text-ink3">
                <Icon name="dots" size={14} />
              </button>
            </header>
            <p className="m-0 mt-2 text-sm2 leading-[1.9] text-ink2">
              {it.text} <b className="text-goldBright">{it.term}</b>
            </p>
            <div className="mt-2.5 flex items-center gap-4 border-t border-line pt-2.5 text-[calc(11px*var(--ui-scale,1))] text-ink3">
              <button
                type="button"
                aria-pressed={liked}
                disabled={kids}
                onClick={kids ? undefined : () => setLiked((v) => !v)}
                className={'flex items-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-55 ' + (liked ? 'text-goldBright' : '')}
              >
                <Icon name="heart" size={14} /> {it.likes + (liked ? 1 : 0)}
              </button>
              <button
                type="button"
                aria-expanded={commenting}
                disabled={kids}
                onClick={kids ? undefined : () => setCommenting((v) => !v)}
                className="flex items-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Icon name="comment" size={14} /> {it.comments}
              </button>
              <button
                type="button"
                onClick={() => {
                  void copyText(window.location.href).then((ok) => say(ok ? c.activity.copied : t.failure.copyText));
                }}
                aria-label={c.activity.share + ': ' + it.name + ' · ' + it.term}
                className="flex items-center gap-1.5"
              >
                <Icon name="share" size={14} /> {c.activity.share}
              </button>
            </div>
            {commenting && !kids ? (
              <MentionField
                autoFocus
                value={comment}
                onChange={setComment}
                onSubmit={() => {
                  const body = comment.trim();
                  if (body) addComment(it.name, body, mentionedHandles(body), reply);
                  setReply(null);
                  setComment('');
                  setCommenting(false);
                }}
                ariaLabel={c.activity.comment}
                placeholder={t.home.postActions.writeComment}
                className="mt-2"
                fieldClassName="h-10 w-full rounded-full border border-line bg-surface3 px-4 text-sm2 text-ink placeholder:text-ink3"
              />
            ) : null}
            <CommentThread
              className="mt-2"
              rows={[
                ...sampleRows(t, 'c' + idx),
                ...(s.commentLog ?? [])
                  .filter((x) => x.key === it.name)
                  .map((x) => ({
                    id: x.id,
                    name: t.home.composer.you,
                    initials: '',
                    handle: selfHandle,
                    text: x.body,
                    replyTo: x.replyTo,
                    replyToName: x.replyToName,
                  })),
              ]}
              selfHandle={selfHandle}
              onReply={
                kids
                  ? undefined
                  : (handle, row) => {
                      setComment((d) => startWithMention(d, handle));
                      setReply({ id: row.id, name: row.name });
                      setCommenting(true);
                    }
              }
              replyLabel={t.mentions.reply}
              replyToLabel={t.mentions.replyTo}
              showRepliesLabel={t.mentions.showReplies}
              hideRepliesLabel={t.mentions.hideReplies}
            />
          </article>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setExplore((v) => !v)}
        className="mx-auto mt-3 flex min-h-6 items-center gap-1.5 text-meta font-semibold text-goldBright"
      >
        {explore ? c.exploreMore : c.explore}
        <span className={explore ? 'rotate-[-90deg]' : 'rotate-90'}>
          <Icon name="chevron" size={13} />
        </span>
      </button>

      {toast ? (
        <p role="status" className="fixed inset-x-0 top-[68px] z-40 mx-auto w-fit rounded-full border border-gold/45 bg-surface2 px-4 py-2 text-sm2 font-semibold text-goldBright shadow-pop">
          {toast}
        </p>
      ) : null}

      {joining ? (
        <div
          ref={joinTrap}
          className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-5"
          role="dialog"
          aria-modal="true"
          aria-label={j.title}
        >
          <div className="w-full max-w-[360px] rounded-[14px] border border-line bg-surface p-4 shadow-pop" data-join-dialog="1">
            <h2 className="m-0 text-base2 font-bold text-ink">{j.title}</h2>
            <div className="mt-2 flex items-center gap-1.5" data-join-dots="1">
              {[j.stepRules, j.stepRole, j.stepInterests].map((name, i) => (
                <span
                  key={name}
                  data-join-step={i}
                  className={
                    'flex items-center gap-1 rounded-full border px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
                    (i === step ? 'border-gold/50 bg-gold/10 text-goldBright' : i < step ? 'border-line text-ink2' : 'border-line text-ink3')
                  }
                >
                  {name}
                </span>
              ))}
            </div>

            {step === 0 ? (
              <div className="mt-3" data-join-panel="rules">
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {j.rules.map((r) => (
                    <li key={r} className="flex items-start gap-2 rounded-[10px] border border-line bg-surface2 px-3 py-2 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink2">
                      <span className="mt-1 flex-none text-goldBright">
                        <Icon name="check" size={11} />
                      </span>
                      <span className="min-w-0 flex-1">{r}</span>
                    </li>
                  ))}
                </ul>
                <p className="mb-0 mt-2 text-[calc(10px*var(--ui-scale,1))] text-ink3">{j.rulesNote}</p>
              </div>
            ) : null}

            {step === 1 ? (
              <div className="mt-3" data-join-panel="role">
                <p className="m-0 text-[calc(11px*var(--ui-scale,1))] text-ink2">{j.roleNote}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {j.roles.map((r) => (
                    <button
                      key={r}
                      type="button"
                      data-join-role={r}
                      onClick={() => setRole(r)}
                      className={
                        'min-h-8 rounded-full border px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                        (role === r ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line text-ink3')
                      }
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="mt-3" data-join-panel="interests">
                <p className="m-0 text-[calc(11px*var(--ui-scale,1))] text-ink2">{j.interestsNote}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {j.interests.map((it) => (
                    <button
                      key={it}
                      type="button"
                      data-join-interest={it}
                      onClick={() =>
                        setInterests((list) => (list.includes(it) ? list.filter((x) => x !== it) : [...list, it]))
                      }
                      className={
                        'min-h-8 rounded-full border px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                        (interests.includes(it) ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line text-ink3')
                      }
                    >
                      {it}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setJoining(false)}
                className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink"
              >
                {j.cancel}
              </button>
              {step > 0 ? (
                <button
                  type="button"
                  data-join-back="1"
                  onClick={() => setStep((n) => n - 1)}
                  className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink"
                >
                  {j.back}
                </button>
              ) : null}
              {step < 2 ? (
                <button
                  type="button"
                  data-join-next="1"
                  disabled={step === 1 && !role}
                  onClick={() => setStep((n) => n + 1)}
                  className="h-10 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3 disabled:shadow-none"
                >
                  {j.next}
                </button>
              ) : (
                <button
                  type="button"
                  data-join-enter="1"
                  disabled={interests.length === 0}
                  onClick={() => {
                    toggleJoin('featured');
                    setJoining(false);
                    say(j.done);
                  }}
                  className="h-10 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3 disabled:shadow-none"
                >
                  {j.enter}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {sheet ? (
        <div ref={trap} className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-5" role="dialog" aria-modal="true" aria-label={c.sheet.title}>
          <div className="w-full max-w-[360px] rounded-[14px] border border-line bg-surface p-4 shadow-pop">
            <h2 className="m-0 text-base2 font-bold text-ink">{c.sheet.title}</h2>
            <label className="mt-3 block text-[calc(11px*var(--ui-scale,1))] text-ink3" htmlFor="community-name">
              {c.sheet.name}
            </label>
            <input
              id="community-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={c.sheet.placeholder}
              className="mt-1 h-11 w-full rounded-[10px] border border-line bg-surface3 px-3 text-sm2 text-ink placeholder:text-ink3"
            />
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSheet(false);
                  setName('');
                }}
                className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink"
              >
                {c.sheet.cancel}
              </button>
              <button
                type="button"
                disabled={name.trim().length === 0}
                onClick={() => {
                  setMade((list) => [name.trim(), ...list]);
                  setSheet(false);
                  setName('');
                  setExplore(true);
                  say(c.sheet.created);
                }}
                className="h-10 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3 disabled:shadow-none"
              >
                {c.sheet.submit}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      </>
      )}
    </Shell>
  );
}
