import { Icon } from './icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';

/* The one failure this build can really have: the browser refused to keep the change. The bar says so once, under
   the app bar, and carries the same write offered again. It disappears the moment a write goes through. */
export function SaveErrorBar() {
  const { t } = useI18n();
  const d = t.failure;
  const { saveError, retrySave, limitNotice, dismissLimit } = useStore();
  if (limitNotice) {
    return (
      <div
        role="status"
        className="fixed inset-x-3 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-50 mx-auto flex w-fit max-w-[calc(100%-24px)] items-center gap-2 rounded-full border border-gold/40 bg-surface2 px-3 py-1.5 shadow-pop lg:bottom-[24px]"
      >
        <Icon name="flag" size={13} />
        <span className="min-w-0 truncate text-[11px] font-semibold text-goldBright">{d.limitText}</span>
        <button
          type="button"
          onClick={dismissLimit}
          className="flex-none rounded-full border border-gold/45 bg-gold/10 px-2.5 py-1 text-[10.5px] font-bold text-goldBright"
        >
          {d.limitClose}
        </button>
      </div>
    );
  }
  if (!saveError) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-3 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-50 mx-auto flex w-fit max-w-[calc(100%-24px)] items-center gap-2 rounded-full border border-danger/50 bg-surface2 px-3 py-1.5 shadow-pop lg:bottom-[24px]"
    >
      <Icon name="flag" size={13} />
      <span className="min-w-0 truncate text-[11px] font-semibold text-danger">{d.saveText}</span>
      <button
        type="button"
        onClick={retrySave}
        className="flex-none rounded-full border border-gold/45 bg-gold/10 px-2.5 py-1 text-[10.5px] font-bold text-goldBright"
      >
        {d.saveRetry}
      </button>
    </div>
  );
}
