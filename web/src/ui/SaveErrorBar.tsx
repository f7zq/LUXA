import { Icon } from './icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';

/* The one failure this build can really have: the browser refused to keep the change. The bar says so once, under
   the app bar, and carries the same write offered again. It disappears the moment a write goes through. On a phone
   it sits above the tab bar, at the bar's 58px plus 8, so the tabs stay readable and tappable while it is up. The
   line itself takes no taps, so a control underneath it still answers; only the retry button does. */
export function SaveErrorBar() {
  const { t } = useI18n();
  const d = t.failure;
  const { saveError, retrySave, limitNotice, dismissLimit, recovered, dismissRecovered } = useStore();
  if (limitNotice) {
    return (
      <div
        role="status"
        className="fixed inset-x-3 bottom-[calc(66px+env(safe-area-inset-bottom,0px))] z-50 mx-auto flex w-fit pointer-events-none max-w-[calc(100%-24px)] items-center gap-2 rounded-full border border-gold/40 bg-surface2 px-3 py-1.5 shadow-pop lg:bottom-[24px]"
      >
        <Icon name="flag" size={13} />
        <span className="min-w-0 leading-[1.7] text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright">{d.limitText}</span>
        <button
          type="button"
          onClick={dismissLimit}
          className="pointer-events-auto flex-none rounded-full border border-gold/45 bg-gold/10 px-2.5 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-goldBright"
        >
          {d.limitClose}
        </button>
      </div>
    );
  }
  /* An unreadable stored value is a loss the reader has to hear about: the app starts empty, and the old text is
     kept on the device. The line stays until it is dismissed. */
  if (recovered) {
    return (
      <div
        role="alert"
        className="fixed inset-x-3 bottom-[calc(66px+env(safe-area-inset-bottom,0px))] z-50 mx-auto flex w-fit pointer-events-none max-w-[calc(100%-24px)] items-start gap-2 rounded-[12px] border border-danger/50 bg-surface2 px-3 py-2 shadow-pop lg:bottom-[24px]"
      >
        <Icon name="flag" size={13} />
        <span className="min-w-0 text-[calc(11px*var(--ui-scale,1))] font-semibold leading-[1.8] text-ink2">{d.recoveredText}</span>
        <button
          type="button"
          onClick={dismissRecovered}
          className="pointer-events-auto flex-none rounded-full border border-gold/45 bg-gold/10 px-2.5 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-goldBright"
        >
          {d.recoveredClose}
        </button>
      </div>
    );
  }
  if (!saveError) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-3 bottom-[calc(66px+env(safe-area-inset-bottom,0px))] z-50 mx-auto flex w-fit pointer-events-none max-w-[calc(100%-24px)] items-center gap-2 rounded-full border border-danger/50 bg-surface2 px-3 py-1.5 shadow-pop lg:bottom-[24px]"
    >
      <Icon name="flag" size={13} />
      <span className="min-w-0 leading-[1.7] text-[calc(11px*var(--ui-scale,1))] font-semibold text-danger">{d.saveText}</span>
      <button
        type="button"
        onClick={retrySave}
        className="pointer-events-auto flex-none rounded-full border border-gold/45 bg-gold/10 px-2.5 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-goldBright"
      >
        {d.saveRetry}
      </button>
    </div>
  );
}
