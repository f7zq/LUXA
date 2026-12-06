import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon, type IconName } from '../ui/icons';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { ProfileHeader, ProfileTabs } from './profileParts';

/* 09 · 22 — الملف الشخصي · الإعدادات. كل صف بيعمل حاجة: الإيميل بيتعدّل في مكانه، التحقق بخطوتين
   بيتفعّل ويتوقف، الأجهزة بتتفرد ويتشال منها جهاز، بياناتك بتُنزّل ملف JSON، والحذف والخروج
   بيفتحوا تأكيد. الحذف معلّم placeholder لأن مفيش باك إند. */

type Row = { icon: IconName; title: string; sub: string; onClick: () => void; arrow?: boolean };

function SettingRow({ row }: { row: Row }) {
  return (
    <button type="button" onClick={row.onClick} className="flex w-full items-center gap-3 px-3.5 py-3 text-start">
      <span className="grid h-11 w-11 flex-none place-items-center rounded-[10px] border border-gold/35 bg-surface2 text-goldBright">
        <Icon name={row.icon} size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[12.5px] font-bold text-ink">{row.title}</b>
        <span className="block text-[10.5px] leading-[1.75] text-ink3">{row.sub}</span>
      </span>
      {row.arrow === false ? null : (
        <span className="flex-none text-ink3" aria-hidden="true">
          <Icon name="arrowUpRight" size={13} />
        </span>
      )}
    </button>
  );
}

export function ProfileSettings() {
  const { t } = useI18n();
  const p = t.profile;
  const s = p.settings;
  const nav = useNavigate();

  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };

  const [email, setEmail] = useState(s.email.value);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(email);
  const [bad, setBad] = useState(false);

  const [twoFa, setTwoFa] = useState(false);
  const [devices, setDevices] = useState(s.devices.list.map((d) => ({ ...d })));
  const [devicesOpen, setDevicesOpen] = useState(false);

  const [dialog, setDialog] = useState<null | 'delete' | 'signout'>(null);
  const [typed, setTyped] = useState('');

  const saveEmail = () => {
    const value = draft.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setBad(true);
      return;
    }
    setEmail(value);
    setEditing(false);
    setBad(false);
    say(s.email.saved);
  };

  const download = () => {
    const payload = {
      profile: { name: p.name, handle: p.handle, email, twoFactor: twoFa },
      devices: devices.map((d) => ({ name: d.name, lastActive: d.meta })),
      prefs: { theme: window.localStorage.getItem('luxa-theme'), lang: window.localStorage.getItem('luxa-lang') },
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

  const tabs = (k: 'posts' | 'achievements' | 'stories') => {
    if (k === 'posts') nav('/profile');
    else if (k === 'achievements') nav('/profile/achievements');
    else nav('/profile?tab=stories');
  };

  return (
    <Shell path="/profile/settings">
      <div className="flex flex-col gap-3">
        <header className="flex items-start justify-between gap-2 pt-1">
          <h1 className="m-0 text-title font-bold text-ink">{p.title}</h1>
        </header>

        <ProfileHeader say={say} />

        <ProfileTabs active={null} onPick={tabs} />

        <section className="card overflow-hidden p-0">
          {editing ? (
            <div className="flex flex-col gap-2 px-3.5 py-3">
              <b className="text-[12.5px] font-bold text-ink">{s.email.title}</b>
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
              {bad ? <span className="text-[10.5px] text-danger">{s.email.bad}</span> : null}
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
            <SettingRow row={{ icon: 'mail', title: s.email.title, sub: `${email} · ${s.email.private}`, onClick: () => setEditing(true) }} />
          )}
        </section>

        <section className="card divide-y divide-line overflow-hidden p-0">
          <SettingRow
            row={{
              icon: 'shield',
              title: s.twofa.title,
              sub: twoFa ? s.twofa.on : s.twofa.off,
              onClick: () => {
                setTwoFa((v) => !v);
                say(twoFa ? s.twofa.disabled : s.twofa.enabled);
              },
            }}
          />
          <SettingRow
            row={{
              icon: 'device',
              title: s.devices.title,
              sub: `${devices.length} ${s.devices.unit} · ${s.devices.last}`,
              onClick: () => setDevicesOpen((v) => !v),
            }}
          />
          {devicesOpen ? (
            <ul className="m-0 flex list-none flex-col gap-2 px-3.5 py-3">
              {devices.map((d) => (
                <li key={d.id} className="flex items-center gap-2 rounded-[10px] border border-line bg-surface2 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[11.5px] font-bold text-ink">{d.name}</b>
                    <span className="block text-[10px] text-ink3">{d.meta}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDevices((list) => list.filter((x) => x.id !== d.id));
                      say(s.devices.outDone);
                    }}
                    className="h-8 flex-none rounded-[8px] border border-line px-2.5 text-[10.5px] font-semibold text-ink2"
                  >
                    {s.devices.out}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="card divide-y divide-line overflow-hidden p-0">
          <SettingRow row={{ icon: 'download', title: s.data.title, sub: s.data.sub, onClick: download }} />
          <SettingRow
            row={{
              icon: 'trash',
              title: s.delete.title,
              sub: s.delete.sub,
              onClick: () => {
                setTyped('');
                setDialog('delete');
              },
            }}
          />
        </section>

        <button
          type="button"
          onClick={() => setDialog('signout')}
          className="h-11 w-full rounded-[10px] border border-line bg-surface2 text-sm2 font-semibold text-ink"
        >
          {s.signout}
        </button>
      </div>

      {dialog === 'signout' ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-5" role="dialog" aria-modal="true" aria-label={s.signoutTitle}>
          <div className="w-full max-w-[360px] rounded-[14px] border border-line bg-surface p-4 shadow-pop">
            <h2 className="m-0 text-base2 font-bold text-ink">{s.signoutTitle}</h2>
            <p className="m-0 mt-2 text-[11.5px] leading-[1.9] text-ink2">{s.signoutBody}</p>
            <div className="mt-4 flex items-center gap-2">
              <button type="button" onClick={() => nav('/login')} className="h-10 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn">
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
        <div className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-5" role="dialog" aria-modal="true" aria-label={s.delete.modalTitle}>
          <div className="w-full max-w-[360px] rounded-[14px] border border-danger/45 bg-surface p-4 shadow-pop">
            <h2 className="m-0 text-base2 font-bold text-ink">{s.delete.modalTitle}</h2>
            <p className="m-0 mt-2 text-[11.5px] leading-[1.9] text-ink2">{s.delete.modalBody}</p>
            <input
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              aria-label={s.delete.ph}
              placeholder={s.delete.ph}
              className="mt-3 h-10 w-full rounded-[10px] border border-line bg-surface2 px-3 text-sm2 text-ink outline-none placeholder:text-ink3"
            />
            <p className="m-0 mt-2 text-[10.5px] text-ink3">{s.delete.placeholder}</p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                disabled
                className="h-10 flex-1 cursor-not-allowed rounded-[10px] border border-danger/40 bg-surface2 text-sm2 font-bold text-danger/60"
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

      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
