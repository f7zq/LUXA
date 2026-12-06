import { useStore } from '../store';
import { useI18n } from '../i18n';
/** Supply a stable member ID; display names never establish identity. */
export function VerifiedBadge({ memberId }: { memberId: string }) {
  const { s } = useStore();
  const { t } = useI18n();
  const verified = memberId === 'self' ? s.verification.status === 'verified' : s.memberVerification[memberId] === 'verified';
  if (!verified) return null;
  return (
    <span role="img" aria-label={t.accountFlow.verified} title={t.accountFlow.verified} className="inline-flex h-4 w-4 flex-none items-center justify-center align-middle text-goldBright" data-verified={memberId}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="m12 1.8 2.9 2.1 3.6.1 1.2 3.4 2.8 2.2-1 3.4 1 3.5-2.8 2.1-1.2 3.4-3.6.1-2.9 2.1-2.9-2.1-3.6-.1-1.2-3.4-2.8-2.1 1-3.5-1-3.4 2.8-2.2 1.2-3.4 3.6-.1Z"/><path d="m7.3 12 3.1 3.1 6.3-6.3" stroke="var(--bg)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </span>
  );
}
