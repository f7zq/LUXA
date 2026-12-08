import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { isBirthdayToday } from '../lib/birthday';
import { useStore } from '../store';
import { initialsOf } from '../lib/initials';
import { useStored } from '../lib/useStored';
import { VerifiedBadge } from '../ui/VerifiedBadge';
import { HANDLE_PREFIX } from '../accountCrypto';
import { imgFailed } from '../ui/img';
import { zero } from '../lib/zero';
import { stripHandle } from '../lib/mentions';

/* الرأس المشترك لصفحات الملف الشخصي (07 · 08 · 09 / 20 · 21 · 22): الغلاف والأفاتار والاسم
   والإحصاء والتابات، عشان التلات تابات يبقى لهم نفس الهيدر بالظبط. */

export type ProfileTab = 'posts' | 'achievements' | 'points' | 'stories';

/* Someone else's profile is the reader's own profile with the personal controls taken out: the same cover, the
   same header block, the same counts, so a visitor reads one page shape either way. */
export type MemberView = { name: string; handle: string; initials: string; posts: number; plus: boolean; bio: string };

export function ProfileHeader({ say, member }: { say: (text: string) => void; member?: MemberView }) {
  const { t, lang } = useI18n();
  const p = t.profile;
  const nav = useNavigate();
  const [menu, setMenu] = useState(false);
  /* The name, the line under it and the two counts that can be known without a server come from the store, so a
     profile edited anywhere shows the same here. Everything a server owns keeps the approved sample value. */
  const { s } = useStore();
  /* المتابعة محفوظة على الجهاز بمفتاحها الخاص، فزر «متابعة» بيفضل متابَع بعد الريفريش، والعدّاد بيقرأ منها */
  const [follows, setFollows] = useStored<string[]>('luxa-follows', []);
  const isFollowing = member ? follows.includes(member.handle) : false;
  const name = member ? member.name : s.profile.name || p.name;
  /* a new account has no bio, and the screen says nothing instead of borrowing the sample one */
  const bio = member ? member.bio : s.profile.bio;
  const initial = member ? member.initials : initialsOf(name);
  const handle = member ? member.handle : s.profile.username ? HANDLE_PREFIX + s.profile.username : '';
  /* the reader's own numbers are counted from what this device holds: posts written, points earned, and a
     follower graph this build does not have, so those two read zero rather than a sample figure */
  /* A count that is really zero is written as zero; the dash is kept only for a value this build does not know. */
  /* Latin digits in this row: the Arabic-Indic zero and one are a dot and a hairline in this font, and the row
     read as bullets between empty cells. A count the reader can see beats a convention the font cannot draw. */
  const showStat = (v: string) => (v === '' || v == null || Number.isNaN(Number(v)) ? zero(lang).dash : String(Number(v)));
  /* A count carries the word that fits it, so a zero reads «٠ منشور» and three read «٣ منشورات». */
  const statWord = (n: number, forms: Record<string, string>) =>
    forms[new Intl.PluralRules(lang === 'ar' ? 'ar-EG' : 'en').select(n)] ?? forms.other ?? '';
  const stats = p.stats.map((st) => {
    const base = member
      ? (st.id === 'posts' ? { ...st, value: String(member.posts) } : st)
      : st.id === 'posts' ? { ...st, value: String(s.posts.length) }
      : st.id === 'level' ? { ...st, value: String(1 + Math.floor(s.points / 100)) }
      : st.id === 'followers' ? { ...st, value: '0' }
      : st.id === 'following' ? { ...st, value: String(follows.length) }
      : st;
    const forms = (p.statForms as Record<string, Record<string, string>>)[base.id];
    const n = Number(base.value);
    return forms && !Number.isNaN(n) ? { ...base, label: statWord(n, forms) } : base;
  });

  /* The toast only claims what actually happened: a refused copy says so instead of thanking the reader. */
  const copyLink = () => {
    const url = window.location.origin + '/profile';
    setMenu(false);
    if (!navigator.clipboard) {
      say(t.failure.copyText);
      return;
    }
    navigator.clipboard.writeText(url).then(() => say(p.menu.copied), () => say(t.failure.copyText));
  };

  const share = () => {
    const url = window.location.origin + '/profile';
    setMenu(false);
    const copy = () =>
      navigator.clipboard.writeText(url).then(() => say(p.menu.copied), () => say(t.failure.copyText));
    if (navigator.share) navigator.share({ url }).then(() => say(p.menu.shared), () => copy());
    else if (navigator.clipboard) copy();
    else say(t.failure.copyText);
  };

  return (
    <section className="card overflow-hidden p-0">
      <div className="relative">
        {/* the cover is a branded band of its own: the story photographs are used by the story rail and the
            people cards, so reusing one of them here made the same picture appear three times */}
        <div className="profile-cover relative h-[150px] w-full lg:h-[210px]">
          <span
            aria-hidden
            className="profile-cover-mark pointer-events-none absolute inset-0 grid select-none place-items-center ps-[0.34em] font-en text-[calc(44px*var(--ui-scale,1))] font-bold leading-none tracking-[0.34em] lg:text-[calc(58px*var(--ui-scale,1))]"
          >
            {t.app.name}
          </span>
        </div>
        <span className="absolute -bottom-7 start-4 grid h-16 w-16 place-items-center overflow-hidden rounded-full border-2 border-gold bg-bg text-[calc(22px*var(--ui-scale,1))] font-bold text-goldBright lg:h-20 lg:w-20">
          {!member && s.profile.avatar ? <img loading="lazy" decoding="async" onError={imgFailed} src={s.profile.avatar} alt="" className="h-full w-full object-cover" /> : initial}
        </span>
      </div>

      <div className="flex flex-col gap-2 px-3.5 pb-3.5 pt-9">
        <div className="flex items-start justify-between gap-2">
          <div className="flex w-full items-center gap-3">
            <span className="flex min-w-0 items-center gap-1.5">
              <b className="min-w-0 truncate text-[calc(15px*var(--ui-scale,1))] font-bold text-ink">{name}</b>
            {!member && isBirthdayToday(s.profile.birthDate) ? (
              <span className="inline-flex flex-none items-center gap-1 rounded-full border border-gold/50 bg-gold/[0.10] px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-bold text-goldBright">
                <Icon name="flame" size={10} />
                {t.birthday.marker}
              </span>
            ) : null}
              <VerifiedBadge memberId={member ? member.handle : 'self'} />
            </span>
            {/* the Plus badge follows the plan the account actually holds, on the reader's own profile too */}
            {(member ? member.plus : s.plan !== 'free') ? (
              <span className="ms-auto flex-none rounded-full border border-gold/45 px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-bold text-goldBright">{p.plus}</span>
            ) : null}
          </div>
        </div>

        {handle ? <span className="self-start text-[calc(10.5px*var(--ui-scale,1))] text-ink3" dir="ltr">{stripHandle(handle)}</span> : null}
        {bio ? <p className="m-0 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{bio}</p> : null}

        {member ? (
          <div className="mt-1 flex items-center gap-1.5">
            <button
              type="button"
              aria-pressed={isFollowing}
              onClick={() => {
                if (!member) return;
                if (isFollowing) {
                  setFollows(follows.filter((h) => h !== member.handle));
                  say(t.memberProfile.unfollowed);
                } else {
                  setFollows([...follows, member.handle]);
                  say(t.memberProfile.followed);
                }
              }}
              className={
                'h-10 flex-1 rounded-[10px] text-sm2 font-bold ' +
                (isFollowing ? 'border border-line bg-surface2 text-ink2' : 'bg-goldgrad text-goldInk shadow-goldBtn')
              }
            >
              {isFollowing ? t.memberProfile.following : t.memberProfile.follow}
            </button>
          </div>
        ) : (
        <div className="mt-1 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => nav('/settings')}
            aria-label={p.editHeader}
            className="h-10 min-w-0 max-w-full shrink-0 whitespace-nowrap rounded-[10px] bg-goldgrad px-4 text-sm2 font-bold text-goldInk shadow-goldBtn"
          >
            {p.edit}
          </button>
          <div className="relative">
            <button
              type="button"
              aria-expanded={menu}
              onClick={() => setMenu((v) => !v)}
              aria-label={p.menu.share}
              className="grid h-10 w-10 place-items-center rounded-[10px] border border-line bg-surface2 text-ink2"
            >
              <Icon name="dots" size={15} />
            </button>
            {menu ? (
              <div className="absolute bottom-11 end-0 z-30 w-44 rounded-[10px] border border-line bg-surface2 p-1 shadow-pop">
                {[
                  { to: '/orders', label: t.orders.title },
                  { to: '/subscription', label: t.subscription.title },
                  { to: '/messages', label: t.messages.title },
                ].map((r) => (
                  <button
                    key={r.to}
                    type="button"
                    onClick={() => {
                      setMenu(false);
                      nav(r.to);
                    }}
                    className="block w-full rounded-[7px] px-2 py-1.5 text-start text-[calc(11.5px*var(--ui-scale,1))] text-ink2"
                  >
                    {r.label}
                  </button>
                ))}
                <div className="my-1 h-px bg-line" />
                <button type="button" onClick={copyLink} className="block w-full rounded-[7px] px-2 py-1.5 text-start text-[calc(11.5px*var(--ui-scale,1))] text-ink">
                  {p.menu.copy}
                </button>
                <button type="button" onClick={share} className="block w-full rounded-[7px] px-2 py-1.5 text-start text-[calc(11.5px*var(--ui-scale,1))] text-ink">
                  {p.menu.share}
                </button>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => nav('/settings')}
            aria-label={p.editTab}
            className="grid h-10 w-10 flex-none place-items-center rounded-[10px] border border-line bg-surface2 text-ink2"
          >
            <Icon name="settings" size={15} />
          </button>
        </div>
        )}

        <div className="mt-1 grid grid-cols-4 gap-1 rounded-[9px] border border-line bg-surface2 px-1.5 py-2.5">
          {stats.map((st) => (
            <div key={st.id} className="flex min-w-0 items-baseline justify-center gap-1 whitespace-nowrap">
              {st.id === 'level' ? (
                <>
                  <span className="text-[calc(12px*var(--ui-scale,1))] leading-[1.2] text-ink3">{st.label}</span>
                  <b className="text-[calc(12px*var(--ui-scale,1))] font-bold leading-[1.2] text-ink">{showStat(st.value)}</b>
                </>
              ) : (
                <>
                  <b className="text-[calc(12px*var(--ui-scale,1))] font-bold leading-[1.2] text-ink">{showStat(st.value)}</b>
                  <span className="text-[calc(12px*var(--ui-scale,1))] leading-[1.2] text-ink3">{st.label}</span>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ProfileTabs({ active, onPick }: { active: ProfileTab | null; onPick: (k: ProfileTab) => void }) {
  const { t } = useI18n();
  const p = t.profile;
  return (
    <div className="flex gap-1.5 rounded-full border border-line bg-surface2 p-1">
      {(['posts', 'achievements', 'points', 'stories'] as const).map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={active === k}
          onClick={() => onPick(k)}
          className={
            'h-8 flex-1 rounded-full text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' +
            (active === k ? 'bg-goldgrad text-goldInk' : 'text-ink2')
          }
        >
          {(p.tabs as Record<string, string>)[k]}
        </button>
      ))}
    </div>
  );
}
