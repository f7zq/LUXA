import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { Toast } from '../ui/Toast';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { exportPayload } from '../lib/storage';
import { SettingsTabs } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';
import { checkCredential } from '../accountCrypto';

/* 48 · 49 — /your-data. تنزيل نسخة من البيانات، وحذف الحساب بتأكيدين:
   كلمة السر + كلمة DELETE مكتوبة بالإيد. الزرار الأحمر مش بيتفعّل غير لما الاتنين يتحققوا. */

const CONFIRM_WORD = 'DELETE';

export function YourData() {
  const { t } = useI18n();
  const d = t.yourData;
  const { s, resetAll } = useStore();
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2400);
  };

  const armed = password.length > 0 && word.trim().toUpperCase() === CONFIRM_WORD;

  /* Both buttons do the real thing: the export is this browser's own data as a file, the delete clears it. */
  const download = () => {
    /* The file carries the store and the keys that live outside it, so what is downloaded is everything this
       browser keeps, not most of it. The credential stays behind: the salt, the hash, the pending code and its
       expiry are left out of the account, and the store's own key is left out of the snapshot because it holds
       that same account. */
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(exportPayload(s, d.exportNote), null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'luxa-data.json';
    a.click();
    URL.revokeObjectURL(url);
    say(d.downloadDone);
  };
  const reset = () => {
    setPassword('');
    setWord('');
  };
  const [checking, setChecking] = useState(false);

  /* Deleting really checks the password against the account kept in this browser. Before, any non-empty text
     armed the button and the delete went through, so the field was decoration rather than a guard. */
  const remove = async () => {
    if (s.account) {
      setChecking(true);
      const ok = await checkCredential(password, s.account.salt, s.account.hash);
      setChecking(false);
      if (!ok) {
        setPassword('');
        say(d.wrongPassword);
        return;
      }
    }
    resetAll();
    say(d.deleteDone);
  };

  return (
    <Shell path="/your-data" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{d.title}</h1>}>
      <div className="flex flex-col gap-3">
        <Eyebrow ar="" en={d.kicker} />

        <SettingsTabs path="/your-data" />

        <section className="card flex flex-col p-0">
          <div className="flex items-start gap-2.5 px-3.5 py-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
              <Icon name="download" size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.downloadTitle}</b>
              <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.downloadSub}</span>
            </div>
          </div>
          <div className="px-3.5 pb-3.5">
            <button
              type="button"
              onClick={download}
              className="min-h-10 w-full rounded-[9px] border border-line bg-surface2 px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink"
            >
              {d.downloadBtn}
            </button>
          </div>
        </section>

        <section className="card flex flex-col gap-2.5 p-3.5">
          <div className="flex items-start gap-2.5">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-danger/40 bg-surface2 text-danger">
              <Icon name="trash" size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.deleteTitle}</b>
              <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.deleteSub}</span>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3">{d.passwordLabel}</span>
            <input
              type="password"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-[9px] border border-line bg-surface2 px-3 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none focus:border-gold/60"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3">{d.confirmLabel}</span>
            <input
              type="text"
              dir="ltr"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder={CONFIRM_WORD}
              className="h-10 w-full rounded-[9px] border border-line bg-surface2 px-3 text-[calc(11.5px*var(--ui-scale,1))] font-mono tracking-[0.08em] text-ink outline-none placeholder:text-ink3/60 focus:border-gold/60"
            />
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={reset}
              className="min-h-10 flex-none rounded-[9px] border border-line bg-surface2 px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink"
            >
              {d.cancel}
            </button>
            <button
              type="button"
              disabled={checking}
              onClick={() => {
                if (!armed) {
                  say(d.needBoth);
                  return;
                }
                void remove();
              }}
              className="min-h-10 flex-1 rounded-[9px] border border-danger/70 bg-danger/10 px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-danger disabled:cursor-not-allowed disabled:opacity-60"
            >
              {d.deleteBtn}
            </button>
          </div>
        </section>
      </div>
      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
