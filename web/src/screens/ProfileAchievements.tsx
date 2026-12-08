import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon, type IconName } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { num } from '../lib/numbers';
import { zero } from '../lib/zero';
import { Toast } from '../ui/Toast';
import { ProfileHeader, ProfileTabs } from './profileParts';

/* 08 · 21 — الملف الشخصي · الإنجازات. نفس هيدر الملف الشخصي بالظبط (إصلاح عيب الموكاب 17)،
   وبعده ميداليات الأسبوع والشارات. «عرض الكل» بيفرد الميداليات بشرح كل واحدة. */

export function ProfileAchievements({ embedded = false }: { embedded?: boolean } = {}) {
  const { t, lang } = useI18n();
  const { s } = useStore();
  const p = t.profile;
  const a = p.achPage;
  const nav = useNavigate();
  const [toast, setToast] = useState('');
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  /* Progress only where the store really counts the thing. Units and mastered words are not tracked here, so
     those badges show their condition and no figure. */
  const measure: Record<string, { have: number; need: number } | undefined> = {
    b1: { have: s.lessonsDone.length, need: 1 },
    b2: { have: s.lessonsDone.length, need: 10 },
    b4: { have: s.lessonsDone.length, need: 50 },
    b7: { have: s.streak, need: 3 },
    b8: { have: s.streak, need: 7 },
    b9: { have: s.points, need: 500 },
  };
  /* Where each badge is earned: the screen that does the counting. No route means no honest link, so none shows. */
  const where: Record<string, string | undefined> = {
    b1: '/lesson', b2: '/lesson', b3: '/lesson', b4: '/lesson', b5: '/review', b6: '/lesson',
    b7: '/daily-assessment', b8: '/daily-assessment', b9: '/games',
  };
  const picked = a.badges.find((b) => b.id === open) ?? null;

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };

  const body = (
      <>
      <div className="flex flex-col gap-3">

        {/* الهيدر والتابات بيترسموا مرة واحدة في صفحة الملف؛ لما الشاشة تتحط جوه تاب الإنجازات مش بترسمهم
            تاني، وكانت بترسمهم فالملف كان بيطلع هيدرين ورا بعض. */}
        {embedded ? null : (
          <>
            <ProfileHeader say={say} />
            <ProfileTabs
              active="achievements"
              onPick={(k) => {
                if (k === 'posts') nav('/profile');
                else if (k === 'stories') nav('/profile?tab=stories');
              }}
            />
          </>
        )}

        <section className="card flex flex-col gap-2 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-sm2 font-bold text-ink">{a.medalsTitle}</h2>
            <button
              type="button"
              aria-pressed={all}
              onClick={() => setAll((v) => !v)}
              className="min-h-6 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
            >
              {all ? a.showLess : a.showAll}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {a.medals.map((m) => (
              <div
                key={m.id}
                className="flex flex-col items-center gap-1.5 rounded-[10px] border border-line bg-surface2 px-1.5 py-3 text-center"
              >
                <span className="grid h-9 w-9 flex-none place-items-center rounded-full border border-gold/45 text-goldBright">
                  <Icon name={m.icon as IconName} size={15} />
                </span>
                <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold leading-tight text-ink">{m.label}</span>
                {all ? <span className="text-[calc(9.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{m.note}</span> : null}
              </div>
            ))}
          </div>
        </section>

        <section className="card flex flex-col gap-2 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-sm2 font-bold text-ink">{a.badgesTitle}</h2>
            <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
              {a.badges.length} {a.badgesUnit}
            </span>
          </div>
          {/* A visitor reads the level from three counters before reading a single badge name, and the same
              three grades colour the badges themselves so the two views never disagree. */}
          <div className="grid grid-cols-3 gap-2" data-badge-tiers>
            {[
              { key: 'gold', label: a.tierGold, cls: 'border-gold/45 text-goldBright' },
              { key: 'silver', label: a.tierSilver, cls: 'border-ink2/40 text-ink2' },
              { key: 'bronze', label: a.tierBronze, cls: 'border-gold/20 text-ink3' },
            ].map((g) => (
              <div key={g.key} data-badge-tier={g.key} className={'flex items-center justify-between gap-1 rounded-[10px] border bg-surface2 px-2 py-1.5 ' + g.cls}>
                <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold">{g.label}</span>
                <bdi className="font-en text-[calc(11.5px*var(--ui-scale,1))] font-bold">
                  {num(a.badges.filter((b) => b.tier === g.key).length, lang)}
                </bdi>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between rounded-[10px] border border-line bg-surface2 px-2 py-1.5" data-reputation>
            <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink2">{a.reputation}</span>
            {s.points ? (
              <bdi className="font-en text-[calc(12px*var(--ui-scale,1))] font-bold text-goldBright">{num(s.points, lang)}</bdi>
            ) : (
              <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{zero(lang).noPoints}</span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            {a.badges.map((b) => (
              <button
                type="button"
                key={b.id}
                data-badge={b.id}
                aria-pressed={open === b.id}
                onClick={() => setOpen(open === b.id ? null : b.id)}
                className={'flex min-h-[44px] flex-col items-center gap-1.5 rounded-[10px] border bg-surface2 px-1.5 py-3 text-center ' + (open === b.id ? 'border-gold' : 'border-line')}
              >
                <span
                  data-badge-ring={b.tier}
                  className={
                    'grid h-9 w-9 flex-none place-items-center rounded-full border ' +
                    (b.tier === 'gold' ? 'border-gold/45 text-goldBright' : b.tier === 'silver' ? 'border-ink2/40 text-ink2' : 'border-gold/20 text-ink3')
                  }
                >
                  <Icon name={b.icon as IconName} size={15} />
                </span>
                <span className="text-[calc(10px*var(--ui-scale,1))] leading-tight text-ink2">{b.label}</span>
              </button>
            ))}
          </div>
          {picked ? (
            <div data-badge-cond className="flex flex-col gap-1.5 rounded-[10px] border border-gold/30 bg-surface2 p-3">
              <div className="flex items-center justify-between gap-2">
                <b className="text-sm2 text-ink">{picked.label}</b>
                <button type="button" onClick={() => setOpen(null)} className="hit44 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                  {a.closeCond}
                </button>
              </div>
              <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3">{a.condTitle}</span>
              <p className="m-0 text-meta leading-[1.9] text-ink2">{picked.cond}</p>
              {measure[picked.id] && measure[picked.id]!.have > 0 ? (
                <bdi className="text-meta font-semibold text-goldBright">
                  {a.progressOf.replace('{a}', num(Math.min(measure[picked.id]!.have, measure[picked.id]!.need), lang)).replace('{b}', num(measure[picked.id]!.need, lang))}
                </bdi>
              ) : null}
              {where[picked.id] ? (
                <Link to={where[picked.id]!} className="inline-flex min-h-[44px] items-center self-start text-meta font-semibold text-goldBright">
                  {a.goTrain}
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>
      {toast ? <Toast text={toast} /> : null}
      </>
    );
  if (embedded) return body;
  return (
    <Shell
      path="/profile/achievements"
      head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{p.title}</h1>}
    >
      {body}
    </Shell>
  );
}
