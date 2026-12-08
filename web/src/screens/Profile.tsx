import { Fragment, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { ProfileHeader, ProfileTabs, type MemberView, type ProfileTab } from './profileParts';
import { useStore } from '../store';
import { ClampText } from '../ui/ClampText';
import { CommentThread, MentionField, sampleRows } from '../ui/Mention';
import { mentionedHandles, startWithMention } from '../lib/mentions';
import { VerifiedBadge } from '../ui/VerifiedBadge';
import { imgFailed } from '../ui/img';
import { useFocusTrap } from '../ui/FocusTrap';
import { ProfileAchievements } from './ProfileAchievements';
import { Points } from './Points';
import { memberByHandle } from '../content/members';
import { handleOf } from '../accountCrypto';
import { PLUS_MEMBER_NAMES } from '../admin/api';

/* 07 · 20 — الملف الشخصي. الغلاف والإحصاء والتابات والمنشورات بأرقام الموكاب المعتمد.
   موكاب 20 كان بيعرض أرقام مختلفة عن موكاب 07 (18/246/132 والمستوى A2)، فاتوحّدت على أرقام موكاب 07.
   كل زرار بيعمل حاجة: إعجاب، حفظ، مشاركة، تعليق، وقائمة «...» بتنسخ رابط الملف. */

type Post = { id: string; name: string; initials?: string; time: string; body: string; word: string; wordLabel: string; wordsChip: string; image: string | null; likes: string; comments: string; shares: string; own?: boolean };

export function Profile({ member: givenMember }: { member?: MemberView } = {}) {
  const { t, lang } = useI18n();
  const p = t.profile;
  const [params] = useSearchParams();
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };
  const tabParam = params.get('tab');
  const [tab, setTab] = useState<ProfileTab>(
    tabParam === 'stories' || tabParam === 'achievements' || tabParam === 'points' ? tabParam : 'posts',
  );
  const [commentOn, setCommentOn] = useState<string | null>(null);
  /* The comment sheet opens over the profile and holds the keyboard while it is open. */
  const trap = useFocusTrap(commentOn !== null, () => setCommentOn(null));
  const [draft, setDraft] = useState('');
  const [reply, setReply] = useState<{ id: string; name: string } | null>(null);
  const { s, toggleLike, toggleSave, addComment, pinComment } = useStore();

  /* C12 صار حالة من C9 كما في 12-SITE-IA: الملف نفسه يعرض صاحب الحساب أو عضوًا يُطلب بـ?member=،
     فلم تعد هناك صفحة ثانية للملف العام. */
  /* A member's page keeps its own address: /u/<handle> stays in the bar and survives a refresh, and the
     ?member= form still works for the links inside the app. */
  const path = useLocation().pathname;
  const fromPath = path.startsWith('/u/') ? decodeURIComponent(path.slice(3)) : '';
  const memberParam = params.get('member') ?? fromPath;
  const member = useMemo<MemberView | null | undefined>(() => {
    if (givenMember) return givenMember;
    if (!memberParam) return undefined;
    /* مقبض صاحب الحساب يفتح ملفه هو، ولو لم يكن في بيانات العرض. */
    if (s.profile.username && (memberParam === handleOf(s.profile.username) || memberParam === s.profile.username))
      return undefined;
    const m = memberByHandle(memberParam);
    const info = m ? t.members[m.key] : null;
    if (!m || !info) return null;
    const count = (t.communities.activity.items as unknown as { name?: string }[]).filter((x) => x.name === info.name).length;
    return {
      name: info.name,
      handle: m.handle,
      initials: info.initials,
      posts: count,
      plus: PLUS_MEMBER_NAMES.includes(info.name),
      bio: t.memberProfile.localNote,
    };
  }, [givenMember, memberParam, t, s.profile.username]);

  /* What the reader wrote on the home screen is on their profile too: one feed, two views. */
  const when = (iso: string) => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
  const mine: Post[] = s.posts.map((x) => ({
    id: x.id,
    own: true,
    name: s.profile.name || t.home.composer.you,
    initials: (s.profile.name || t.home.composer.you).trim().charAt(0),
    time: when(x.at),
    body: x.body,
    word: '',
    wordLabel: '',
    wordsChip: '',
    image: null,
    likes: String(x.likes),
    comments: '0',
    shares: '0',
  }));
  /* One source for the posts on this page: what the reader published. The sample rows the mockup drew under
     someone else's name are not the reader's own, so they stay off their profile. */
  /* Someone else's profile draws their sample posts in the same cards, so the page reads the same either way. */
  const theirs: Post[] = useMemo(() => {
    if (!member) return [];
    /* نفس مصدر /communities: منشور العضو اللي بيقراه في الفيد هو نفسه اللي بيظهر في ملفه، فالعدد مايتناقضش */
    const all = (t.communities.activity.items ?? []) as unknown as {
      name?: string;
      place?: string;
      time?: string;
      text?: string;
      likes?: number;
      comments?: number;
    }[];
    return all
      .filter((x) => x.name === member.name)
      .map((x, i) => ({
        id: member.handle + '-act-' + i,
        name: member.name,
        initials: member.initials,
        /* الوقت وحده: «في مجتمع القراءة · قبل ٣٥ دقيقة» كان بيكرر الوقت ويكسر الجملة */
        time: x.time ?? '',
        body: x.text ?? '',
        word: '',
        wordLabel: '',
        wordsChip: '',
        image: null,
        likes: String(x.likes ?? 0),
        comments: String(x.comments ?? 0),
        shares: '',
      }));
  }, [member, t]);
  const posts: Post[] = member ? theirs : mine;

  /* the toast reports the copy when the browser refused to open a share sheet, and says so when both fail */
  const share = (id: string) => {
    const url = window.location.origin + '/profile#' + id;
    const copy = () =>
      navigator.clipboard.writeText(url).then(() => say(p.menu.copied), () => say(t.failure.copyText));
    if (navigator.share) navigator.share({ url }).then(() => say(p.menu.shared), () => copy());
    else if (navigator.clipboard) copy();
    else say(t.failure.copyText);
  };

  if (member === null) {
    return (
      <Shell
        path="/profile"
        head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{t.memberProfile.title}</h1>}
      >
        <section className="card flex flex-col gap-1.5 p-4">
          <h1 className="m-0 text-[calc(14px*var(--ui-scale,1))] font-bold text-ink">{t.memberProfile.notFound}</h1>
          <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.9] text-ink3">{t.memberProfile.notFoundNote}</p>
        </section>
      </Shell>
    );
  }

  return (
    <Shell
      path="/profile"
      head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{member ? member.name : p.title}</h1>}
    >
      <div className="flex flex-col gap-3">

        <ProfileHeader say={say} member={member ? { ...member, posts: theirs.length } : undefined} />

        <ProfileTabs
          active={tab}
          onPick={(k) => setTab(k)}
        />

        {tab === 'posts' ? (
          /* one column of posts at the full width of the content: a post never sits beside a longer one and
             leaves a hole under itself */
          <div className="flex flex-col gap-3">
            {posts.length === 0 ? (
              <section className="card flex flex-col items-center gap-2 p-6 text-center">
                <span className="grid h-11 w-11 place-items-center rounded-full border border-gold/40 bg-surface2 text-goldBright">
                  <Icon name="comment" size={18} />
                </span>
                <b className="max-w-[38ch] text-base2 font-bold text-ink">{member ? t.memberProfile.emptyPosts : p.emptyPosts}</b>
                {member ? null : (
                  <Link
                    to="/"
                    className="mt-1 rounded-[10px] bg-goldgrad px-4 py-2 text-sm2 font-bold text-goldInk shadow-goldBtn"
                  >
                    {p.writePost}
                  </Link>
                )}
              </section>
            ) : null}
            {posts.map((post) => {
              const isLiked = s.liked[post.id] === true;
              const isSaved = s.saved[post.id] === true;
              const selfHandle = handleOf(s.profile.username);
              const list = [
                ...sampleRows(t, post.id),
                ...(s.commentLog ?? [])
                  .filter((c) => c.key === post.id)
                  .map((c) => ({
                      id: c.id,
                      name: t.home.composer.you,
                      initials: '',
                      handle: selfHandle,
                      text: c.body,
                      replyTo: c.replyTo,
                      replyToName: c.replyToName,
                    })),
              ];
              const commentCount = Number(post.comments) + (s.comments[post.id] ?? 0);
              return (
                <Fragment key={post.id}>
                <article className="card flex flex-col gap-2 p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 flex-none place-items-center rounded-full border border-gold/45 bg-surface2 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldBright">
                      {/* الحرف من اسم صاحب المنشور نفسه، مش حرف ثابت مالوش علاقة بالاسم */}
                      {post.initials || (post.name || '?').trim().charAt(0)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="flex items-center gap-1 truncate text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">
                        <span className="truncate">{post.name}</span>
                        {post.own ? <VerifiedBadge memberId="self" /> : null}
                      </b>
                      <span className="block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{post.time}</span>
                    </span>
                  </div>

                  <ClampText text={post.body} className="text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2" />

                  {post.word ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{post.wordsChip}</span>
                    <button
                      type="button"
                      onClick={() => say(post.wordLabel)}
                      className="rounded-full border border-gold/45 px-2 py-0.5 text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright"
                    >
                      {post.word} · {post.wordLabel}
                    </button>
                  </div>
                  ) : null}

                  {post.image ? <img loading="lazy" decoding="async" onError={imgFailed} src={post.image} alt="" className="h-36 w-full rounded-[9px] object-cover" /> : null}

                  <div className="flex items-center justify-between border-t border-line pt-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
                    <button
                      type="button"
                      aria-pressed={isLiked}
                      aria-label={t.home.postActions.like}
                      onClick={() => toggleLike(post.id)}
                      className={'flex items-center gap-1 ' + (isLiked ? 'text-goldBright' : '')}
                    >
                      <Icon name="heart" size={13} />
                      {Number(post.likes) + (isLiked ? 1 : 0)}
                    </button>
                    <button
                      type="button"
                      aria-label={p.commentLabel}
                      onClick={() => setCommentOn(commentOn === post.id ? null : post.id)}
                      className="flex items-center gap-1"
                    >
                      <Icon name="comment" size={13} />
                      {commentCount + list.length}
                    </button>
                    <button type="button" aria-label={p.shareLabel} onClick={() => share(post.id)} className="flex items-center gap-1">
                      <Icon name="share" size={13} />
                      {post.shares}
                    </button>
                    <button
                      type="button"
                      aria-pressed={isSaved}
                      aria-label={p.saveLabel}
                      onClick={() => {
                        toggleSave(post.id);
                        if (!isSaved) say(p.saved);
                      }}
                      className={'flex items-center gap-1 ' + (isSaved ? 'text-goldBright' : '')}
                    >
                      <Icon name="bookmark" size={13} />
                    </button>
                  </div>
                </article>
                {/* the thread opens over the page the way the feed draws it: an overlay with a header, the list
                    and the writing box, instead of stretching the post card downwards */}
                {commentOn === post.id ? (
                  <div
                    ref={trap}
                    className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-label={t.home.postActions.commentsTitle}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setCommentOn(null);
                    }}
                  >
                    <div className="flex max-h-[86vh] w-full max-w-[520px] flex-col overflow-hidden rounded-[14px] border border-line bg-surface shadow-pop">
                      <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
                        <h2 className="m-0 text-base2 font-bold text-ink">
                          {t.home.postActions.commentsTitle} · <span className="font-en text-ink3">{commentCount + list.length}</span>
                        </h2>
                        <button
                          type="button"
                          onClick={() => setCommentOn(null)}
                          aria-label={t.home.postActions.close}
                          className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
                        >
                          {t.home.postActions.close}
                        </button>
                      </div>
                      <div className="flex-1 overflow-y-auto px-3.5 py-2">
                        <CommentThread
                          rows={list}
                          selfHandle={selfHandle}
                          onReply={(handle, row) => {
                            setDraft((d) => startWithMention(d, handle));
                            setReply({ id: row.id, name: row.name });
                          }}
                          replyLabel={t.mentions.reply}
                          replyToLabel={t.mentions.replyTo}
                          showRepliesLabel={t.mentions.showReplies}
                          hideRepliesLabel={t.mentions.hideReplies}
                          pinnedId={(s.pinnedComment ?? {})[post.id] ?? ''}
                          onPin={(commentId) => pinComment(post.id, (s.pinnedComment ?? {})[post.id] === commentId ? null : commentId)}
                          pinLabel={t.pins.pin}
                          unpinLabel={t.pins.unpin}
                          pinnedLabel={t.pins.badge}
                        />
                      </div>
                      <div className="border-t border-line px-3.5 py-2.5">
                        <MentionField
                          autoFocus
                          value={draft}
                          onChange={setDraft}
                          onSubmit={() => {
                            const body = draft.trim();
                            if (!body) return;
                            addComment(post.id, body, mentionedHandles(body), reply);
                            setReply(null);
                            setDraft('');
                          }}
                          placeholder={p.commentPh}
                          fieldClassName="h-10 w-full rounded-md border border-line bg-surface3 px-3 text-sm2 text-ink placeholder:text-ink3"
                        />
                      </div>
                    </div>
                  </div>
                ) : null}
                </Fragment>
              );
            })}
          </div>
        ) : null}

        {member && tab === 'achievements' ? (
          <section className="card flex flex-col items-center gap-1 p-6 text-center">
            <h2 className="m-0 text-sm2 font-bold text-ink">{p.tabs.achievements}</h2>
            <p className="m-0 text-meta text-ink3">{t.memberProfile.localNote}</p>
          </section>
        ) : null}

        {tab === 'achievements' && !member ? <ProfileAchievements embedded /> : null}

        {tab === 'points' && !member ? <Points embedded /> : null}

        {tab === 'stories' ? (
          <section className="card flex flex-col items-center gap-1 p-6">
            <h2 className="m-0 text-sm2 font-bold text-ink">{p.stories.title}</h2>
            <p className="m-0 text-meta text-ink3">{p.stories.empty}</p>
          </section>
        ) : null}
      </div>
      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
