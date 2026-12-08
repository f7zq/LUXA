import { useRef, useState } from 'react';
import { DisabledNote } from '../ui/DisabledNote';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon, type IconName } from '../ui/icons';
import { Toast } from '../ui/Toast';
import { useFocusTrap } from '../ui/FocusTrap';
import { useI18n } from '../i18n';
import { deviceLabel, nowLabel } from '../lib/device';
import { luxaSnapshot } from '../lib/storage';
import { READ_SCALE_EVENT } from '../lib/readScale';
import { useStore } from '../store';
import { useStored } from '../lib/useStored';
import { ImageCropper } from '../ui/ImageCropper';
import { checkUsername, cleanUsername } from '../accountCrypto';
import { LANGS } from '../locales';
import { communityName } from '../content/communities';
import { imgFailed } from '../ui/img';
import { VerifiedBadge } from '../ui/VerifiedBadge';
import { askPermission, permissionState } from '../notify';
import { useTheme, THEME_GROUPS } from '../theme';
import { discountOf, monthsOf, priceText, usePrices, type PlanId } from '../lib/prices';
import { LIMIT_KEYS, useLimits } from '../lib/limits';
import { num } from '../lib/numbers';

/* 11 · الإعدادات — أربعة فصول وأحد عشر قسمًا، ولكل قسم مساره كما في 11-SETTINGS-IA.
   الشكل لم يتغيّر: البطاقة والصف والمفتاح والوسم والأزرار هي نفسها المستخدمة في الشاشات التي جاءت منها
   هذه المفاتيح، منقولة بترميزها كما هو. */

type SectionKey =
  | 'access' | 'profile' | 'privacy' | 'notifications' | 'learning' | 'community'
  | 'appearance' | 'billing' | 'data' | 'family' | 'danger';

const CHAPTERS: { key: 'you' | 'limits' | 'learn' | 'money'; sections: SectionKey[] }[] = [
  { key: 'you', sections: ['access', 'profile'] },
  { key: 'limits', sections: ['privacy', 'notifications'] },
  { key: 'learn', sections: ['learning', 'community', 'appearance'] },
  { key: 'money', sections: ['billing', 'data', 'family', 'danger'] },
];


/* A section that has its own screen now opens it; one still living inside an older screen opens that screen;
   and one with no home yet is shown but cannot be pressed, so no row on this page can land on a missing page. */
const HOME: Partial<Record<SectionKey, string>> = {
  access: '/settings/access',
  profile: '/settings/profile',
  privacy: '/settings/privacy',
  notifications: '/settings/notifications',
  community: '/settings/community',
  appearance: '/settings/appearance',
  learning: '/settings/learning',
  billing: '/settings/billing',
  data: '/settings/data',
  family: '/settings/family',
  danger: '/settings/danger',
};

const ICON: Record<SectionKey, IconName> = {
  access: 'shield',
  profile: 'user',
  privacy: 'eyeOff',
  notifications: 'bell',
  learning: 'book',
  community: 'users',
  appearance: 'moon',
  billing: 'grad',
  data: 'download',
  family: 'home',
  danger: 'flag',
};

/* الأعداد من الوثيقة نفسها: 88 إعدادًا موزّعة كما في جدولها. */
const COUNT: Record<SectionKey, number> = {
  access: 14, profile: 9, privacy: 14, notifications: 8, learning: 12,
  community: 4, appearance: 7, billing: 7, data: 7, family: 5, danger: 1,
};

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: () => void }) {
  return (
    /* هدف اللمس ٤٤ بكسل (النمط H) والمفتاح المرئي كما هو: الزر 44×44 والمسار 44×24 في وسطه. */
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className="relative grid h-11 w-11 flex-none place-items-center"
    >
      <span
        className={
          'relative block h-6 w-11 rounded-full border transition-colors ' +
          (on ? 'border-gold bg-gold/25' : 'border-line bg-surface3')
        }
      >
        <span
          className={'absolute top-0.5 rounded-full transition-all ' + (on ? 'start-6 bg-gold' : 'start-0.5 bg-ink3')}
          style={{ height: 18, width: 18 }}
        />
      </span>
    </button>
  );
}

/* A control with nothing behind it in this build says so in writing instead of holding a switch that does nothing. */
function UnavailableRow({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex flex-col gap-0.5 px-3.5 py-3">
      <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{title}</b>
      <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{sub}</span>
    </div>
  );
}

function ToggleRow({ title, sub, on, onChange }: { title: string; sub: string; on: boolean; onChange: () => void }) {
  return (
    <div className="flex items-center gap-3 px-3.5 py-3">
      <span className="min-w-0 flex-1">
        <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{title}</b>
        <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{sub}</span>
      </span>
      <Switch on={on} label={title} onChange={onChange} />
    </div>
  );
}

function LinkRow({ icon, title, sub, onClick }: { icon: IconName; title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-3.5 py-3 text-start">
      <span className="grid h-11 w-11 flex-none place-items-center rounded-[10px] border border-gold/35 bg-surface2 text-goldBright">
        <Icon name={icon} size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{title}</b>
        <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{sub}</span>
      </span>
      <span className="flex-none text-ink3" aria-hidden="true">
        <Icon name="arrowUpRight" size={13} />
      </span>
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      {/* عنوان القسم فوق الكارت بيظهر بس لما الكارت نفسه مش بيحمل عنوانه: مفيش عنوان مرتين على نفس الشاشة */}
      {title ? <h2 className="m-0 px-1 text-[calc(11px*var(--ui-scale,1))] font-semibold uppercase tracking-[0.14em] text-ink3">{title}</h2> : null}
      <div className="card divide-y divide-line overflow-hidden p-0">{children}</div>
    </section>
  );
}

/* Every section page keeps the frame the settings screens already use: the shell, the title in the head, and a
   way back to the index where the old screens carried the tab strip. */
/* عدد مفاتيح القسم يظهر في عنوان القسم وحده، لا في الفهرس: الفهرس يوعد بحجم لا معنى له. */
function countText(n: number, c: { one: string; two: string; few: string; many: string }) {
  const word = n === 1 ? c.one : n === 2 ? c.two : n <= 10 ? fill(c.few, { n }) : fill(c.many, { n });
  return word;
}
function Head({ title, n }: { title: string; n: number }) {
  const { t } = useI18n();
  return (
    <h1 className="m-0 min-w-0 text-title font-bold leading-[1.25] text-ink">
      {title}{' '}
      <span className="whitespace-nowrap text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink3">{countText(n, t.settingsIA.counts)}</span>
    </h1>
  );
}

function SectionPage({ title, n, children }: { title: string; n?: number; children: React.ReactNode }) {
  return (
    <Shell
      path="/settings"
      /* The shell already carries the way back; a second one beside the title would be two controls for one
         action. */
      head={n === undefined ? <h1 className="m-0 min-w-0 text-title font-bold leading-[1.25] text-ink">{title}</h1> : <Head title={title} n={n} />}
    >
      <div className="flex flex-col gap-3">{children}</div>
    </Shell>
  );
}

export function SettingsIndex() {
  const { t } = useI18n();
  const d = t.settingsIA;
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const term = q.trim();
  /* البحث يطابق اسم القسم أو اسم أي إعداد جوّاه، فكتابة «كلمة» توصل للدخول والأجهزة. */
  const WORDS: Record<SectionKey, unknown> = {
    access: d.access, profile: d.profile, privacy: d.privacy2, notifications: d.notif, learning: d.learn,
    community: d.comm, appearance: d.appear, billing: [d.bill, d.inv], data: d.data2, family: d.fam, danger: d.danger2,
  };
  const flat = (v: unknown): string[] =>
    typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(flat) : v && typeof v === 'object' ? Object.values(v).flatMap(flat) : [];
  const hit = (s: SectionKey) => term === '' || d.sections[s].includes(term) || flat(WORDS[s]).some((w) => w.includes(term));
  return (
    <Shell path="/settings" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.25] text-ink">{d.title}</h1>}>
      <div className="flex flex-col gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={d.search}
          aria-label={d.search}
          className="h-9 w-full min-w-0 rounded-[9px] border border-line bg-surface2 px-2.5 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3 focus:border-gold/60"
        />
        {CHAPTERS.map((chapter) => {
          const list = chapter.sections.filter((s) => hit(s));
          if (list.length === 0) return null;
          return (
            <Section key={chapter.key} title={d.chapters[chapter.key]}>
              {list.map((s) => {
                const home = HOME[s];
                if (!home) {
                  return (
                    <div key={s} className="flex items-center gap-3 px-3.5 py-3" aria-disabled="true">
                      <span className="grid h-11 w-11 flex-none place-items-center rounded-[10px] border border-line bg-surface2 text-ink3">
                        <Icon name={ICON[s]} size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink3">{d.sections[s]}</b>
                      </span>
                    </div>
                  );
                }
                return (
                  <LinkRow
                    key={s}
                    icon={ICON[s]}
                    title={d.sections[s]}
                    sub=""
                    onClick={() => nav(home)}
                  />
                );
              })}
            </Section>
          );
        })}
        {term !== '' && CHAPTERS.every((c) => c.sections.every((s) => !hit(s))) ? (
          <p className="m-0 px-1 text-[calc(11px*var(--ui-scale,1))] text-ink3">{d.noMatch}</p>
        ) : null}
      </div>
    </Shell>
  );
}

