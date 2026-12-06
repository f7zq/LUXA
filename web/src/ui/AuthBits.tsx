import type { ReactNode } from 'react';

/* The small pieces the confirmation screens share: the icon badge above the heading, the two icons it holds and
   the row that shows which address the message went to. */
export function EnvelopeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="4.8" width="19" height="14.4" rx="2.6" />
      <path d="m3.4 7.2 8.6 6 8.6-6" />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.4 2.7 2.6 5.3-5.4" />
    </svg>
  );
}

export function AuthBadge({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'ok' }) {
  return (
    <span
      className={
        'mx-auto grid h-12 w-12 place-items-center rounded-[14px] border [&_svg]:h-5 [&_svg]:w-5 ' +
        (tone === 'ok' ? 'border-gold/30 bg-gold/10 text-gold' : 'border-line bg-surface text-ink2')
      }
    >
      {children}
    </span>
  );
}

export function EmailChip({ email, label }: { email: string; label: string }) {
  return (
    <div className="mt-5 flex items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 py-2.5">
      <span className="grid h-6 w-6 flex-none place-items-center text-ok [&_svg]:h-4 [&_svg]:w-4">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span dir="ltr" className="block truncate text-start text-sm2 text-ink">
          {email}
        </span>
        <span className="mt-0.5 block text-[11px] text-ink3">{label}</span>
      </span>
      <span className="grid h-6 w-6 flex-none place-items-center text-ink3 [&_svg]:h-4 [&_svg]:w-4">
        <EnvelopeIcon />
      </span>
    </div>
  );
}
