import { PLUS_MEMBER_NAMES } from '../admin/api';

/* A gold mark beside the name of a paying member, and nothing at all for anyone else: a plan is never shown as a
   badge on a person who does not have one. */
export function PlusBadge({ name, className = '' }: { name: string; className?: string }) {
  if (!PLUS_MEMBER_NAMES.includes(name)) return null;
  return (
    <span
      className={
        'inline-flex flex-none items-center rounded-full bg-goldgrad px-1.5 py-[1px] text-[calc(8.5px*var(--ui-scale,1))] font-bold leading-[1.5] text-goldInk ' +
        className
      }
    >
      Plus
    </span>
  );
}
