import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon, type IconName } from '../ui/icons';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { ProfileHeader, ProfileTabs } from './profileParts';

/* 08 · 21 — الملف الشخصي · الإنجازات. نفس هيدر الملف الشخصي بالظبط (إصلاح عيب الموكاب 17)،
   وبعده ميداليات الأسبوع والشارات. «عرض الكل» بيفرد الميداليات بشرح كل واحدة. */

export function ProfileAchievements({ embedded = false }: { embedded?: boolean } = {}) {
  const { t } = useI18n();
  const p = t.profile;
  const a = p.achPage;
  const nav = useNavigate();
  const [toast, setToast] = useState('');
  const [all, setAll] = useState(false);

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
              className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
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
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            {a.badges.map((b) => (
              <div
                key={b.id}
                className="flex flex-col items-center gap-1.5 rounded-[10px] border border-line bg-surface2 px-1.5 py-3 text-center"
              >
                <span className="grid h-9 w-9 flex-none place-items-center rounded-full border border-gold/45 text-goldBright">
                  <Icon name={b.icon as IconName} size={15} />
                </span>
                <span className="text-[calc(10px*var(--ui-scale,1))] leading-tight text-ink2">{b.label}</span>
              </div>
            ))}
          </div>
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
