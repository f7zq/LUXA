import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { Shell } from '../ui/Shell';
import { memberByHandle } from '../content/members';
import { NextSteps } from '../ui/ScreenLinks';

/* The page a mention opens. The member list in this build is the sample content the app already shows, so the
   page says plainly what it can and cannot know, and shows that member's sample posts when there are any. */
export function MemberProfile() {
  const { handle = '' } = useParams();
  const nav = useNavigate();
  const { t } = useI18n();
  const p = t.memberProfile;
  const member = memberByHandle(handle);
  const info = member ? t.members[member.key] : null;

  const posts = useMemo(() => {
    if (!member) return [];
    const all = t.home.posts as unknown as { handle?: string; body?: string; meta?: string }[];
    return all.filter((post) => post.handle === member.handle);
  }, [member, t]);

  return (
    <Shell path="/profile">
      <div className="flex flex-col gap-3 pt-2">
        <button
          type="button"
          onClick={() => nav(-1)}
          className="flex items-center gap-1.5 self-start text-[11px] font-semibold text-ink2"
        >
          <span aria-hidden="true">→</span>
          {p.back}
        </button>

        {member && info ? (
          <>
            <section className="card flex flex-col items-center gap-2 p-4 text-center">
              <span className="grid h-16 w-16 place-items-center rounded-full bg-goldgrad text-[20px] font-bold text-goldInk">
                {info.initials}
              </span>
              <h1 className="m-0 text-[16px] font-bold text-ink">{info.name}</h1>
              <bdi
                dir="ltr"
                className="rounded-full border border-gold/45 bg-gold/10 px-2.5 py-0.5 font-en text-[11px] font-semibold text-goldBright"
              >
                {member.handle}
              </bdi>
              <p className="m-0 text-[10.5px] leading-[1.9] text-ink3">{p.localNote}</p>
            </section>

            <section className="card flex flex-col gap-2 p-3.5">
              <h2 className="m-0 text-[12px] font-bold text-ink">{p.postsTitle}</h2>
              {posts.length > 0 ? (
                posts.map((post, i) => (
                  <article key={i} className="rounded-[10px] border border-line bg-surface2 p-2.5">
                    <span className="block text-[9.5px] text-ink3">{post.meta}</span>
                    <p className="m-0 mt-1 text-[11.5px] leading-[1.9] text-ink" dir="auto">
                      {post.body}
                    </p>
                  </article>
                ))
              ) : (
                <span className="text-[10.5px] text-ink3">{p.emptyPosts}</span>
              )}
            </section>

            <p className="m-0 px-1 text-[10px] leading-[1.9] text-ink3">{p.mentionHint}</p>
          </>
        ) : (
          <section className="card flex flex-col gap-1.5 p-4">
            <h1 className="m-0 text-[14px] font-bold text-ink">{p.notFound}</h1>
            <p className="m-0 text-[10.5px] leading-[1.9] text-ink3">{p.notFoundNote}</p>
          </section>
        )}
      </div>
      <NextSteps
        rows={[
            { to: '/communities', icon: 'users', label: t.communities.title },
            { to: '/messages', icon: 'message', label: t.messages.title },
            { to: '/profile', icon: 'user', label: t.profile.title },
        ]}
      />
    </Shell>
  );
}
