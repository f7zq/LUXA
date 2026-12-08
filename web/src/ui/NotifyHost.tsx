import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { onPopup, type NotifyPayload } from '../notify';

/* الباب-أب اللي جوه الموقع: بيطلع في الركن بنفس ستايل التوست الذهبي، بيقفل لوحده، وبيودّي
   على صفحة الإشعارات لما تدوس عليه. */

export function NotifyHost() {
  const [item, setItem] = useState<NotifyPayload | null>(null);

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
