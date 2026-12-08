import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { learningReminderDue, markLearningReminder, onPopup, pushNotification, type NotifyPayload } from '../notify';
import { useI18n } from '../i18n';

/* الباب-أب اللي جوه الموقع: بيطلع في الركن بنفس ستايل التوست الذهبي، بيقفل لوحده، وبيودّي
   على صفحة الإشعارات لما تدوس عليه. */

export function NotifyHost() {
  const [item, setItem] = useState<NotifyPayload | null>(null);
  const { t } = useI18n();
  const r = t.notifications.reminder;


  useEffect(() => {
    let timer = 0;
    const off = onPopup((payload) => {
      setItem(payload);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setItem(null), 5000);
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);

  /* The reminder is checked every twenty seconds while the shell is open. A day that is quiet, paused or off
     does not use up the reminder: it is marked shown only when the notice was allowed to appear. */
  useEffect(() => {
    const tick = () => {
      if (!learningReminderDue()) return;
      /* Marked shown only when the notice really appeared: a paused or quiet hour does not use up the day. */
      if (pushNotification({ id: 'reminder-' + Date.now(), title: r.fireTitle, body: r.fireBody, kind: 'learning' })) markLearningReminder();
    };
    /* After the listener above is registered, so the first check can show its notice. */
    const first = window.setTimeout(tick, 1200);
    const id = window.setInterval(tick, 20000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [r.fireTitle, r.fireBody]);

  if (!item) return null;

  return (
    <button
      type="button"
      onClick={() => {
        setItem(null);
        window.location.assign('/notifications');
      }}
      className="fixed end-4 bottom-[calc(88px+env(safe-area-inset-bottom)+12px)] z-50 flex w-[290px] max-w-[calc(100%-32px)] items-start gap-2.5 rounded-[14px] border border-gold/45 bg-surface2 px-3.5 py-3 text-start shadow-pop lg:bottom-8"
    >
      <span className="mt-0.5 flex-none text-goldBright">
        <Icon name="bell" size={15} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[calc(12px*var(--ui-scale,1))] font-bold text-goldBright">{item.title}</b>
        <span className="block text-[calc(11px*var(--ui-scale,1))] leading-[1.7] text-ink2">{item.body}</span>
      </span>
      <span className="mt-0.5 flex-none text-ink3" aria-hidden="true">
        <Icon name="close" size={13} />
      </span>
    </button>
  );
}