export function SettingsAccess() {
  const { t, lang } = useI18n();
  const a = t.settingsIA.access;
  const s = t.profile.settings;
  const sec = t.security;
  const af = t.accountFlow;
  const nav = useNavigate();
  const { s: store, setProfile, requestVerification } = useStore();
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const [newDevice, setNewDevice] = useStored('luxa-alert-device', true);
  const [recheck, setRecheck] = useStored('luxa-recheck', true);
  const [apps, setApps] = useState([a.appGoogle, a.appApple]);
  const [email, setEmail] = useState(store.profile.email || '');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(email);
  const [bad, setBad] = useState(false);

  const saveEmail = () => {
    const value = draft.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setBad(true);
      return;
    }
    setEmail(value);
    setProfile({ email: value });
    setEditing(false);
    setBad(false);
    say(s.email.saved);
  };

  return (
    <SectionPage title={t.settingsIA.sections.access} n={COUNT.access}>
      <Section title={s.sections.account}>
        {editing ? (
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{s.email.title}</b>
            <input
              autoFocus
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setBad(false);
              }}
              aria-label={s.email.ph}
              placeholder={s.email.ph}
              dir="ltr"
              className={
                'h-10 w-full rounded-[10px] border bg-surface2 px-3 text-start text-sm2 text-ink outline-none placeholder:text-ink3 ' +
                (bad ? 'border-danger' : 'border-gold/45')
              }
            />
            {bad ? <span className="text-[calc(10.5px*var(--ui-scale,1))] text-danger">{s.email.bad}</span> : null}
            <div className="flex items-center gap-2">
              <button type="button" onClick={saveEmail} className="h-9 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn">
                {s.email.save}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setDraft(email);
                  setBad(false);
                }}
                className="h-9 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
              >
                {s.email.cancel}
              </button>
            </div>
          </div>
        ) : (
          <LinkRow icon="mail" title={s.email.title} sub={email ? `${email} · ${s.email.private}` : s.email.none} onClick={() => setEditing(true)} />
        )}
        <LinkRow icon="shield" title={a.password} sub={s.password.sub} onClick={() => nav('/settings/access/password')} />
        {/* A switch here would promise a second factor this build cannot enforce: there is no secret in the store and
            no server to check a code, so the row states that instead of flipping to «on» and claiming protection. */}
        <div className="flex items-start gap-2.5 px-3.5 py-3">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
            <Icon name="shield" size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{s.twofa.title}</b>
            <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{s.twofa.unavailable}</span>
          </div>
        </div>
        {/* Passkeys need a server that speaks WebAuthn, and this build has none: the row says so and offers no tap. */}
        <div className="flex items-start gap-2.5 px-3.5 py-3">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
            <Icon name="key" size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.passkeys}</b>
            <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{s.twofa.unavailable}</span>
          </div>
        </div>
        <div className="flex items-center gap-2.5 px-3.5 py-3">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
            <Icon name="key" size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{sec.recoveryTitle}</b>
            <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{sec.recoverySub}</span>
          </div>
          <span className="flex-none rounded-full border border-line px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
            {lang === 'ar' ? 'غير متاحة' : 'Unavailable'}
          </span>
        </div>
        <ToggleRow
          title={a.newDevice}
          sub={a.newDeviceSub}
          on={newDevice}
          onChange={() => setNewDevice(!newDevice)}
        />
        <ToggleRow title={a.recheck} sub={a.recheckSub} on={recheck} onChange={() => setRecheck(!recheck)} />
      </Section>

      <Section title={a.devices}>
        <LinkRow
          icon="device"
          title={a.sessions}
          sub={a.devicesSub}
          onClick={() => nav('/settings/access/devices')}
        />
      </Section>

      <Section title={a.apps}>
        <p className="m-0 px-3.5 py-3 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.appsSub}</p>
        {apps.length === 0 ? (
          <p className="m-0 px-3.5 py-3 text-[calc(11px*var(--ui-scale,1))] text-ink3">{a.revoked}</p>
        ) : (
          apps.map((app) => (
            <div key={app} className="flex items-center gap-2.5 px-3.5 py-3">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
                <Icon name="link" size={15} />
              </span>
              <b className="min-w-0 flex-1 truncate text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{app}</b>
              <button
                type="button"
                onClick={() => {
                  setApps((list) => list.filter((x) => x !== app));
                  say(a.revoked);
                }}
                aria-label={a.revoke + ': ' + app}
                className="flex-none rounded-full border border-line px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2 hover:text-ink"
              >
                {a.revoke}
              </button>
      </div>
          ))
        )}
      </Section>

            <div className="card overflow-hidden p-0">
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{af.verificationTitle}</b>
            <span className="flex items-center gap-2">
              <span className="text-[calc(11px*var(--ui-scale,1))] text-ink2">
                {store.verification.status === 'verified' ? af.verified : store.verification.status === 'pending' ? af.pending : af.unverified}
              </span>
              <VerifiedBadge memberId="self" />
            </span>
            {store.verification.status === 'unverified' ? (
              <button
                type="button"
                onClick={() => {
                  requestVerification();
                  say(af.saved);
                }}
                className="h-10 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
              >
                {af.request}
              </button>
            ) : null}
            {store.verification.status === 'pending' ? (
              <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{af.pendingNote}</p>
            ) : null}
            <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{af.verificationNote}</p>
          </div>
        </div>
      {toast ? <Toast text={toast} /> : null}
    </SectionPage>
  );
}

/* The last sign-ins, newest first: the same three the app already shows as active sessions plus the one that
   was ended, so the log and the session list never disagree. */
/* سجل الدخول الحقيقي محتاج خادمًا يحفظ كل دخول، فالسجل فاضي لحد ما يتوفر بدل صفوف مخترعة. */
const LOG: { device: string; when: string }[] = [];

export function SettingsAccessDevices() {
  const { t, lang } = useI18n();
  const ses = t.sessions;
  const a = t.settingsIA.access;
  const [rows, setRows] = useState([
    { id: 'x1', nameAr: deviceLabel('ar'), nameEn: deviceLabel('en'), whenAr: nowLabel('ar'), whenEn: nowLabel('en'), current: true },
  ]);
  const [trusted, setTrusted] = useState<string[]>([]);
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const others = rows.filter((r) => !r.current).length;

  return (
    <SectionPage title={a.devices}>
      <Section title={a.sessions}>
        {rows.map((s) => (
          <div key={s.id} className="flex items-center gap-2.5 px-3.5 py-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
              <Icon name="device" size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{lang === 'ar' ? s.nameAr : s.nameEn}</b>
              <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] text-ink3">
                {fill(ses.lastActive, { when: lang === 'ar' ? s.whenAr : s.whenEn })}
              </span>
            </div>
            {s.current ? (
              <span className="flex-none rounded-full border border-gold/50 px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                {ses.thisDevice}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setRows((rs) => rs.filter((r) => r.id !== s.id));
                  say(ses.ended);
                }}
                className="flex-none rounded-full border border-line px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2 hover:text-ink"
              >
                {ses.endSession}
              </button>
            )}
          </div>
        ))}
        {others > 0 ? (
          <div className="px-3.5 py-3">
            <button
              type="button"
              onClick={() => {
                setRows((rs) => rs.filter((r) => r.current));
                say(ses.endedAll);
              }}
              className="min-h-11 w-full rounded-[10px] border border-line bg-surface px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink"
            >
              {ses.endOthers}
            </button>
          </div>
        ) : null}
        {others === 0 ? (
          <p data-empty className="m-0 px-3.5 py-3 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.9] text-ink3">{ses.otherNote}</p>
        ) : null}
      </Section>

      <Section title={a.log}>
        {LOG.map((entry) => (
          <div key={entry.when} className="flex items-center gap-2.5 px-3.5 py-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
              <Icon name="key" size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{entry.device}</b>
              <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] text-ink3">{entry.when}</span>
            </div>
          </div>
        ))}
        {LOG.length === 0 ? (
          <p data-empty className="m-0 px-3.5 py-3 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.9] text-ink3">{ses.logEmpty}</p>
        ) : null}
      </Section>

      <Section title={a.trusted}>
        {trusted.length === 0 ? (
          <p data-empty className="m-0 px-3.5 py-3 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.9] text-ink3">{ses.trustedEmpty}</p>
        ) : (
          trusted.map((d) => (
            <div key={d} className="flex items-center gap-2.5 px-3.5 py-3">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
                <Icon name="check" size={15} />
              </span>
              <b className="min-w-0 flex-1 truncate text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d}</b>
              <button
                type="button"
                onClick={() => setTrusted((list) => list.filter((x) => x !== d))}
                className="flex-none rounded-full border border-line px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2 hover:text-ink"
              >
                {a.remove}
              </button>
            </div>
          ))
        )}
      </Section>
      {toast ? <Toast text={toast} /> : null}
    </SectionPage>
  );
}

export function SettingsAccessPassword() {
  const { t } = useI18n();
  const s = t.profile.settings;
  const nav = useNavigate();
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [err, setErr] = useState('');
  /* الحفظ بيقف عند الشرط وبس: مفيش خادم يحفظ كلمة المرور، فالشاشة بتقول كده بدل ما تدّعي نجاح */
  const [tried, setTried] = useState(false);
  const save = () => {
    if (pw.next.length < 8) {
      setErr(s.password.short);
      return;
    }
    if (pw.next !== pw.confirm) {
      setErr(s.password.bad);
      return;
    }
    setErr('');
    setTried(true);
  };
  return (
    <SectionPage title={s.password.title}>
      <p className="m-0 px-1 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{s.password.sub}</p>
      <Section title="">
        <div className="flex flex-col gap-3 px-3.5 py-3">
          {(['current', 'next', 'confirm'] as const).map((field) => (
            <label key={field} className="flex flex-col gap-1">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{s.password[field]}</span>
              <input
                type="password"
                value={pw[field]}
                onChange={(e) => {
                  setPw({ ...pw, [field]: e.target.value });
                  setErr('');
                  setTried(false);
                }}
                aria-label={s.password[field]}
                autoComplete={field === 'current' ? 'current-password' : 'new-password'}
                className="h-10 w-full rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3 focus:border-gold/60"
              />
              {field === 'next' ? (
                <span className="-mt-0.5 mb-1.5 text-[calc(10px*var(--ui-scale,1))] text-ink3">{s.password.rule}</span>
              ) : null}
            </label>
          ))}
          {err ? <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] text-danger">{err}</p> : null}
          <p
            data-pw-note
            className={
              'm-0 rounded-[10px] border px-3 py-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] ' +
              (tried ? 'border-gold/45 bg-gold/10 text-goldBright' : 'border-line bg-surface2 text-ink2')
            }
          >
            {s.password.unavailable}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <button type="button" onClick={save} className="h-10 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn">
              {s.password.save}
            </button>
            <button
              type="button"
              onClick={() => nav('/settings/access')}
              className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
            >
              {s.cancel}
            </button>
          </div>
        </div>
      </Section>
    </SectionPage>
  );
}

/* T2 · الملف والشخصية — تسعة إعدادات على /settings/profile.
   العناصر منقولة بترميزها من شاشة الملف الشخصي القديمة: نفس الدائرة، نفس الحقول، نفس زر الحفظ،
   ونفس أزرار الاختيار الدائرية — لا عنصر جديد ولا شكل جديد. */
