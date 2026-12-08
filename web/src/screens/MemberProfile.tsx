import { useParams } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { memberByHandle } from '../content/members';
import { bareHandle, handleOf } from '../accountCrypto';
import { useStore } from '../store';
import { PLUS_MEMBER_NAMES } from '../admin/api';
import { Profile } from './Profile';

/* The page a mention opens. It is the reader's own profile with the personal controls taken out: the same cover,
   header block, counts, tabs and post cards, so a visitor reads one page shape whoever they are looking at. The
   member list in this build is the sample content the app already shows, so the counts are that member's own
   sample posts and nothing is claimed beyond them. */
export function MemberProfile() {
  const { handle = '' } = useParams();
  const { t } = useI18n();
  const { s } = useStore();
  const p = t.memberProfile;
  /* The handle is one value with one prefix. A link may arrive with «UR_» or without it, so both forms are
     read here, and the reader's own handle opens their own profile instead of «no member by this name». */
  const bare = bareHandle(handle.trim());
  const isSelf = !!s.profile.username && bare.toLowerCase() === s.profile.username.toLowerCase();
  const member = memberByHandle(handle) ?? memberByHandle(handleOf(bare));
  const info = member ? t.members[member.key] : null;

  if (isSelf) return <Profile />;

  if (!member || !info) {
    return (
      <Shell path="/profile" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{p.title}</h1>}>
        <section className="card flex flex-col gap-1.5 p-4">
          <h1 className="m-0 text-[calc(14px*var(--ui-scale,1))] font-bold text-ink">{p.notFound}</h1>
          <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.9] text-ink3">{p.notFoundNote}</p>
        </section>
      </Shell>
    );
  }

  const posts = (t.communities.activity.items as unknown as { name?: string }[]).filter((x) => x.name === info.name).length;

  return (
    <Profile
      member={{
        name: info.name,
        handle: member.handle,
        initials: info.initials,
        posts,
        plus: PLUS_MEMBER_NAMES.includes(info.name),
        bio: p.localNote,
      }}
    />
  );
}
