import { useRef, useState } from 'react';
import { useFocusTrap } from '../ui/FocusTrap';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon, type IconName } from '../ui/icons';
import { useI18n } from '../i18n';
import { useTheme, THEME_CHOICES } from '../theme';
import { Toast } from '../ui/Toast';
import { ProfileHeader, ProfileTabs } from './profileParts';
import { askPermission, permissionState, pushNotification } from '../notify';
import { LANGS } from '../locales';
import { useStore } from '../store';
import { useStored } from '../lib/useStored';
import { checkUsername, cleanUsername, HANDLE_PREFIX } from '../accountCrypto';
import { VerifiedBadge } from '../ui/VerifiedBadge';
import { loadPhoto, renderAvatar } from '../avatar';
import { SettingsTabs } from '../ui/ScreenLinks';
import { imgFailed } from '../ui/img';

/* 09 · 22 — إعدادات الموقع. أقسام بعناوين: الحساب، المظهر، الإشعارات، الخصوصية، الصوت والاهتزاز.
   كل مفتاح وكل اختيار بيتحفظ في localStorage وبيفضل بعد الريفريش، والثيم واللغة بيغيّروا الموقع كله. */


function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={
        'relative h-6 w-11 flex-none rounded-full border transition-colors ' +
        (on ? 'border-gold bg-gold/25' : 'border-line bg-surface3')
      }
    >
      <span
        className={
          'absolute top-0.5 rounded-full transition-all ' +
          (on ? 'start-6 bg-gold' : 'start-0.5 bg-ink3')
        }
        style={{ height: 18, width: 18 }}
      />
    </button>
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
      <h2 className="m-0 px-1 text-[calc(11px*var(--ui-scale,1))] font-semibold uppercase tracking-[0.14em] text-ink3">{title}</h2>
      <div className="card divide-y divide-line overflow-hidden p-0">{children}</div>
    </section>
  );
}

/* The photo step frames the picture in the same circle the profile shows. The reader drags and zooms to choose
   the part that survives, and the saved file is exactly that square, so nothing is cropped behind their back. */
const FRAME = 200;
const coverScale = (w: number, h: number, zoom: number) => Math.max(FRAME / w, FRAME / h) * zoom;
const centred = (w: number, h: number, zoom: number) => {
  const k = coverScale(w, h, zoom);
  return { x: (FRAME - w * k) / 2, y: (FRAME - h * k) / 2 };
};
const clamped = (x: number, y: number, w: number, h: number, zoom: number) => {
  const k = coverScale(w, h, zoom);
  return { x: Math.min(0, Math.max(FRAME - w * k, x)), y: Math.min(0, Math.max(FRAME - h * k, y)) };
};