export function SettingsProfile() {
  const { t, lang } = useI18n();
  const a = t.settingsIA.profile;
  const pf = t.profile.settings.profileForm;
  const af = t.accountFlow;
  const s = t.profile.settings;
  const nav = useNavigate();
  const { s: store, setProfile, signOut, requestVerification } = useStore();
  const [toast, setToast] = useState('');
  const [askOut, setAskOut] = useState(false);
  const outTrap = useFocusTrap(askOut, () => setAskOut(false));
  const [name, setName] = useState(store.profile.name);
  const [bio, setBio] = useState(store.profile.bio);
  const [uname, setUname] = useState(store.profile.username);
  /* الصورة معاينة لحد «حفظ»: اختيارها مايغيّرش الستور، و«تجاهل» بيرجّع اللي كانت */
  const [avatarDraft, setAvatarDraft] = useState<string | null>(null);
  const [coverDraft, setCoverDraft] = useState<string | null>(null);
  /* محرر القص: الصورة المختارة بتفتح جواه، والناتج بس هو اللي بيتحوّل لمعاينة */
  const [crop, setCrop] = useState<{ kind: 'avatar' | 'cover'; src: string } | null>(null);
  const shownAvatar = avatarDraft ?? store.profile.avatar;
  const [native, setNative] = useStored('luxa-native-lang', lang);
  const [cover, setCover] = useStored('luxa-cover', '');
  const shownCover = coverDraft ?? cover;
  const [showLevel, setShowLevel] = useStored('luxa-show-level', true);
  const [showAch, setShowAch] = useStored('luxa-show-ach', true);
  const [who, setWho] = useStored('luxa-who-profile', 'everyone');
  const [langOpen, setLangOpen] = useState(false);
  const avatarFile = useRef<HTMLInputElement>(null);
  const coverFile = useRef<HTMLInputElement>(null);
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const pick = (ref: React.RefObject<HTMLInputElement | null>) => ref.current?.click();
  /* النمط B: زر الحفظ معطّل حتى يتغيّر شيء، وشريط ثابت يظهر مع التغيير ويحمل حفظ وتجاهل. */
  const dirty = name.trim() !== store.profile.name || bio.trim() !== store.profile.bio || avatarDraft !== null || coverDraft !== null;
  const resetForm = () => {
    setName(store.profile.name);
    setBio(store.profile.bio);
    setAvatarDraft(null);
    setCoverDraft(null);
  };

  return (
    <Shell
      path="/settings/profile"
      head={<Head title={t.settingsIA.sections.profile} n={COUNT.profile} />}
    >
      <div className="flex flex-col gap-4">
        <Section title={pf.title}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{pf.sub}</span>
            <div className="flex items-center gap-3">
              <span className="grid h-14 w-14 flex-none place-items-center overflow-hidden rounded-full border border-gold/50 bg-surface2 text-goldBright">
                {shownAvatar ? (
                  <img loading="lazy" decoding="async" onError={imgFailed} src={shownAvatar} alt="" className="h-full w-full object-cover" />
                ) : (
                  <Icon name="user" size={20} />
                )}
              </span>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => pick(avatarFile)} className="h-9 rounded-full border border-line bg-surface2 px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink">
                  {a.add}
                </button>
                {shownAvatar ? (
                  <button
                    type="button"
                    onClick={() => setAvatarDraft('')}
                    className="h-9 rounded-full border border-line bg-surface2 px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
                  >
                    {a.remove}
                  </button>
                ) : null}
                <input
                  ref={avatarFile}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type) || f.size > 2_000_000) {
                      say(a.bad);
                      return;
                    }
                    setCrop({ kind: 'avatar', src: URL.createObjectURL(f) });
                  }}
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{a.cover}</span>
              <span className="grid h-[74px] w-full place-items-center overflow-hidden rounded-[10px] border border-line bg-surface2">
                {shownCover ? (
                  <img loading="lazy" decoding="async" onError={imgFailed} src={shownCover} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="px-3 text-center text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{a.coverSub}</span>
                )}
              </span>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => pick(coverFile)} className="h-9 rounded-full border border-line bg-surface2 px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink">
                  {a.addCover}
                </button>
                {shownCover ? (
                  <button
                    type="button"
                    onClick={() => setCoverDraft('')}
                    className="h-9 rounded-full border border-line bg-surface2 px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
                  >
                    {a.remove}
                  </button>
                ) : null}
                <input
                  ref={coverFile}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type) || f.size > 2_000_000) {
                      say(a.bad);
                      return;
                    }
                    setCrop({ kind: 'cover', src: URL.createObjectURL(f) });
                  }}
                />
              </div>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{pf.name}</span>
              <input
                data-pf="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={pf.name}
                className="h-10 w-full rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{pf.bio}</span>
              <textarea
                data-pf="bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                placeholder={pf.bio}
                className="w-full resize-none rounded-[10px] border border-line bg-surface2 px-3 py-2 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.8] text-ink outline-none placeholder:text-ink3"
              />
            </label>
            <button
              type="button"
              data-pf="save"
              aria-label={pf.saveProfile}
              disabled={!dirty}
              onClick={() => {
                setProfile({ name: name.trim(), bio: bio.trim(), ...(avatarDraft !== null ? { avatar: avatarDraft } : {}) });
                if (coverDraft !== null) setCover(coverDraft);
                setAvatarDraft(null);
                setCoverDraft(null);
                say(pf.saved);
              }}
              className="h-10 w-full rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:border disabled:border-line disabled:bg-surface3 disabled:text-ink3 disabled:shadow-none"
            >
              {pf.save}
            </button>
            {!dirty ? <DisabledNote text={t.whyOff.profileClean} /> : null}
          </div>
        </Section>

        <Section title={af.settingsTitle}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink2">{af.username}</span>
            <span className="flex items-center overflow-hidden rounded-[10px] border border-line bg-surface2 focus-within:border-gold" dir="ltr">
              <input
                value={uname}
                onChange={(e) => setUname(cleanUsername(e.target.value.replace(/\s/g, '')))}
                maxLength={20}
                aria-label={af.username}
                className="h-10 min-w-0 flex-1 bg-transparent px-3 text-[calc(12px*var(--ui-scale,1))] text-ink outline-none"
              />
            </span>
            {/* سطر الحالة يظهر بس لما يكون فيه حاجة تتقال: اسم متغيّر أو خطأ، مش نص ثابت على صفحة ما اتلمستش */}
            {uname === store.profile.username && checkUsername(uname) === 'ok' ? null : (
            <span role="status" className={'text-[calc(10px*var(--ui-scale,1))] ' + (checkUsername(uname) === 'ok' ? 'text-ink3' : 'text-danger')}>
              {checkUsername(uname) === 'ok' ? af.usernameRules : checkUsername(uname) === 'reserved' ? af.usernameReserved : af.usernameInvalid}
            </span>
            )}
            {checkUsername(uname) === 'ok' && uname !== store.profile.username ? (
              <span data-username-warn className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold leading-[1.8] text-goldBright">{af.usernameChangeWarn}</span>
            ) : null}
            <button
              type="button"
              disabled={checkUsername(uname) !== 'ok' || uname === store.profile.username}
              onClick={() => {
                setProfile({ username: uname });
                say(af.usernameSaved);
              }}
              aria-label={pf.saveUsername}
              className="h-9 rounded-[10px] border border-gold/45 bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright disabled:cursor-not-allowed disabled:border-line disabled:bg-surface3 disabled:text-ink3"
            >
              {pf.save}
            </button>
            {checkUsername(uname) !== 'ok' || uname === store.profile.username ? (
              <DisabledNote text={uname === store.profile.username ? t.whyOff.usernameSame : t.whyOff.usernameInvalid} />
            ) : null}
          </div>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.native}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.nativeSub}</span>
            </span>
            <button
              type="button"
              onClick={() => setLangOpen(true)}
              className="flex items-center gap-3 rounded-[10px] border border-line bg-surface2 px-3 py-2.5 text-start"
            >
              <span className="min-w-0 flex-1 text-[calc(12.5px*var(--ui-scale,1))] font-semibold text-ink">
                {LANGS.find((v) => v.code === native)?.native ?? native}
              </span>
              <span className="flex-none rotate-90 text-ink3" aria-hidden="true">
                <Icon name="chevron" size={13} />
              </span>
            </button>
          </div>
          <ToggleRow title={a.level} sub={a.levelSub} on={showLevel} onChange={() => setShowLevel(!showLevel)} />
          <ToggleRow title={a.ach} sub={a.achSub} on={showAch} onChange={() => setShowAch(!showAch)} />
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.who}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.whoSub}</span>
            </span>
            <div className="flex gap-1.5">
              {(['everyone', 'followers', 'me'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={who === opt}
                  onClick={() => {
                    setWho(opt);
                    say(s.saved);
                  }}
                  className={
                    'h-8 flex-1 rounded-full text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
                    (who === opt ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface2 text-ink2')
                  }
                >
                  {a[opt]}
                </button>
              ))}
            </div>
          </div>
        </Section>

        <div className="card overflow-hidden p-0">
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{af.verificationTitle}</b>
            <span className="flex items-center gap-2">
              <span className="text-[calc(11px*var(--ui-scale,1))] text-ink2">
                {store.verification.status === 'verified' ? af.verified : store.verification.status === 'pending' ? af.pending : af.unverified}
              </span>
              <VerifiedBadge memberId="self" />
            </span>
            {store.verification.status === 'unverified' ? (
              <button
                type="button"
                onClick={() => {
                  requestVerification();
                  say(af.saved);
                }}
                className="h-10 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
              >
                {af.request}
              </button>
            ) : null}
            {store.verification.status === 'pending' ? (
              <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{af.pendingNote}</p>
            ) : null}
            <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{af.verificationNote}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAskOut(true)}
          className="h-11 w-full rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink"
        >
          {s.signout}
        </button>

                <button
          type="button"
          onClick={() => nav('/settings')}
          className="h-10 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
        >
          {t.settingsIA.title}
        </button>
      </div>

      {askOut ? (
        <div ref={outTrap} className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-5" role="dialog" aria-modal="true" aria-label={s.signoutTitle}>
          <div className="w-full max-w-[360px] rounded-[14px] border border-line bg-surface p-4 shadow-pop">
            <h2 className="m-0 text-base2 font-bold text-ink">{s.signoutTitle}</h2>
            <p className="m-0 mt-2 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{s.signoutBody}</p>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  signOut();
                  nav('/login');
                }}
                className="h-10 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
              >
                {s.signoutConfirm}
              </button>
              <button type="button" onClick={() => setAskOut(false)} className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2">
                {s.cancel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <LangDialog
        open={langOpen}
        value={String(native)}
        onClose={() => setLangOpen(false)}
        onPick={(code) => {
          setNative(code as typeof native);
          setLangOpen(false);
          say(pf.saved);
        }}
      />

      {crop ? (
        <ImageCropper
          src={crop.src}
          aspect={crop.kind === 'avatar' ? 1 : 390 / 74}
          outWidth={crop.kind === 'avatar' ? 256 : 1040}
          outHeight={crop.kind === 'avatar' ? 256 : 197}
          onCancel={() => setCrop(null)}
          onDone={(url) => {
            if (crop.kind === 'avatar') setAvatarDraft(url);
            else setCoverDraft(url);
            setCrop(null);
          }}
        />
      ) : null}

      {dirty ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur">
          <div className="mx-auto flex max-w-[680px] items-center gap-2 px-3.5 py-2.5">
            <span className="min-w-0 flex-1 truncate text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">{pf.unsaved}</span>
            <button
              type="button"
              onClick={resetForm}
              className="h-10 flex-none rounded-[10px] border border-line bg-surface2 px-3.5 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2"
            >
              {pf.discard}
            </button>
            <button
              type="button"
              onClick={() => {
                setProfile({ name: name.trim(), bio: bio.trim() });
                say(pf.saved);
              }}
              aria-label={pf.savePending}
              className="h-10 flex-none rounded-[10px] bg-goldgrad px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk"
            >
              {pf.save}
            </button>
          </div>
        </div>
      ) : null}
    <Toast text={toast} />
      </Shell>
  );
}


