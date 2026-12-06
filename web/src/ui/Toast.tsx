import { Icon } from './icons';
import type { IconName } from './icons';

/* One toast for the whole app: thin gold icon, then the line. The icon carries the meaning of the action, so every
   screen passes the one that fits and the stroke weight stays the same everywhere. */
export function Toast({ text, icon = 'check' }: { text: string; icon?: IconName }) {
  return (
    <p
      role="status"
      className="fixed inset-x-0 top-[68px] z-40 mx-auto flex w-fit items-center gap-1.5 rounded-full border border-gold/45 bg-surface2 px-4 py-2 text-sm2 font-semibold text-goldBright shadow-pop"
    >
      <Icon name={icon} size={14} />
      {text}
    </p>
  );
}
