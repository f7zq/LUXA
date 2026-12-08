import { Icon } from './icons';
import type { IconName } from './icons';

/* One toast for the whole app: thin gold icon, then the line. The icon carries the meaning of the action, so every
   screen passes the one that fits and the stroke weight stays the same everywhere. */
export function Toast({ text, icon = 'check' }: { text: string; icon?: IconName }) {
  /* Nothing said, nothing drawn: an empty pill used to sit on the screen as a gold ring with a tick in it. */
  if (!text) return null;
  return (
    <p
      role="status"
      className="fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom)+12px)] z-40 mx-auto flex w-fit max-w-[calc(100%-32px)] items-center gap-1.5 rounded-full border border-gold/45 bg-surface2 px-4 py-2 text-center text-sm2 font-semibold text-goldBright shadow-pop lg:bottom-8"
    >
      <Icon name={icon} size={14} />
      {text}
    </p>
  );
}