/* نافذة اختيار اللغة: نفس نافذة لغة الواجهة في الشاشة القديمة، تُستعمل للغة الأم وللغة الواجهة. */
function LangDialog({
  open,
  value,
  onClose,
  onPick,
}: {
  open: boolean;
  value: string;
  onClose: () => void;
  onPick: (code: string) => void;
}) {
  const { t } = useI18n();
  const s = t.profile.settings;
  const [query, setQuery] = useState('');
  const trap = useFocusTrap(open, onClose);
  if (!open) return null;
  return (
    <div ref={trap} className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-4" role="dialog" aria-modal="true" aria-label={s.lang.pick}>
      <div className="flex max-h-[78vh] w-full max-w-[360px] flex-col overflow-hidden rounded-[14px] border border-gold/35 bg-surface shadow-pop">
        <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
          <h2 className="m-0 text-base2 font-bold text-ink">{s.lang.pick}</h2>
          <button type="button" onClick={onClose} className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
            {s.lang.close}
          </button>
        </div>
        <div className="border-b border-line px-3.5 py-2">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={s.lang.search}
            placeholder={s.lang.search}
            className="h-9 w-full rounded-[9px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3"
          />
        </div>
        <ul className="m-0 flex list-none flex-col overflow-y-auto p-0">
          {[
            { key: 'popular', label: s.lang.popular, rows: LANGS.filter((v) => v.popular) },
            { key: 'other', label: s.lang.other, rows: LANGS.filter((v) => !v.popular) },
          ].map((group) => {
            const q = query.trim().toLowerCase();
            const rows = group.rows.filter(
              (v) => !q || v.native.toLowerCase().includes(q) || v.english.toLowerCase().includes(q) || v.code.includes(q),
            );
            if (!rows.length) return null;
            return (
              <li key={group.key} className="border-b border-line last:border-b-0">
                <p className="m-0 px-3.5 pb-1 pt-2 text-[calc(9px*var(--ui-scale,1))] font-semibold uppercase tracking-[0.16em] text-ink3">{group.label}</p>
                <ul className="m-0 flex list-none flex-col p-0">
                  {rows.map((v) => (
                    <li key={v.code}>
                      <button type="button" onClick={() => onPick(v.code)} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-start">
                        <span className="flex min-w-0 flex-1 flex-col">
                          <b className={'text-[calc(12.5px*var(--ui-scale,1))] font-bold ' + (value === v.code ? 'text-goldBright' : 'text-ink')}>{v.native}</b>
                          {v.english !== v.native ? (
                          <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{v.english}</span>
                        ) : null}
                        </span>
                        {value === v.code ? (
                          <span className="flex-none text-goldBright">
                            <Icon name="check" size={14} />
                          </span>
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/* كبسولة اختيار: نفس كبسولات صف الخصوصية في الشاشة القديمة (h-8 rounded-full، والنشط bg-goldgrad). */
function PillRow({
  title,
  sub,
  value,
  options,
  onPick,
  cols = 0,
}: {
  title: string;
  sub: string;
  value: string;
  options: { key: string; label: string }[];
  onPick: (key: string) => void;
  cols?: number;
}) {
  return (
    <div className="flex flex-col gap-2 px-3.5 py-3">
      <span>
        <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{title}</b>
        <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{sub}</span>
      </span>
      <div className={cols === 2 ? 'grid grid-cols-2 gap-1.5' : 'flex gap-1.5'}>
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            aria-pressed={value === o.key}
            onClick={() => onPick(o.key)}
            className={
              'h-8 flex-1 rounded-full text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
              (value === o.key ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface2 text-ink2')
            }
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* T3 · الخصوصية — أربعة عشر إعدادًا على /settings/privacy.
   من يصل إليك، وما يظهر عنك، والرسائل والغرباء. نفس مفردات الشاشات القائمة: صف الكبسولات، صف المفتاح،
   وصندوق الإدخال. القيم محفوظة على هذا المتصفح، والشاشة تقول ذلك في آخرها. */
export function SettingsPrivacy() {
  const { t } = useI18n();
  const a = t.settingsIA.privacy2;
  const p = t.settingsIA.profile;
  const nav = useNavigate();
  const { s: store, setBoardName, setBoardAlias } = useStore();
  const [toast, setToast] = useState('');
  const [v, setV] = useStored<Record<string, string | boolean>>('luxa-privacy-ia', {
    msg: 'followers',
    room: 'followers',
    friend: 'everyone',
    followers: 'followers',
    filter: 'requests',
    country: false,
    stats: true,
    lastSeen: true,
    typing: true,
    read: true,
    index: false,
    analytics: false,
  });
  const [word, setWord] = useState('');
  const [muted, setMuted] = useState<string[]>(() => store.muted ?? []);
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const set = (k: string, val: string | boolean) => {
    setV({ ...v, [k]: val });
    /* حجم الخط يعمل فورًا: المتغيّر على الجذر يتغيّر، ونصّ القراءة يتبعه. */
    if (k === 'size') window.dispatchEvent(new Event(READ_SCALE_EVENT));
    say(t.profile.settings.saved);
  };
  const whoOptions = [
    { key: 'everyone', label: a.all },
    { key: 'followers', label: p.followers },
    { key: 'nobody', label: p.me },
  ];
  const filterOptions = [
    { key: 'all', label: a.all },
    { key: 'requests', label: a.requests },
  ];

  return (
    <Shell
      path="/settings/privacy"
      head={<Head title={t.settingsIA.sections.privacy} n={COUNT.privacy} />}
    >
      <div className="flex flex-col gap-4">
        <Section title={a.reach}>
          <PillRow title={a.who.msg} sub={a.who.msgSub} value={String(v.msg)} options={whoOptions} onPick={(k) => set('msg', k)} />
          <PillRow title={a.who.room} sub={a.who.roomSub} value={String(v.room)} options={whoOptions} onPick={(k) => set('room', k)} />
          <PillRow title={a.who.friend} sub={a.who.friendSub} value={String(v.friend)} options={whoOptions} onPick={(k) => set('friend', k)} />
          <PillRow title={a.who.followers} sub={a.who.followersSub} value={String(v.followers)} options={whoOptions} onPick={(k) => set('followers', k)} />
        </Section>

        <Section title={a.show}>
          <ToggleRow title={a.country} sub={a.countrySub} on={Boolean(v.country)} onChange={() => set('country', !v.country)} />
          <ToggleRow title={a.stats} sub={a.statsSub} on={Boolean(v.stats)} onChange={() => set('stats', !v.stats)} />
          {/* A board name is a choice, not a default: the reader picks their name, a pseudonym, or none. */}
          <PillRow
            title={a.board}
            sub={a.boardSub}
            value={store.boardName ?? 'name'}
            options={[
              { key: 'name', label: a.boardName },
              { key: 'alias', label: a.boardAlias },
              { key: 'anonymous', label: a.boardHidden },
            ]}
            onPick={(k) => setBoardName(k as 'name' | 'alias' | 'anonymous')}
          />
          {store.boardName === 'alias' ? (
            <label className="flex flex-col gap-1 px-3.5 pb-3">
              <span className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{a.boardAliasLabel}</span>
              <input
                type="text"
                value={store.boardAlias ?? ''}
                onChange={(e) => setBoardAlias(e.target.value)}
                className="min-h-9 rounded-[8px] border border-line bg-surface2 px-3 text-[calc(12px*var(--ui-scale,1))] text-ink"
              />
              <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{a.boardAliasHint}</span>
            </label>
          ) : null}
          <ToggleRow title={a.lastSeen} sub={a.lastSeenSub} on={Boolean(v.lastSeen)} onChange={() => set('lastSeen', !v.lastSeen)} />
          <ToggleRow title={a.typing} sub={a.typingSub} on={Boolean(v.typing)} onChange={() => set('typing', !v.typing)} />
          <ToggleRow title={a.read} sub={a.readSub} on={Boolean(v.read)} onChange={() => set('read', !v.read)} />
          <ToggleRow title={a.index} sub={a.indexSub} on={Boolean(v.index)} onChange={() => set('index', !v.index)} />
          <ToggleRow title={a.analytics} sub={a.analyticsSub} on={Boolean(v.analytics)} onChange={() => set('analytics', !v.analytics)} />
        </Section>

        <Section title={a.strangers}>
          <PillRow title={a.filter} sub={a.filterSub} value={String(v.filter)} options={filterOptions} onPick={(k) => set('filter', k)} />
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.blocked}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">
                {store.blocked?.length ? fill(a.blockedSub, { n: store.blocked.length }) : a.blockedNone}
              </span>
            </span>
            {store.blocked?.length ? (
              <span className="flex-none text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink3">{store.blocked.length}</span>
            ) : null}
          </div>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.muted}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.mutedSub}</span>
            </span>
            <div className="flex gap-2">
              <input
                value={word}
                onChange={(e) => setWord(e.target.value)}
                aria-label={a.muted}
                placeholder={a.wordPh}
                className="h-10 min-w-0 flex-1 rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3"
              />
              <button
                type="button"
                disabled={!word.trim()}
                onClick={() => {
                  setMuted([...muted, word.trim()]);
                  setWord('');
                  say(t.profile.settings.saved);
                }}
                className="h-10 flex-none rounded-[10px] border border-gold/45 bg-surface2 px-3.5 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright disabled:cursor-not-allowed disabled:border-line disabled:bg-surface3 disabled:text-ink3"
              >
                {a.add}
              </button>
            </div>
            {!word.trim() ? <DisabledNote text={t.whyOff.addWord} /> : null}
            <div className="flex flex-wrap gap-1.5">
              {muted.length === 0 ? <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{a.mutedEmpty}</span> : null}
              {muted.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setMuted(muted.filter((x) => x !== w))}
                  className="h-8 rounded-full border border-line bg-surface2 px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
          <p className="m-0 border-t border-line px-3.5 py-2.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.local}</p>
        </Section>

        <button
          type="button"
          onClick={() => nav('/settings')}
          className="h-10 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
        >
          {t.settingsIA.title}
        </button>
      </div>
      <Toast text={toast} />
    </Shell>
  );
}

/* T4 · الإشعارات — ثمانية إعدادات على /settings/notifications.
   القنوات، والأنواع، والإيقاع، وساعة الملخص، وساعات الهدوء، والإيقاف المؤقت، والأمان والفواتير، والنشرة.
   نفس مفردات الشاشة القديمة: صف المفتاح، كبسولة الاختيار، صندوق الإدخال، وسطر الملاحظة. */
export function SettingsNotifications() {
  const { t, lang } = useI18n();
  const a = t.settingsIA.notif;
  const nav = useNavigate();
  const [toast, setToast] = useState('');
  const [perm, setPerm] = useState(permissionState());
  const [v, setV] = useStored<Record<string, boolean | string | Record<string, boolean>>>('luxa-notif-ia', {
    inapp: true,
    quietOn: true,
    email: true,
    rhythm: 'instant',
    digestHour: '20:00',
    quietFrom: '23:00',
    quietTo: '07:00',
    pause: 'off',
    news: false,
  });
  /* The twelve types live inside the same key the notices read, so one write changes what shows. */
  const types = (v.types ?? {}) as Record<string, boolean>;
  const setTypes = (next: Record<string, boolean>) => setV({ ...v, types: next });
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const set = (k: string, val: string | boolean) => {
    setV({ ...v, [k]: val });
    say(t.profile.settings.saved);
  };
  const keys = ['comments', 'likes', 'followers', 'mentions', 'messages', 'friends', 'rooms', 'community', 'challenges', 'learning', 'announce', 'invoices'];
  const pauseOptions = [
    { key: 'off', label: a.pauseOff },
    { key: '30', label: a.pause30 },
    { key: '60', label: a.pause60 },
    { key: 'tomorrow', label: a.pauseTomorrow },
    { key: 'date', label: a.pauseDate },
  ];
  /* The pause is a real moment, not a label: notify.ts reads pauseUntil and holds every pop-up until then. */
  const startOfTomorrow = () => {
    const d = new Date();
    d.setHours(24, 0, 0, 0);
    return d;
  };
  const pickPause = (k: string) => {
    const now = Date.now();
    const until = k === '30' ? new Date(now + 30 * 60000) : k === '60' ? new Date(now + 60 * 60000) : k === 'tomorrow' ? startOfTomorrow() : null;
    setV({ ...v, pause: k, pauseUntil: until ? until.toISOString() : k === 'date' ? String(v.pauseUntil ?? '') : '' });
    say(t.profile.settings.saved);
  };
  const pausedTo = typeof v.pauseUntil === 'string' && v.pauseUntil && new Date(v.pauseUntil).getTime() > Date.now() ? new Date(v.pauseUntil) : null;
  const rhythmOptions = [
    { key: 'instant', label: a.instant },
    { key: 'digest', label: a.digest },
  ];
  const timeInput = (key: string, label: string, showLabel = true) => (
    <label className="flex flex-1 items-center gap-2">
      {showLabel ? <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{label}</span> : null}
      <input
        type="time"
        value={String(v[key])}
        onChange={(e) => set(key, e.target.value)}
        aria-label={label}
        dir="ltr"
        className="h-10 min-w-0 flex-1 rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none"
      />
    </label>
  );

  return (
    <Shell
      path="/settings/notifications"
      head={<Head title={t.settingsIA.sections.notifications} n={COUNT.notifications} />}
    >
      <div className="flex flex-col gap-4">
        <Section title={a.channels}>
          <ToggleRow title={a.inapp} sub={a.inappSub} on={Boolean(v.inapp)} onChange={() => set('inapp', !v.inapp)} />
          <UnavailableRow title={a.email} sub={a.mailNone} />
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.push}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">
                {perm === 'unsupported' ? t.profile.settings.browser.unsupported : perm === 'denied' ? t.profile.settings.browser.denied : perm === 'granted' ? t.profile.settings.browser.on : a.pushSub}
              </span>
            </span>
            {perm === 'unsupported' ? null : (
              <Switch
                on={perm === 'granted'}
                label={a.push}
                onChange={() => {
                  if (perm === 'granted') {
                    setPerm('default');
                    return;
                  }
                  void askPermission().then((next) => setPerm(next));
                }}
              />
            )}
          </div>
        </Section>

        <Section title={a.types}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.typesSub}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {a.types12.map((label, i) => {
                const k = keys[i];
                const on = types[k] ?? true;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setTypes({ ...types, [k]: !on });
                      say(t.profile.settings.saved);
                    }}
                    className={
                      'h-8 rounded-full px-2 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                      (on ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface2 text-ink2')
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </Section>

        <Section title={a.rhythm}>
          <PillRow title={a.delivery} sub={a.digestSub} value={String(v.rhythm)} options={rhythmOptions} onPick={(k) => set('rhythm', k)} />
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.digestHour}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.digestHourSub}</span>
            </span>
            <div className="flex gap-2">{timeInput('digestHour', a.digestHour, false)}</div>
          </div>
        </Section>

        <Section title={a.quiet}>
          <ToggleRow title={a.quietOn} sub={a.quietOnSub} on={v.quietOn !== false} onChange={() => set('quietOn', v.quietOn === false)} />
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.quiet}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.quietSub}</span>
            </span>
            <div className="flex gap-2">
              {timeInput('quietFrom', a.from)}
              {timeInput('quietTo', a.to)}
            </div>
          </div>
          <PillRow title={a.pause} sub={a.pauseSub} value={String(v.pause)} options={pauseOptions} onPick={pickPause} />
          {v.pause === 'date' ? (
            <div className="flex px-3.5 pb-3">
              <input
                type="date"
                aria-label={a.pauseDateLabel}
                dir="ltr"
                min={new Date().toISOString().slice(0, 10)}
                value={typeof v.pauseUntil === 'string' && v.pauseUntil ? new Date(v.pauseUntil).toLocaleDateString('en-CA') : ''}
                onChange={(e) => setV({ ...v, pauseUntil: e.target.value ? new Date(e.target.value + 'T00:00:00').toISOString() : '' })}
                className="h-11 min-w-0 flex-1 rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none"
              />
            </div>
          ) : null}
          {pausedTo && v.pause !== 'off' ? (
            <p role="status" className="m-0 px-3.5 pb-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
              {fill(a.pausedUntil, { when: new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(pausedTo) })}
            </p>
          ) : null}
        </Section>

        <Section title={a.fixed}>
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.fixed}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.fixedSub}</span>
            </span>
            <Switch on label={a.fixed} onChange={() => say(a.fixedReason)} />
          </div>
          <UnavailableRow title={a.news} sub={a.mailNone} />
          <p className="m-0 border-t border-line px-3.5 py-2.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.local}</p>
        </Section>

        <button
          type="button"
          onClick={() => nav('/settings')}
          className="h-10 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
        >
          {t.settingsIA.title}
        </button>
      </div>
      <Toast text={toast} />
    </Shell>
  );
}

/* T5 · التعلّم — اثنا عشر إعدادًا على /settings/learning.
   الهدف، والتذكير وساعته، والأيام، والكلمات، والوتيرة وفاصلها، والنطق وسرعته، ونوع التمرين، والإملاء،
   والاتجاه، والتشكيل، وإعادة الخطأ. كلها بكبسولة الاختيار وصف المفتاح وصندوق الوقت، ولا عنصر جديد. */
export function SettingsLearning() {
  const { t } = useI18n();
  const a = t.settingsIA.learn;
  const nav = useNavigate();
  const [toast, setToast] = useState('');
  /* إجابات التعريف نفسها، محفوظة في مفتاحها، فما يُعدَّل هنا هو ما تقرأه شاشة التعريف بعد ذلك. */
  const [plan, setPlan] = useStored<{ level?: number; interests?: number[] }>('luxa.onboarding.v1', { level: 0, interests: [] });
  const planLevel = typeof plan.level === 'number' ? plan.level : 0;
  const planInterests = Array.isArray(plan.interests) ? plan.interests : [];
  const setPlanLevel = (i: number) => {
    setPlan({ ...plan, level: i });
    say(t.profile.settings.saved);
  };
  const togglePlanInterest = (i: number) => {
    setPlan({ ...plan, interests: planInterests.includes(i) ? planInterests.filter((x) => x !== i) : [...planInterests, i] });
    say(t.profile.settings.saved);
  };
  const [v, setV] = useStored<Record<string, string | number | boolean>>('luxa-learn-ia', {
    goal: 15,
    reminder: true,
    hour: '19:00',
    words: 10,
    pace: 'normal',
    pron: true,
    speed: 'natural',
    exercise: 'pick',
    spelling: true,
    direction: 'ar2en',
    tashkeel: true,
    retry: true,
  });
  const [days, setDays] = useStored<number[]>('luxa-learn-days', [0, 1, 2, 3, 4, 5, 6]);
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const set = (k: string, val: string | number | boolean) => {
    setV({ ...v, [k]: val });
    say(t.profile.settings.saved);
  };
  /* الفاصل الناتج يتبع الوتيرة: خفيفة ٣ أيام، متوسطة يومان، مكثّفة يوم واحد.
     والعربية تعدّ غير المعدود: واحد، مثنى، جمع ٣–١٠، ثم «يومًا» من ١١. */
  const GAP: Record<string, number> = { light: 3, normal: 2, heavy: 1 };
  const dayWord = (n: number) =>
    n === 1 ? a.dayOne : n === 2 ? a.dayTwo : n <= 10 ? fill(a.dayMany, { n }) : fill(a.dayPlus, { n });

  return (
    <Shell
      path="/settings/learning"
      head={<Head title={t.settingsIA.sections.learning} n={COUNT.learning} />}
    >
      <div className="flex flex-col gap-4">
        <Section title={a.planTitle}>
          <PillRow
            title={a.planLevel}
            sub={a.planLevelSub}
            value={String(planLevel)}
            options={t.onboarding.levels.map((label, i) => ({ key: String(i), label }))}
            onPick={(k) => setPlanLevel(Number(k))}
          />
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span className="text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">{a.planInterests}</span>
            <div className="flex flex-wrap gap-1.5">
              {t.onboarding.interests.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={planInterests.includes(i)}
                  onClick={() => togglePlanInterest(i)}
                  className={
                    'rounded-full border px-3 py-1.5 text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' +
                    (planInterests.includes(i) ? 'border-transparent bg-goldgrad text-goldInk' : 'border-line bg-surface2 text-ink2')
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.planInterestsSub}</p>
          </div>
          <p className="m-0 px-3.5 pb-3 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.planNote}</p>
        </Section>

        <Section title={a.goal}>
          <PillRow
            title={a.goal}
            sub={a.goalSub}
            value={String(v.goal)}
            options={[10, 15, 20, 30, 45].map((n) => ({ key: String(n), label: fill(a.min, { n }) }))}
            onPick={(k) => set('goal', Number(k))}
          />
          <ToggleRow
            title={a.reminder}
            sub={a.reminderSub}
            on={Boolean(v.reminder)}
            onChange={() => {
              /* The browser's own permission is asked once, at the moment the reminder is turned on. */
              if (!v.reminder && permissionState() === 'default') void askPermission();
              set('reminder', !v.reminder);
            }}
          />
          <p className="m-0 px-3.5 pb-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.reminderNote}</p>
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span className="min-w-0 flex-1 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{a.hour}</span>
            <input
              type="time"
              value={String(v.hour)}
              onChange={(e) => set('hour', e.target.value)}
              aria-label={a.hour}
              dir="ltr"
              className="h-10 w-[140px] flex-none rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none"
            />
          </div>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.days}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.daysSub}</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {a.week.map((label, i) => {
                const on = days.includes(i);
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setDays(on ? days.filter((d) => d !== i) : [...days, i].sort());
                      say(t.profile.settings.saved);
                    }}
                    className={
                      'h-8 rounded-full px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                      (on ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface2 text-ink2')
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </Section>

        <Section title={a.words}>
          <PillRow
            title={a.words}
            sub={a.wordsSub}
            value={String(v.words)}
            options={[5, 10, 15, 20].map((n) => ({ key: String(n), label: fill(a.word, { n }) }))}
            onPick={(k) => set('words', Number(k))}
          />
          <PillRow
            title={a.pace}
            sub={a.paceSub}
            value={String(v.pace)}
            options={[
              { key: 'light', label: a.light },
              { key: 'normal', label: a.normal },
              { key: 'heavy', label: a.heavy },
            ]}
            onPick={(k) => set('pace', k)}
          />
          <p className="m-0 px-3.5 pb-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">{fill(a.interval, { v: dayWord(GAP[String(v.pace)] ?? 2) })}</p>
        </Section>

        <Section title={a.pronSec}>
          <ToggleRow title={a.pron} sub={a.pronSub} on={Boolean(v.pron)} onChange={() => set('pron', !v.pron)} />
          <PillRow
            title={a.speedT}
            sub={a.speedSub}
            value={String(v.speed)}
            options={[
              { key: 'slow', label: a.slow },
              { key: 'natural', label: a.natural },
              { key: 'fast', label: a.fast },
            ]}
            onPick={(k) => set('speed', k)}
          />
        </Section>

        <Section title={a.exercise}>
          <PillRow
            title={a.exercise}
            sub={a.exerciseSub}
            value={String(v.exercise)}
            options={[
              { key: 'pick', label: a.pick },
              { key: 'write', label: a.write },
              { key: 'listen', label: a.listen },
              { key: 'cards', label: a.cards },
            ]}
            cols={2}
            onPick={(k) => set('exercise', k)}
          />
        </Section>

        <Section title={a.direction}>
          <PillRow
            title={a.direction}
            sub={a.directionSub}
            value={String(v.direction)}
            options={[
              { key: 'ar2en', label: a.ar2en },
              { key: 'en2ar', label: a.en2ar },
              { key: 'mix', label: a.mix },
            ]}
            onPick={(k) => set('direction', k)}
          />
          <ToggleRow title={a.spelling} sub={a.spellingSub} on={Boolean(v.spelling)} onChange={() => set('spelling', !v.spelling)} />
          <ToggleRow title={a.tashkeel} sub={a.tashkeelSub} on={Boolean(v.tashkeel)} onChange={() => set('tashkeel', !v.tashkeel)} />
          <ToggleRow title={a.retry} sub={a.retrySub} on={Boolean(v.retry)} onChange={() => set('retry', !v.retry)} />
          <p className="m-0 border-t border-line px-3.5 py-2.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.local}</p>
        </Section>

        <button
          type="button"
          onClick={() => nav('/settings')}
          className="h-10 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
        >
          {t.settingsIA.title}
        </button>
      </div>
      <Toast text={toast} />
    </Shell>
  );
}

/* T6 · المجتمع والعضويات — أربعة إعدادات على /settings/community.
   مجتمعاتي وأدواري منها، وإشعارات كل مجتمع على حدة، وسجل بلاغاتي. الأسماء تأتي من قائمة الانضمام
   الحقيقية في المتجر، والدور الوحيد الموجود في المنتج اليوم هو «عضو»، فالسطر يقول ذلك بلا اختلاق. */
export function SettingsCommunity() {
  const { t } = useI18n();
  const a = t.settingsIA.comm;
  const nav = useNavigate();
  const { s: store } = useStore();
  const [toast, setToast] = useState('');
  const [prefs, setPrefs] = useStored<Record<string, string>>('luxa-community-notif', {});
  const joined = store.joined ?? [];
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const options = [
    { key: 'all', label: a.all },
    { key: 'mentions', label: a.mentions },
    { key: 'none', label: a.none },
  ];

  return (
    <Shell
      path="/settings/community"
      head={<Head title={t.settingsIA.sections.community} n={COUNT.community} />}
    >
      <div className="flex flex-col gap-4">
        <Section title={a.mine}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.mineSub}</span>
            {joined.length === 0 ? <span className="text-[calc(11px*var(--ui-scale,1))] text-ink2">{a.empty}</span> : null}
            {joined.map((id) => {
              const name = communityName(t, id);
              return (
              <div key={id} className="flex flex-col gap-2 rounded-[10px] border border-line bg-surface2 px-3 py-2.5">
                <span className="flex items-baseline justify-between gap-2">
                  <b className="min-w-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold leading-[1.4] text-ink">{name}</b>
                  <span className="flex-none text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3">{fill(a.role, { r: a.member })}</span>
                </span>
                <div className="flex gap-1.5">
                  {options.map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      aria-pressed={(prefs[id] ?? 'all') === o.key}
                      onClick={() => {
                        setPrefs({ ...prefs, [id]: o.key });
                        say(t.profile.settings.saved);
                      }}
                      className={
                        'h-8 flex-1 rounded-full text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
                        ((prefs[id] ?? 'all') === o.key ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface text-ink2')
                      }
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
              );
            })}
            <button
              type="button"
              onClick={() => nav('/communities')}
              className="h-9 rounded-[10px] border border-gold/45 bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright"
            >
              {a.browse}
            </button>
          </div>
        </Section>

        <Section title={a.reports}>
          <div className="flex flex-col gap-1 px-3.5 py-3">
            <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.reports}</b>
            <span className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.reportsSub}</span>
            <span className="mt-1 text-[calc(11px*var(--ui-scale,1))] text-ink2">{a.reportsEmpty}</span>
          </div>
          <p className="m-0 border-t border-line px-3.5 py-2.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.local}</p>
        </Section>

        <button
          type="button"
          onClick={() => nav('/settings')}
          className="h-10 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
        >
          {t.settingsIA.title}
        </button>
      </div>
      <Toast text={toast} />
    </Shell>
  );
}

/* ألوان عيّنات السمة: نفس خريطة الشاشة القديمة. */
const THEME_SWATCH: Record<string, string> = {
  auto: 'linear-gradient(90deg,#111 0 50%,#f5efe2 50% 100%)',
  dark: '#111114',
  light: '#f7f2e6',
  turquoise: '#40e0d0',
  amoled: '#000000',
  contrast: '#ffffff',
  warm: '#f3e6cf',
  sepia: '#c4905c',
  midnight: '#0e1630',
  softgreen: '#8cc896',
  rose: '#e880a0',
  grayscale: '#c8c8c8',
};

/* T7 · المظهر واللغة والوصول — سبعة إعدادات على /settings/appearance.
   منتقي السمة منقول بترميزه من الشاشة القديمة (العيّنة والاسم والوصف وعلامة الصح)، واللغة تفتح نفس نافذة
   اللغات، والباقي كبسولات وصفوف مفاتيح وصندوق اختيار. */
export function SettingsAppearance() {
  const { t, lang, setLang } = useI18n();
  const a = t.settingsIA.appear;
  const nav = useNavigate();
  const { choice: themeChoice, setTheme } = useTheme();
  const [themeOpen, setThemeOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [v, setV] = useStored<Record<string, string | boolean>>('luxa-appearance-ia', {
    size: 'normal',
    motion: false,
    tz: 'Africa/Cairo',
    week: 'sun',
  });
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const set = (k: string, val: string | boolean) => {
    setV({ ...v, [k]: val });
    say(t.profile.settings.saved);
  };
  const highContrast = themeChoice === 'contrast';
  const zones = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : [String(v.tz)];

  return (
    <Shell
      path="/settings/appearance"
      head={<Head title={t.settingsIA.sections.appearance} n={COUNT.appearance} />}
    >
      <div className="flex flex-col gap-4">
        <Section title="">
          <div className="flex flex-col gap-2 px-3.5 py-3">
            {/* صف واحد: الاسم «السمة» على اليمين والقيمة الحالية على الشمال — مش صفّين بيتقروا كخيارين */}
            <button
              type="button"
              data-theme-current={themeChoice}
              aria-expanded={themeOpen}
              onClick={() => setThemeOpen((x) => !x)}
              className={
                'flex w-full items-center gap-2.5 rounded-[10px] border px-2.5 py-2 text-start ' +
                (themeOpen ? 'border-gold/45 bg-gold/[0.06]' : 'border-line bg-surface2')
              }
            >
              <span aria-hidden="true" className="h-5 w-5 flex-none rounded-full border border-line" style={{ background: THEME_SWATCH[themeChoice] }} />
              <b className="min-w-0 flex-1 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{a.theme}</b>
              <span className="flex-none text-[calc(11px*var(--ui-scale,1))] text-ink3">{t.themeModes[themeChoice]}</span>
              <span className={'flex-none text-ink3 transition-transform ' + (themeOpen ? 'rotate-180' : '')}>
                <Icon name="chevron" size={13} />
              </span>
            </button>
            {themeOpen ? (
              <div className="flex max-h-[52vh] flex-col gap-1.5 overflow-y-auto">
                {THEME_GROUPS.map((group, gi) => (
                  <div key={gi} className="flex flex-col gap-[3px]">
                    <span className="px-1 pb-0.5 pt-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
                      {gi === 0 ? t.themeGroups.base : t.themeGroups.more}
                    </span>
                    {group.map((mode) => {
                  const active = themeChoice === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      data-theme-mode={mode}
                      onClick={() => {
                        setTheme(mode);
                        say(t.profile.settings.saved);
                        setThemeOpen(false);
                      }}
                      className={
                        'flex w-full items-center gap-2 rounded-[9px] border px-2.5 py-1 text-start ' +
                        (active ? 'border-gold bg-gold/10' : 'border-line bg-surface2')
                      }
                    >
                      <span aria-hidden="true" className="h-4 w-4 flex-none rounded-full border border-line" style={{ background: THEME_SWATCH[mode] }} />
                      <b className={'flex-none text-[calc(11.5px*var(--ui-scale,1))] font-bold ' + (active ? 'text-goldBright' : 'text-ink')}>{t.themeModes[mode]}</b>
                      <span className="min-w-0 flex-1 text-[calc(10px*var(--ui-scale,1))] leading-[1.5] text-ink3">{t.themeModes[(mode + 'Sub') as keyof typeof t.themeModes]}</span>
                      <span className={'flex-none ' + (active ? 'text-goldBright' : 'text-transparent')} aria-hidden={!active}>
                        <Icon name="check" size={13} />
                      </span>
                    </button>
                  );
                    })}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
          <PillRow
            title={a.reading}
            sub={a.readingSub}
            value={String(v.size)}
            options={[
              { key: 'small', label: a.small },
              { key: 'normal', label: a.normal },
              { key: 'large', label: a.large },
            ]}
            onPick={(k) => set('size', k)}
          />
          <ToggleRow title={a.motion} sub={a.motionSub} on={Boolean(v.motion)} onChange={() => set('motion', !v.motion)} />
          <ToggleRow
            title={a.contrast}
            sub={a.contrastSub}
            on={highContrast}
            onChange={() => {
              setTheme(highContrast ? 'dark' : 'contrast');
              say(t.profile.settings.saved);
            }}
          />
        </Section>

        <Section title={a.langTime}>
          <button type="button" onClick={() => setLangOpen(true)} className="flex w-full items-center gap-3 px-3.5 py-3 text-start">
            <span className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.lang}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.langSub}</span>
            </span>
            <span className="flex-none text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright">{LANGS.find((x) => x.code === lang)?.native}</span>
            <span className="flex-none text-ink3">
              <Icon name="chevron" size={13} />
            </span>
          </button>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.tz}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.tzSub}</span>
            </span>
            <span className="relative flex items-center">
              <select
                value={String(v.tz)}
                onChange={(e) => set('tz', e.target.value)}
                aria-label={a.tz}
                dir="ltr"
                className="h-10 w-full appearance-none rounded-[10px] border border-line bg-surface2 px-3 pl-9 pr-3 text-sm2 text-ink outline-none"
              >
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute left-3 text-ink2" aria-hidden="true" style={{ transform: 'rotate(90deg)' }}>
                <Icon name="chevron" size={13} />
              </span>
            </span>
          </div>
          <PillRow
            title={a.week}
            sub={a.weekSub}
            value={String(v.week)}
            options={[
              { key: 'sat', label: a.sat },
              { key: 'sun', label: a.sun },
              { key: 'mon', label: a.mon },
            ]}
            onPick={(k) => set('week', k)}
          />
          <p className="m-0 border-t border-line px-3.5 py-2.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.local}</p>
        </Section>

        <button
          type="button"
          onClick={() => nav('/settings')}
          className="h-10 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
        >
          {t.settingsIA.title}
        </button>
      </div>
      <Toast text={toast} />
      <LangDialog
        open={langOpen}
        value={lang}
        onClose={() => setLangOpen(false)}
        onPick={(code) => {
          setLang(code as typeof lang);
          setLangOpen(false);
        }}
      />
    </Shell>
  );
}

/* T8 · الاشتراك والفواتير — سبعة إعدادات على /settings/billing.
   الخطة والتجديد وطريقة الدفع وبيانات الفاتورة والعملة والفواتير والإلغاء. الخطة والتجديد يُقرآن من المتجر
   (plan وplanSince)، وإدارة الدفع والإلغاء يفتحان شاشة الاشتراك القائمة، وبيانات الفاتورة والعملة محفوظة
   على المتصفح والشاشة تقول ذلك. */
export function SettingsBilling() {
  const { t, lang } = useI18n();
  const a = t.settingsIA.bill;
  const nav = useNavigate();
  const { s: store, cancelPlus } = useStore();
  const [toast, setToast] = useState('');
  const [askCancel, setAskCancel] = useState(false);
  /* «عرض الخطط» كان بيحوّل على /subscription، وده عنوان بقى يوجّه على نفس صفحة الفواتير، فالضغط مكانش
     بيعمل حاجة. دلوقتي بيفتح قائمة الخطط هنا: اسم كل مدة ومزاياها، والسعر «—» لحد ما صاحبه يحدده. */
  const [plansOpen, setPlansOpen] = useState(false);
  const plansTrap = useFocusTrap(plansOpen, () => setPlansOpen(false));
  const [prices] = usePrices();
  const [limits] = useLimits();
  const sb = t.subscription;
  const TERMS: { id: PlanId; months: 'perMonth' | 'perTwoMonths' | 'perYear' }[] = [
    { id: 'm1', months: 'perMonth' },
    { id: 'm2', months: 'perTwoMonths' },
    { id: 'y1', months: 'perYear' },
  ];
  const [v, setV] = useStored<Record<string, string | boolean>>('luxa-billing-ia', {
    renew: true,
    name: '',
    address: '',
    tax: '',
    currency: 'EGP',
  });
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const set = (k: string, val: string | boolean) => {
    setV({ ...v, [k]: val });
    say(t.profile.settings.saved);
  };
  /* اسم الباقة كما يعرفه المنتج: الأساسية وPlus وباقة الأطفال. */
  const PLAN_NAME: Record<string, string> = { free: a.planFree, plus: a.planPro, teen: a.planKids };
  /* تاريخ التجديد: سنة من بداية الاشتراك، وإلا فسنة من اليوم. */
  /* no subscription means no renewal date to show, so the date is only computed for a paid plan */
  /* One value decides both the badge and the renewal rows: a store with no plan (or an odd one) is the basic
     plan everywhere, so the screen can never say «الأساسية» and offer a renewal at the same time. */
  const plan = store.plan ?? 'free';
  const subscribed = plan === 'plus' || plan === 'teen';
  const base = store.planSince ? new Date(store.planSince) : new Date();
  const renewAt = new Date(base.getFullYear() + 1, base.getMonth(), base.getDate());
  const renewLabel = new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(renewAt);
  const field = (key: string, label: string) => (
    <label className="flex flex-col gap-1">
      <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{label}</span>
      <input
        value={String(v[key])}
        onChange={(e) => set(key, e.target.value)}
        aria-label={label}
        placeholder={label}
        className="h-10 w-full rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3"
      />
    </label>
  );

  return (
    <Shell
      path="/settings/billing"
      head={<Head title={t.settingsIA.sections.billing} n={COUNT.billing} />}
    >
      <div className="flex flex-col gap-4">
        <Section title={a.plan}>
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.plan}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.planSub}</span>
            </span>
            <span className="flex-none rounded-full border border-gold/45 bg-surface2 px-3 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-goldBright">
              {PLAN_NAME[plan] ?? PLAN_NAME.free}
            </span>
          </div>
          {subscribed ? (
            <>
              <div className="flex items-center gap-3 px-3.5 py-3">
                <span className="min-w-0 flex-1">
                  <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.renew}</b>
                  <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">
                    {v.renew ? fill(a.renewOn, { d: renewLabel }) : a.renewOff}
                  </span>
                </span>
                <Switch on={Boolean(v.renew)} label={a.renew} onChange={() => set('renew', !v.renew)} />
              </div>
              <LinkRow icon="grad" title={a.pay} sub={a.paySub} onClick={() => nav('/subscription')} />
            </>
          ) : (
            <div className="flex items-center gap-3 border-t border-line px-3.5 py-3">
              <span className="min-w-0 flex-1">
                <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.noSub}</b>
                <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.noSubSub}</span>
              </span>
              <button
                type="button"
                onClick={() => setPlansOpen(true)}
                className="h-9 flex-none rounded-full border border-gold/45 bg-surface2 px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
              >
                {a.seePlans}
              </button>
            </div>
          )}
          {subscribed ? (
            askCancel ? (
              <div className="flex items-center gap-2 border-t border-line px-3.5 py-3">
                <span className="min-w-0 flex-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink2">{a.cancelAsk}</span>
                <button
                  type="button"
                  onClick={() => {
                    cancelPlus();
                    setAskCancel(false);
                    say(a.cancelled);
                  }}
                  className="h-9 flex-none rounded-full border border-danger/50 bg-surface2 px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-danger"
                >
                  {a.cancelYes}
                </button>
                <button
                  type="button"
                  onClick={() => setAskCancel(false)}
                  className="h-9 flex-none rounded-full border border-line bg-surface2 px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2"
                >
                  {a.cancelNo}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAskCancel(true)}
                className="flex w-full items-center gap-3 border-t border-line px-3.5 py-3 text-start"
              >
                <span className="min-w-0 flex-1">
                  <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.cancel}</b>
                  <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.cancelSub}</span>
                </span>
              </button>
            )
          ) : null}
        </Section>

        <Section title={a.invoiceData}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.invoiceData}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.invoiceSub}</span>
            </span>
            {field('name', a.name)}
            {field('address', a.address)}
            {field('tax', a.tax)}
          </div>
          <PillRow
            title={a.currency}
            sub={a.currencySub}
            value={String(v.currency)}
            options={[
              { key: 'EGP', label: a.curEGP },
              { key: 'USD', label: a.curUSD },
              { key: 'SAR', label: a.curSAR },
            ]}
            onPick={(k) => set('currency', k)}
          />
        </Section>

        <Section title={a.invoices}>
          <LinkRow icon="download" title={a.invoices} sub={a.invoicesSub} onClick={() => nav('/settings/billing/invoices')} />
          <p className="m-0 border-t border-line px-3.5 py-2.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.local}</p>
        </Section>

        <button
          type="button"
          onClick={() => nav('/settings')}
          className="h-10 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
        >
          {t.settingsIA.title}
        </button>
      </div>

      {plansOpen ? (
        <div ref={plansTrap} className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-4" role="dialog" aria-modal="true" aria-label={a.seePlans}>
          <div className="flex max-h-[82vh] w-full max-w-[380px] flex-col overflow-hidden rounded-[14px] border border-gold/35 bg-surface shadow-pop">
            <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
              <h2 className="m-0 text-base2 font-bold text-ink">{a.seePlans}</h2>
              <button type="button" onClick={() => setPlansOpen(false)} className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                {a.cancelNo}
              </button>
            </div>
            <div className="flex flex-col gap-2 overflow-y-auto p-3">
              {TERMS.map((x) => {
                const price = prices[x.id];
                const off = discountOf(price, prices.m1, monthsOf(x.id));
                return (
                  <div key={x.id} className={'relative flex flex-col gap-1.5 rounded-[12px] border p-3 ' + (x.id === 'y1' ? 'border-gold/60 bg-surface2 pt-4' : 'border-line bg-surface2')}>
                    <span className="flex items-baseline justify-between gap-2">
                      <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{sb[x.months]}</b>
                      <span className="flex items-baseline gap-1">
                        <b className="font-en text-[calc(18px*var(--ui-scale,1))] font-bold leading-none text-ink">{price === null ? '—' : priceText(price)}</b>
                        {price === null ? null : <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{sb.currency}</span>}
                      </span>
                    </span>
                    {price === null ? (
                      <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{sb.priceUnset}</span>
                    ) : off === null ? null : (
                      <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright">{sb.off.replace('{n}', num(off, lang))}</span>
                    )}
                    <ul className="m-0 flex list-none flex-col gap-1 p-0">
                      {LIMIT_KEYS.map((k) => (
                        <li key={k} className="flex items-center justify-between gap-2 text-[calc(10px*var(--ui-scale,1))] leading-[1.8]">
                          <span className="text-ink3">{sb.limitRows[k]}</span>
                          <b className="font-en text-ink2">{limits[x.id][k] === null ? sb.noLimit : String(limits[x.id][k])}</b>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
              <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{sb.pricesNote}</p>
              <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{sb.limitsServer}</p>
            </div>
          </div>
        </div>
      ) : null}
      <Toast text={toast} />
    </Shell>
  );
}

/* T9 · بياناتك — سبعة إعدادات على /settings/data.
   نسخة كاملة تُنزّل من بيانات الجهاز، وحذف سجل التعلّم وحذف ما كُتب في المجتمع (فعلان حقيقيان في المتجر)،
   ومسح سجل البحث، وسياسة الاحتفاظ، وسجل الطلبات. كل حذف يمرّ بنافذة تأكيد. */
export function SettingsData() {
  const { t, lang } = useI18n();
  const a = t.settingsIA.data2;
  const nav = useNavigate();
  const { s: store, clearLearning, clearPosts, clearMessages, clearSearches } = useStore();
  const [toast, setToast] = useState('');
  const [state, setState] = useState<'idle' | 'preparing' | 'ready' | 'failed'>('idle');
  const [ask, setAsk] = useState<null | 'learn' | 'posts' | 'messages' | 'search'>(null);
  const trap = useFocusTrap(ask !== null, () => setAsk(null));
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const status = state === 'preparing' ? a.preparing : state === 'ready' ? a.ready : state === 'failed' ? a.failed : a.idle;
  const download = () => {
    setState('preparing');
    window.setTimeout(() => {
      try {
        const url = URL.createObjectURL(
          /* the export walks the same prefix the deletion does: every key this app wrote, not the store alone */
          new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), store, keys: luxaSnapshot() }, null, 2)], { type: 'application/json' }),
        );
        const el = document.createElement('a');
        el.href = url;
        el.download = 'luxa-data.json';
        el.click();
        URL.revokeObjectURL(url);
        setState('ready');
      } catch {
        setState('failed');
      }
    }, 400);
  };
  const runAsk = () => {
    if (ask === 'learn') clearLearning();
    if (ask === 'posts') clearPosts();
    if (ask === 'messages') clearMessages();
    if (ask === 'search') clearSearches();
    setAsk(null);
    say(t.profile.settings.saved);
  };
  const dangerRow = (key: 'learn' | 'posts' | 'messages', title: string, sub: string, use: string) => (
    <div className="flex items-center gap-3 px-3.5 py-3">
      <span className="min-w-0 flex-1">
        <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{title}</b>
        <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{sub}</span>
        <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.useLabel} {use}</span>
      </span>
      <button
        type="button"
        aria-label={a.clear + ': ' + title}
        onClick={() => setAsk(key)}
        className="h-9 flex-none rounded-full border border-danger/45 bg-surface2 px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-danger"
      >
        {a.clear}
      </button>
    </div>
  );

  return (
    <Shell
      path="/settings/data"
      head={<Head title={t.settingsIA.sections.data} n={COUNT.data} />}
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 px-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink2">{a.intro}</p>
        <Section title={a.download}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.download}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.downloadSub}</span>
            </span>
            <button
              type="button"
              onClick={download}
              disabled={state === 'preparing'}
              className="h-10 w-full rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn disabled:opacity-70"
            >
              {state === 'preparing' ? a.preparing : a.start}
            </button>
            <span className={'text-[calc(10.5px*var(--ui-scale,1))] ' + (state === 'failed' ? 'text-danger' : 'text-ink3')}>{status}</span>
          </div>
          {dangerRow('learn', a.learn, a.learnSub, a.learnUse)}
          {dangerRow('posts', a.posts, a.postsSub, a.postsUse)}
          {dangerRow('messages', a.messages, a.messagesSub, a.messagesUse)}
        </Section>

        <Section title={a.search}>
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.search}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{(store.recentSearches?.length ?? 0) === 0 ? a.searchSubNone : fill(a.searchSub, { n: num(store.recentSearches?.length ?? 0, lang) })} {a.useLabel} {a.searchUse}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                if (!store.recentSearches?.length) {
                  say(a.searchNone);
                  return;
                }
                setAsk('search');
              }}
              className="h-9 flex-none rounded-full border border-line bg-surface2 px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
            >
              {a.searchClear}
            </button>
          </div>
        </Section>

        <Section title={a.keep}>
          <LinkRow icon="eyeOff" title={a.keep} sub={a.keepSub} onClick={() => nav('/privacy')} />
          <LinkRow icon="download" title={a.orders} sub={a.ordersSub} onClick={() => nav('/settings/billing/invoices')} />
        </Section>

        <button
          type="button"
          onClick={() => nav('/settings')}
          className="h-10 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
        >
          {t.settingsIA.title}
        </button>
      </div>
      <Toast text={toast} />
      {ask ? (
        <div ref={trap} className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-5" role="dialog" aria-modal="true" aria-label={a.confirmTitle}>
          <div className="w-full max-w-[360px] rounded-[14px] border border-line bg-surface p-4 shadow-pop">
            <h2 className="m-0 text-base2 font-bold text-ink">{a.confirmTitle}</h2>
            <p className="m-0 mt-2 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{a.confirmBody}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={runAsk} className="h-10 flex-1 rounded-[10px] border border-danger/45 bg-surface2 text-sm2 font-semibold text-danger">
                {a.clear}
              </button>
              <button type="button" onClick={() => setAsk(null)} className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2">
                {a.cancel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </Shell>
  );
}

/* T10 · الحماية العائلية — خمسة إعدادات على /settings/family.
   رمز الولي، والأقسام المقفلة، وحدود الوقت، ومستوى المحتوى، وسجل المحاولات. نفس مفردات الشاشات القائمة:
   صندوق إدخال، كبسولات، وسطر ملاحظة. الاختيارات محفوظة على المتصفح والشاشة تقولها. */
export function SettingsFamily() {
  const { t } = useI18n();
  const a = t.settingsIA.fam;
  const nav = useNavigate();
  const [toast, setToast] = useState('');
  const [pin, setPin] = useStored('luxa-parent-pin', '');
  const [typed, setTyped] = useState('');
  const [pinEditing, setPinEditing] = useState(false);
  const commitPin = () => {
    if (typed.length < 4) return;
    setPin(typed);
    setTyped('');
    setPinEditing(false);
    say(a.pinSet);
  };
  const [locked, setLocked] = useStored<number[]>('luxa-locked-sections', [0, 1, 2]);
  const [v, setV] = useStored<Record<string, number | string>>('luxa-family-ia', { time: 30, level: 'kid' });
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const set = (k: string, val: number | string) => {
    setV({ ...v, [k]: val });
    say(t.profile.settings.saved);
  };

  return (
    <Shell
      path="/settings/family"
      head={<Head title={t.settingsIA.sections.family} n={COUNT.family} />}
    >
      <div className="flex flex-col gap-4">
        <Section title={a.pin}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.pin}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.pinSub}</span>
            </span>
            <div className="flex gap-2">
              {!pinEditing ? (
                <button
                  type="button"
                  onClick={() => setPinEditing(true)}
                  className="h-10 w-full rounded-[10px] border border-gold/45 bg-surface2 px-3.5 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright"
                >
                  {a.set}
                </button>
              ) : (
                <>
                  <input
                    autoFocus
                    value={typed}
                    onChange={(e) => setTyped(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitPin();
                    }}
                    onBlur={commitPin}
                    inputMode="numeric"
                    aria-label={a.pin}
                    placeholder="••••"
                    dir="ltr"
                    className="h-10 min-w-0 flex-1 rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3 focus:border-gold/60"
                  />
                  <button
                    type="button"
                    disabled={typed.length < 4}
                    onClick={commitPin}
                    className="h-10 flex-none rounded-[10px] border border-gold/45 bg-surface2 px-3.5 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright disabled:cursor-not-allowed disabled:border-line disabled:bg-surface3 disabled:text-ink3"
                  >
                    {a.pinSave}
                  </button>
                </>
              )}
            </div>
            <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{pin ? a.pinSet : a.pinNone}</span>
          </div>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.sections}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.sectionsSub}</span>
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {a.locked.map((label, i) => {
                const on = locked.includes(i);
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setLocked(on ? locked.filter((x) => x !== i) : [...locked, i].sort());
                      say(t.profile.settings.saved);
                    }}
                    className={
                      'h-8 rounded-full text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                      (on ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface2 text-ink2')
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </Section>

        <Section title={a.time}>
          <PillRow
            title={a.time}
            sub={a.timeSub}
            value={String(v.time)}
            options={[15, 30, 45, 60].map((n) => ({ key: String(n), label: fill(a.min, { n }) }))}
            onPick={(k) => set('time', Number(k))}
          />
          <PillRow
            title={a.level}
            sub={a.levelSub}
            value={String(v.level)}
            options={[
              { key: 'kid', label: a.kid },
              { key: 'teen', label: a.teen },
              { key: 'all', label: a.all },
            ]}
            onPick={(k) => set('level', k)}
          />
        </Section>

        <Section title={a.log}>
          <div className="flex flex-col gap-1 px-3.5 py-3">
            <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.log}</b>
            <span className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.logSub}</span>
            <span className="mt-1 text-[calc(11px*var(--ui-scale,1))] text-ink2">{a.logEmpty}</span>
          </div>
          <p className="m-0 border-t border-line px-3.5 py-2.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.local}</p>
        </Section>

        <Section title={a.dataTitle}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{a.dataCollectedTitle}</b>
            <ul className="m-0 flex list-disc flex-col gap-1 ps-4 text-[calc(11px*var(--ui-scale,1))] leading-[1.85] text-ink2">
              {a.dataCollected.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </div>
          <div className="flex flex-col gap-2 border-t border-line px-3.5 py-3">
            <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{a.dataDeletedTitle}</b>
            <ul className="m-0 flex list-disc flex-col gap-1 ps-4 text-[calc(11px*var(--ui-scale,1))] leading-[1.85] text-ink2">
              {a.dataDeleted.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </div>
          <p className="m-0 border-t border-line px-3.5 py-2.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.dataNote}</p>
          <button
            type="button"
            onClick={() => nav('/settings/data')}
            className="min-h-[44px] w-full border-t border-line px-3.5 py-3 text-start text-[calc(12px*var(--ui-scale,1))] font-semibold text-goldBright"
          >
            {a.dataLink}
          </button>
        </Section>

        <button
          type="button"
          onClick={() => nav('/settings')}
          className="h-10 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
        >
          {t.settingsIA.title}
        </button>
      </div>
      <Toast text={toast} />
    </Shell>
  );
}

