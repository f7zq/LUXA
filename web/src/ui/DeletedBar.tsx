import { useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Icon } from './icons';

/* A deletion that has been asked for is a state the reader can still undo: the account is signed out, the data is
   kept, and this bar says until when and takes it back. It disappears only when the window closes. */
export function DeletedBar() {
  const { t, lang } = useI18n();
  const d = t.settingsIA.danger2;
  const { s, restoreAccount } = useStore();
  const nav = useNavigate();
  if (!s.deletedAt) return null;
  const purge = new Date(new Date(s.deletedAt).getTime() + 14 * 24 * 60 * 60 * 1000);
  const when = new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(purge);
  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-50 mx-auto flex w-fit max-w-[calc(100%-24px)] items-center gap-2 rounded-full border border-danger/45 bg-surface2 px-3 py-1.5 shadow-pop lg:bottom-[24px]"
    >
      <Icon name="flag" size={13} />
      <span className="min-w-0 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">
        {d.deleted} · {when}
      </span>
      <button
        type="button"
        onClick={() => {
          restoreAccount();
          nav('/', { replace: true });
        }}
        className="flex-none rounded-full border border-gold/45 bg-gold/10 px-2.5 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-goldBright"
      >
        {d.restore}
      </button>
    </div>
  );
}