/* One swatch per display mode, used by the folded theme row and by the list under it. */
const SWATCH: Record<string, string> = {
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

export function ProfileSettings({ standalone = false }: { standalone?: boolean } = {}) {
  const { t, lang, setLang } = useI18n();
  const p = t.profile;
  const s = p.settings;
  const { choice: themeChoice, setTheme } = useTheme();
  const nav = useNavigate();

  const [toast, setToast] = useState('');
  const { s: store, resetAll, setProfile, signOut, requestVerification } = useStore();
  const af = t.accountFlow;
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };

  const [name, setName] = useState(store.profile.name);
  const [bio, setBio] = useState(store.profile.bio);
  const [email, setEmail] = useState(store.profile.email || s.email.value);
  const [uname, setUname] = useState(store.profile.username);
  const avatarFile = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(email);
  const [bad, setBad] = useState(false);
  /* A picked photo waits here, in its own shape, until the reader types the word on the confirmation
     panel. Nothing is stored before that, and cancelling throws the pick away. */
  const [picked, setPicked] = useState<null | { file: File; url: string; width: number; height: number }>(null);
  const [photoOk, setPhotoOk] = useState('');
  /* Where the picture sits inside the circle: zoom from 1 (covers the frame) to 3, and the offset of its
     top-left corner in frame pixels. Both are clamped so the frame is never left half empty. */
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<null | { px: number; py: number; x: number; y: number }>(null);

  const [twoFa, setTwoFa] = useStored('luxa-2fa', false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [devices, setDevices] = useState(s.devices.list.map((d) => ({ ...d })));
  const [devicesOpen, setDevicesOpen] = useState(false);

  const [notifPrefs, setNotifPrefs] = useStored<Record<string, boolean>>('luxa-notif-prefs', {
    comments: true,
    followers: true,
    likes: true,
    messages: true,
    announce: false,
  });
  const [privacy, setPrivacy] = useStored('luxa-privacy', { profile: 'everyone', posts: 'followers' });
  const [sound, setSound] = useStored('luxa-sound', { effects: true, haptics: true });
  const [perm, setPerm] = useState(permissionState());

  const enableBrowser = async () => {
    const next = await askPermission();
    setPerm(next);
    if (next === 'granted') say(s.browser.granted);
    else if (next === 'denied') say(s.browser.deniedToast);
  };

  const [dialog, setDialog] = useState<null | 'delete' | 'signout' | 'password' | 'lang'>(null);
  /* Every sheet on this screen holds the keyboard while it is open, and Escape closes it: the password, sign-out
     and delete confirmations are exactly where a stray Tab must not reach the page behind. */
  const trap = useFocusTrap(dialog !== null, () => setDialog(null));
  /* The photo confirmation is its own sheet, keyed on the picture rather than on the dialog name. */
  const photoTrap = useFocusTrap(picked !== null, () => {
    if (picked) URL.revokeObjectURL(picked.url);
    setPicked(null);
  });
  const [langQuery, setLangQuery] = useState('');
  const [typed, setTyped] = useState('');
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwError, setPwError] = useState('');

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

  const download = () => {
    const payload = {
      profile: { name: p.name, handle: p.handle, email, twoFactor: twoFa },
      notifications: notifPrefs,
      privacy,
      sound,
      devices: devices.map((d) => ({ name: d.name, lastActive: d.meta })),
      prefs: { theme: themeChoice, lang },
      store,
      exportedAt: new Date().toISOString(),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'luxa-data.json';
    a.click();
    URL.revokeObjectURL(url);
    say(s.data.done);
  };

  const savePassword = () => {
    if (pw.next.length < 8) {
      setPwError(s.password.short);
      return;
    }
    if (pw.next !== pw.confirm) {
      setPwError(s.password.bad);
      return;
    }
    setPwError('');
    setPw({ current: '', next: '', confirm: '' });
    setDialog(null);
    say(s.password.done);
  };

  const privacyRow = (key: 'profile' | 'posts') => {
    const copy = s.privacy[key];
    return (
      <div className="flex flex-col gap-2 px-3.5 py-3">
        <span>
          <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{copy.title}</b>
          <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{copy.sub}</span>
        </span>
        <div className="flex gap-1.5">
          {(['everyone', 'followers', 'me'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              aria-pressed={privacy[key] === opt}
              onClick={() => {
                setPrivacy((v) => ({ ...v, [key]: opt }));
                say(s.saved);
              }}
              className={
                'h-8 flex-1 rounded-full text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
                (privacy[key] === opt ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface2 text-ink2')
              }
            >
              {s.privacy.options[opt]}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <Shell
      path={standalone ? '/settings' : '/profile/settings'}
      head={
        <h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{standalone ? s.title : p.title}</h1>
      }
    >
      <div className="flex flex-col gap-3">


        {standalone ? null : <ProfileHeader say={say} />}

        {standalone ? null : (
          <ProfileTabs
            active={null}
            onPick={(k) => {
              if (k === 'posts') nav('/profile');
              else if (k === 'achievements') nav('/profile/achievements');
              else nav('/profile?tab=stories');
            }}
          />
        )}

        <SettingsTabs path="/settings" />

        <Section title={s.sections.account}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{s.profileForm.title}</b>
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{s.profileForm.sub}</span>
            <div className="flex items-center gap-3">
              <span className="grid h-14 w-14 flex-none place-items-center overflow-hidden rounded-full border border-gold/50 bg-surface2 text-goldBright">
                {store.profile.avatar ? <img loading="lazy" decoding="async" onError={imgFailed} src={store.profile.avatar} alt="" className="h-full w-full object-cover" /> : <Icon name="user" size={20} />}
              </span>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => avatarFile.current?.click()} className="h-9 rounded-full border border-line bg-surface2 px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink">
                  {af.avatarAdd}
                </button>
                {store.profile.avatar ? (
                  <button
                    type="button"
                    onClick={() => {
                      setProfile({ avatar: '' });
                      say(s.saved);
                    }}
                    className="h-9 rounded-full border border-line bg-surface2 px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
                  >
                    {af.avatarRemove}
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
                      say(af.avatarError);
                      return;
                    }
                    loadPhoto(f)
                      .then((photo) => {
                        setPicked({ file: f, ...photo });
                        setPhotoOk('');
                        setZoom(1);
                        setPos(centred(photo.width, photo.height, 1));
                      })
                      .catch(() => say(af.avatarError));
                  }}
                />
              </div>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{s.profileForm.name}</span>
              <input
                data-pf="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={s.profileForm.name}
                className="h-10 w-full rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{s.profileForm.bio}</span>
              <textarea
                data-pf="bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                placeholder={s.profileForm.bio}
                className="w-full resize-none rounded-[10px] border border-line bg-surface2 px-3 py-2 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.8] text-ink outline-none placeholder:text-ink3"
              />
            </label>
            <button
              type="button"
              data-pf="save"
              onClick={() => {
                setProfile({ name: name.trim(), bio: bio.trim() });
                say(s.profileForm.saved);
              }}
              className="h-10 w-full rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
            >
              {s.profileForm.save}
            </button>
          </div>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{af.settingsTitle}</b>
            <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink2">{af.gender}</span>
            <div className="flex gap-2">
              {(['female', 'male'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={store.profile.gender === g}
                  onClick={() => {
                    setProfile({ gender: g });
                    say(af.genderSaved);
                  }}
                  className={
                    /* both options read as controls, and the chosen one carries the gold edge and fill: a plain
                       option used to sit on the card with no surface behind it and looked like loose text */
                    'h-9 flex-1 rounded-[10px] border text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' +
                    (store.profile.gender === g
                      ? 'border-gold bg-gold/10 font-bold text-goldBright'
                      : 'border-line bg-surface2 text-ink2')
                  }
                >
                  {af[g]}
                </button>
              ))}
            </div>
            <span className="mt-1 text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink2">{af.username}</span>
            <span
              className="flex items-center overflow-hidden rounded-[10px] border border-line bg-surface2 focus-within:border-gold"
              dir="ltr"
            >
              <b className="px-3 text-[calc(12px*var(--ui-scale,1))] text-goldBright">{HANDLE_PREFIX}</b>
              <input
                value={uname}
                onChange={(e) => setUname(cleanUsername(e.target.value.replace(/\s/g, '')))}
                maxLength={20}
                aria-label={af.username}
                className="h-10 min-w-0 flex-1 bg-transparent pe-3 text-[calc(12px*var(--ui-scale,1))] text-ink outline-none"
              />
            </span>
            <span role="status" className={'text-[calc(10px*var(--ui-scale,1))] ' + (checkUsername(uname) === 'ok' ? 'text-ink3' : 'text-danger')}>
              {checkUsername(uname) === 'ok' ? af.usernameRules : checkUsername(uname) === 'reserved' ? af.usernameReserved : af.usernameInvalid}
            </span>
            <button
              type="button"
              disabled={checkUsername(uname) !== 'ok' || uname === store.profile.username}
              onClick={() => {
                setProfile({ username: uname });
                say(af.usernameSaved);
              }}
              className="h-9 rounded-[10px] border border-gold/45 bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright disabled:cursor-not-allowed disabled:border-line disabled:bg-surface3 disabled:text-ink3"
            >
              {checkUsername(uname) === 'ok' && uname === store.profile.username ? af.usernameSaved : s.profileForm.save}
            </button>
            <span className="mt-1 flex items-center justify-between text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
              <span>{af.birth}</span>
              <b className="font-semibold text-ink2">
                {store.profile.birthDate
                  ? new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(new Date(store.profile.birthDate + 'T00:00:00'))
                  : '—'}
              </b>
            </span>
          </div>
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
            <LinkRow icon="mail" title={s.email.title} sub={`${email} · ${s.email.private}`} onClick={() => setEditing(true)} />
          )}
          <LinkRow
            icon="shield"
            title={s.password.title}
            sub={s.password.sub}
            onClick={() => {
              setPw({ current: '', next: '', confirm: '' });
              setPwError('');
              setDialog('password');
            }}
          />
          <ToggleRow
            title={s.twofa.title}
            sub={twoFa ? s.twofa.on : s.twofa.off}
            on={twoFa}
            onChange={() => {
              setTwoFa(!twoFa);
              say(twoFa ? s.twofa.disabled : s.twofa.enabled);
            }}
          />
          <LinkRow
            icon="device"
            title={s.devices.title}
            sub={`${devices.length} ${s.devices.unit} · ${s.devices.last}`}
            onClick={() => setDevicesOpen((v) => !v)}
          />
          {devicesOpen ? (
            <ul className="m-0 flex list-none flex-col gap-2 px-3.5 py-3">
              {devices.map((d) => (
                <li key={d.id} className="flex items-center gap-2 rounded-[10px] border border-line bg-surface2 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.name}</b>
                    <span className="block text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.meta}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDevices((list) => list.filter((x) => x.id !== d.id));
                      say(s.devices.outDone);
                    }}
                    className="h-8 flex-none rounded-[8px] border border-line px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2"
                  >
                    {s.devices.out}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <LinkRow icon="download" title={s.data.title} sub={s.data.sub} onClick={download} />
          <LinkRow
            icon="trash"
            title={s.delete.title}
            sub={s.delete.sub}
            onClick={() => {
              setTyped('');
              setDialog('delete');
            }}
          />
        </Section>

        <Section title={af.verificationTitle}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span className="flex items-center gap-2">
              <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">
                {store.verification.status === 'verified' ? af.verified : store.verification.status === 'pending' ? af.pending : af.unverified}
              </b>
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
        </Section>

        <Section title={s.sections.appearance}>
          <div className="flex flex-col gap-2 px-3.5 py-3">
            <span>
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{s.theme.title}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{s.theme.sub}</span>
            </span>
            {/* The themes are folded into one row that names the one in use. The full list opens under it and folds
                back the moment a theme is picked, so the section never runs past a screen. */}
            <button
              type="button"
              aria-expanded={themeOpen}
              data-theme-current={themeChoice}
              onClick={() => setThemeOpen((v) => !v)}
              className={
                'flex w-full items-center gap-2.5 rounded-[10px] border px-2.5 py-2 text-start ' +
                (themeOpen ? 'border-gold/45 bg-gold/[0.06]' : 'border-line bg-surface2')
              }
            >
              <span aria-hidden="true" className="h-5 w-5 flex-none rounded-full border border-line" style={{ background: SWATCH[themeChoice] }} />
              <b className="min-w-0 flex-1 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{t.themeModes[themeChoice]}</b>
              <span className={'flex-none text-ink3 transition-transform ' + (themeOpen ? 'rotate-180' : '')}>
                <Icon name="chevron" size={13} />
              </span>
            </button>
            {themeOpen ? (
              <div className="flex max-h-[52vh] flex-col gap-[3px] overflow-y-auto">
                {THEME_CHOICES.map((mode) => {
                  const active = themeChoice === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      data-theme-mode={mode}
                      onClick={() => {
                        setTheme(mode);
                        say(s.saved);
                        setThemeOpen(false);
                      }}
                      className={
                        'flex w-full items-center gap-2 rounded-[9px] border px-2.5 py-1 text-start ' +
                        (active ? 'border-gold bg-gold/10' : 'border-line bg-surface2')
                      }
                    >
                      <span aria-hidden="true" className="h-4 w-4 flex-none rounded-full border border-line" style={{ background: SWATCH[mode] }} />
                      <b className={'flex-none text-[calc(11.5px*var(--ui-scale,1))] font-bold ' + (active ? 'text-goldBright' : 'text-ink')}>{t.themeModes[mode]}</b>
                      <span className="min-w-0 flex-1 text-[calc(10px*var(--ui-scale,1))] leading-[1.5] text-ink3">{t.themeModes[(mode + 'Sub') as keyof typeof t.themeModes]}</span>
                      <span className={'flex-none ' + (active ? 'text-goldBright' : 'text-transparent')} aria-hidden={!active}>
                        <Icon name="check" size={13} />
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => {
              setLangQuery('');
              setDialog('lang');
            }}
            className="flex w-full items-center gap-3 px-3.5 py-3 text-start"
          >
            <span className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{s.lang.title}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{s.lang.sub}</span>
            </span>
            <span className="flex-none text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright">{LANGS.find((v) => v.code === lang)?.native}</span>
            <span className="flex-none text-ink3">
              <Icon name="chevron" size={13} />
            </span>
          </button>
        </Section>

        <Section title={s.sections.notifications}>
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{s.browser.title}</b>
              <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">
                {perm === 'unsupported' ? s.browser.unsupported : perm === 'denied' ? s.browser.denied : perm === 'granted' ? s.browser.on : s.browser.off}
              </span>
            </span>
            {perm === 'unsupported' ? null : (
              <Switch
                on={perm === 'granted'}
                label={s.browser.title}
                onChange={() => {
                  if (perm === 'granted') {
                    setPerm('default');
                    return;
                  }
                  void enableBrowser();
                }}
              />
            )}
          </div>
          {perm === 'granted' ? (
            <div className="px-3.5 py-3">
              <button
                type="button"
                onClick={() =>
                  pushNotification({ id: String(Date.now()), title: s.browser.testTitle, body: s.browser.testBody, kind: 'comments' })
                }
                className="h-9 w-full rounded-[10px] border border-gold/45 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-goldBright"
              >
                {s.browser.test}
              </button>
            </div>
          ) : null}
          <p className="m-0 border-t border-line px-3.5 py-2.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{s.notifPrefs.note}</p>
          {s.notifPrefs.rows.map((row) => (
            <ToggleRow
              key={row.id}
              title={row.label}
              sub={row.sub}
              on={notifPrefs[row.id] ?? false}
              onChange={() => {
                setNotifPrefs({ ...notifPrefs, [row.id]: !notifPrefs[row.id] });
                say(s.saved);
              }}
            />
          ))}
        </Section>

        <Section title={s.sections.privacy}>
          {privacyRow('profile')}
          {privacyRow('posts')}
        </Section>

        <Section title={s.sections.sound}>
          <ToggleRow
            title={s.sound.effects.title}
            sub={s.sound.effects.sub}
            on={sound.effects}
            onChange={() => {
              setSound({ ...sound, effects: !sound.effects });
              say(s.saved);
            }}
          />
          <ToggleRow
            title={s.sound.haptics.title}
            sub={s.sound.haptics.sub}
            on={sound.haptics}
            onChange={() => {
              setSound({ ...sound, haptics: !sound.haptics });
              say(s.saved);
            }}
          />
        </Section>

        <button
          type="button"
          onClick={() => setDialog('signout')}
          className="h-11 w-full rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink"
        >
          {s.signout}
        </button>
      </div>

      {dialog === 'lang' ? (
        <div ref={trap} className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-4" role="dialog" aria-modal="true" aria-label={s.lang.pick}>
          <div className="flex max-h-[78vh] w-full max-w-[360px] flex-col overflow-hidden rounded-[14px] border border-gold/35 bg-surface shadow-pop">
            <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
              <h2 className="m-0 text-base2 font-bold text-ink">{s.lang.pick}</h2>
              <button type="button" onClick={() => setDialog(null)} className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                {s.lang.close}
              </button>
            </div>
            <div className="border-b border-line px-3.5 py-2">
              <input
                autoFocus
                value={langQuery}
                onChange={(e) => setLangQuery(e.target.value)}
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
                const q = langQuery.trim().toLowerCase();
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
                          <button
                            type="button"
                            onClick={() => {
                              setLang(v.code);
                              setDialog(null);
                            }}
                            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-start"
                          >
                            <span className="flex min-w-0 flex-1 flex-col">
                              <b className={'text-[calc(12.5px*var(--ui-scale,1))] font-bold ' + (lang === v.code ? 'text-goldBright' : 'text-ink')}>{v.native}</b>
                              {v.english !== v.native ? (
                          <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{v.english}</span>
                        ) : null}
                            </span>
                            {lang === v.code ? (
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
      ) : null}

      {dialog === 'password' ? (
        <div ref={trap} className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-5" role="dialog" aria-modal="true" aria-label={s.password.modalTitle}>
          <div className="w-full max-w-[360px] rounded-[14px] border border-line bg-surface p-4 shadow-pop">
            <h2 className="m-0 text-base2 font-bold text-ink">{s.password.modalTitle}</h2>
            {(['current', 'next', 'confirm'] as const).map((field) => (
              <input
                key={field}
                type="password"
                value={pw[field]}
                onChange={(e) => {
                  setPw({ ...pw, [field]: e.target.value });
                  setPwError('');
                }}
                aria-label={s.password[field]}
                placeholder={s.password[field]}
                className="mt-2.5 h-10 w-full rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3"
              />
            ))}
            {pwError ? <p className="m-0 mt-2 text-[calc(10.5px*var(--ui-scale,1))] text-danger">{pwError}</p> : null}
            <div className="mt-3 flex items-center gap-2">
              <button type="button" onClick={savePassword} className="h-10 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn">
                {s.password.save}
              </button>
              <button type="button" onClick={() => setDialog(null)} className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2">
                {s.cancel}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {dialog === 'signout' ? (
        <div ref={trap} className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-5" role="dialog" aria-modal="true" aria-label={s.signoutTitle}>
          <div className="w-full max-w-[360px] rounded-[14px] border border-line bg-surface p-4 shadow-pop">
            <h2 className="m-0 text-base2 font-bold text-ink">{s.signoutTitle}</h2>
            <p className="m-0 mt-2 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{s.signoutBody}</p>
            <div className="mt-4 flex items-center gap-2">
              <button type="button" onClick={() => { signOut(); nav('/login'); }} className="h-10 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn">
                {s.signoutConfirm}
              </button>
              <button type="button" onClick={() => setDialog(null)} className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2">
                {s.cancel}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {dialog === 'delete' ? (
        <div ref={trap} className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-5" role="dialog" aria-modal="true" aria-label={s.delete.modalTitle}>
          <div className="w-full max-w-[360px] rounded-[14px] border border-danger/45 bg-surface p-4 shadow-pop">
            <h2 className="m-0 text-base2 font-bold text-ink">{s.delete.modalTitle}</h2>
            <p className="m-0 mt-2 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{s.delete.modalBody}</p>
            <input
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              aria-label={s.delete.ph}
              placeholder={s.delete.ph}
              className="mt-3 h-10 w-full rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3"
            />
            <p className="m-0 mt-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{s.delete.placeholder}</p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                disabled={typed.trim() !== s.delete.word}
                onClick={() => {
                  resetAll();
                  setDialog(null);
                  nav('/login');
                }}
                className="h-10 flex-1 rounded-[10px] border border-danger/45 bg-surface2 text-sm2 font-bold text-danger disabled:cursor-not-allowed disabled:border-line disabled:text-danger/40"
              >
                {s.delete.confirm}
              </button>
              <button type="button" onClick={() => setDialog(null)} className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2">
                {s.cancel}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {picked ? (
        <div
          ref={photoTrap}
          className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={af.photoConfirmTitle}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            URL.revokeObjectURL(picked.url);
            setPicked(null);
            setPhotoOk('');
          }}
        >
          <div className="flex max-h-[88vh] w-full max-w-[380px] flex-col overflow-y-auto rounded-[14px] border border-gold/35 bg-surface p-4 shadow-pop">
            <h2 className="m-0 text-base2 font-bold text-ink">{af.photoConfirmTitle}</h2>
            <p className="m-0 mt-2 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{af.photoConfirmAsk}</p>
            <div className="mt-3 flex flex-col items-center gap-2">
              <div
                dir="ltr"
                role="application"
                aria-label={af.photoAdjustHint}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
                }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (!d) return;
                  setPos(clamped(d.x + (e.clientX - d.px), d.y + (e.clientY - d.py), picked.width, picked.height, zoom));
                }}
                onPointerUp={() => {
                  drag.current = null;
                }}
                onPointerCancel={() => {
                  drag.current = null;
                }}
                className="relative touch-none select-none overflow-hidden rounded-full border border-gold/50 bg-surface3"
                style={{ width: FRAME, height: FRAME }}
              >
                <img loading="lazy" decoding="async" onError={imgFailed}
                  src={picked.url}
                  alt=""
                  draggable={false}
                  className="absolute left-0 top-0 max-w-none"
                  style={{
                    width: picked.width * coverScale(picked.width, picked.height, zoom),
                    height: picked.height * coverScale(picked.width, picked.height, zoom),
                    transform: `translate(${pos.x}px, ${pos.y}px)`,
                  }}
                />
              </div>
              <div className="flex w-full items-center gap-2">
                <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink3">{af.photoZoom}</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={zoom}
                  aria-label={af.photoZoom}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    const r = coverScale(picked.width, picked.height, next) / coverScale(picked.width, picked.height, zoom);
                    setZoom(next);
                    setPos(clamped(FRAME / 2 - (FRAME / 2 - pos.x) * r, FRAME / 2 - (FRAME / 2 - pos.y) * r, picked.width, picked.height, next));
                  }}
                  className="h-1 flex-1 accent-gold"
                />
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPos(centred(picked.width, picked.height, 1));
                  }}
                  className="h-7 flex-none rounded-full border border-line bg-surface2 px-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink2"
                >
                  {af.photoReset}
                </button>
              </div>
              <span className="text-center text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{af.photoAdjustHint}</span>
            </div>
            <input
              autoFocus
              value={photoOk}
              onChange={(e) => setPhotoOk(e.target.value)}
              dir="ltr"
              aria-label={af.photoConfirmHint}
              placeholder={af.photoConfirmWord}
              className="mt-3 h-10 w-full rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3"
            />
            <p className="m-0 mt-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{af.photoConfirmHint}</p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                disabled={photoOk.trim().toLowerCase() !== af.photoConfirmWord}
                onClick={() => {
                  const { url, width, height } = picked;
                  const k = coverScale(width, height, zoom);
                  renderAvatar(url, { sx: -pos.x / k, sy: -pos.y / k, side: FRAME / k })
                    .then((avatar) => {
                      setProfile({ avatar });
                      say(s.saved);
                    })
                    .catch(() => say(af.avatarError))
                    .finally(() => {
                      URL.revokeObjectURL(url);
                      setPicked(null);
                      setPhotoOk('');
                    });
                }}
                className="h-10 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3 disabled:shadow-none"
              >
                {af.photoConfirmUpload}
              </button>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(picked.url);
                  setPicked(null);
                  setPhotoOk('');
                }}
                className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink2"
              >
                {af.photoConfirmCancel}
              </button>
            </div>
            <p className="m-0 mt-2 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{af.photoCancelNote}</p>
          </div>
        </div>
      ) : null}

      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