/* T11 · منطقة الخطر — إعداد واحد على /settings/danger.
   حذف الحساب في ثلاث خطوات، بنافذة استرداد ١٤ يومًا، وما يبقى بعد الحذف مكتوبًا. الخطوة الأخيرة لا تُنفّذ
   أي حذف من هذه الشاشة: تُسجّل الطلب وتقول مدة الاسترداد. */
export function SettingsDanger() {
  const { t } = useI18n();
  const a = t.settingsIA.danger2;
  const nav = useNavigate();
  const { requestDelete } = useStore();
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [word, setWord] = useState('');
  const trap = useFocusTrap(step > 0, () => {
    setStep(0);
    setWord('');
  });
  return (
    <Shell
      path="/settings/danger"
      head={<Head title={t.settingsIA.sections.danger} n={COUNT.danger} />}
    >
      <div className="flex flex-col gap-4">
        <Section title={a.title}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{a.title}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.sub}</span>
            </span>
            {[
              { h: a.step1, b: a.step1Body },
              { h: a.step2, b: a.step2Body },
              { h: a.step3, b: a.step3Body },
            ].map((row) => (
              <span key={row.h} className="rounded-[10px] border border-line bg-surface2 px-3 py-2">
                <b className="block text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{row.h}</b>
                <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{row.b}</span>
              </span>
            ))}
            <button
              type="button"
              onClick={() => nav('/settings/data')}
              className="min-h-[44px] w-full rounded-[10px] border border-line bg-surface2 px-3 py-1.5 text-start"
            >
              <b className="block text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{a.dlFirst}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{a.dlFirstSub}</span>
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="mt-1 h-10 w-full rounded-[10px] border border-danger/45 bg-surface2 text-sm2 font-bold text-danger"
            >
              {a.start}
            </button>
          </div>
          <p className="m-0 border-t border-line px-3.5 py-2.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{a.kept}</p>
        </Section>

        <button
          type="button"
          onClick={() => nav('/settings')}
          className="h-10 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
        >
          {t.settingsIA.title}
        </button>
      </div>
      {step > 0 ? (
        <div ref={trap} className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-5" role="dialog" aria-modal="true" aria-label={a.title}>
          <div className="w-full max-w-[360px] rounded-[14px] border border-line bg-surface p-4 shadow-pop">
            <h2 className="m-0 text-base2 font-bold text-ink">{step === 1 ? a.step1 : step === 2 ? a.step2 : a.step3}</h2>
            <p className="m-0 mt-2 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{step === 1 ? a.step1Body : step === 2 ? a.step2Body : a.step3Body}</p>
            {step === 2 ? (
              <input
                value={word}
                onChange={(e) => setWord(e.target.value)}
                aria-label={a.ask}
                placeholder={a.ask}
                className="mt-2.5 h-10 w-full rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3"
              />
            ) : null}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={step === 2 && word.trim() !== a.word}
                onClick={() => {
                  if (step < 2) {
                    setStep((step + 1) as 1 | 2);
                    return;
                  }
                  /* the request is written, the account signs out, and the restore bar carries it back:
                     nothing says it worked until it has */
                  requestDelete();
                  setStep(0);
                  setWord('');
                  nav('/', { replace: true });
                }}
                className="h-10 flex-1 rounded-[10px] border border-danger/45 bg-surface2 text-sm2 font-semibold text-danger disabled:cursor-not-allowed disabled:border-line disabled:text-ink3"
              >
                {step === 2 ? a.confirm : a.start}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep(0);
                  setWord('');
                }}
                className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
              >
                {a.cancel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </Shell>
  );
}

