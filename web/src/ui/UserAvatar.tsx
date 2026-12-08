/* The reader's avatar: a neutral person mark in the gold frame. It stands in for a photo until the account
   has one, and it reads the same in Arabic and in English. */
export function UserAvatar({ className = 'h-[38px] w-[38px] rounded-xl', size = 19 }: { className?: string; size?: number }) {
  return (
    <span aria-hidden="true" className={'grid flex-none place-items-center border border-gold/40 bg-avatarGold text-goldBright ' + className}>
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8.4" r="3.6" />
        <path d="M4.9 20.1c1.2-3.5 3.9-5.3 7.1-5.3s5.9 1.8 7.1 5.3" />
      </svg>
    </span>
  );
}
