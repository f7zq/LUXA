import * as DropdownMenu from '@radix-ui/react-dropdown-menu';

/* One «···» menu for everything a reader can do to an object: a post, a comment, a message, a profile. The
   screens hand in the rows that apply to what they are drawing, so the same actions keep the same order and the
   same words wherever they appear. */

export type MenuItem = { key: string; label: string; run: () => void };

export function ObjectMenu({
  label,
  items,
  triggerClassName = '',
  side = 'bottom',
}: {
  label: string;
  items: MenuItem[];
  /** The caller sizes the trigger, because a comment row is smaller than a post header. */
  triggerClassName?: string;
  side?: 'top' | 'bottom';
}) {
  const row = 'cursor-pointer rounded-[8px] px-3 py-2 text-sm2 text-ink2 outline-none data-[highlighted]:bg-surface3';
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          className={'flex-none p-1 text-base leading-none tracking-[0.1em] text-ink3 ' + triggerClassName}
        >
          ···
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          side={side}
          sideOffset={6}
          className="z-50 min-w-[200px] rounded-md border border-line bg-surface2 p-1 shadow-pop"
        >
          {items.map((it) => (
            <DropdownMenu.Item key={it.key} className={row} onSelect={it.run}>
              {it.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