/* T8 · صفحة الفواتير — /settings/billing/invoices.
   كل طلب في المتجر صار سطرًا: رقمه وتاريخه ومبلغه وحالته. لا صفوف مُختلقة: القائمة من `store.orders` وحدها. */
export function SettingsInvoices() {
  const { t, lang } = useI18n();
  const a = t.settingsIA.inv;
  const d = t.orders;
  const nav = useNavigate();
  const { s: store } = useStore();
  const status: Record<string, string> = { review: d.status_review, paid: d.status_active, canceled: d.status_canceled };
  const when = (iso: string) => new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(new Date(iso));
  return (
    <Shell
      path="/settings/billing/invoices"
      head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.25] text-ink">{a.title}</h1>}
    >
      <div className="flex flex-col gap-4">
        <Section title={a.title}>
          {store.orders.length === 0 ? (
            <div className="flex flex-col gap-1 px-3.5 py-3">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{a.sub}</span>
              <span className="mt-1 text-[calc(11px*var(--ui-scale,1))] text-ink2">{a.empty}</span>
            </div>
          ) : (
            store.orders.map((o) => (
              <div key={o.id} className="flex items-center gap-3 px-3.5 py-3">
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{o.term}</b>
                  <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] text-ink3">
                    <span dir="ltr">{o.id}</span> · {when(o.at)}
                  </span>
                </span>
                <span className="flex-none text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldBright">{o.total}</span>
                <span className="flex-none rounded-full border border-line px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
                  {status[o.status] ?? o.status}
                </span>
              </div>
            ))
          )}
        </Section>
        <button
          type="button"
          onClick={() => nav('/settings/billing')}
          className="h-10 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
        >
          {a.back}
        </button>
      </div>
    </Shell>
  );
}
