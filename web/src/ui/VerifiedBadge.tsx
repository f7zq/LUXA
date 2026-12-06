import { useStore } from '../store';
import { useI18n } from '../i18n';

/* The verified mark: the familiar blue disc with a white check, 14px by default so it stays legible beside a
   12 to 15px name on a phone. The blue and the check colour are theme tokens, so the mark stays correct in
   every display mode including high contrast and light. Supply a stable member ID; display names never
   establish identity. */
export function VerifiedBadge({ memberId, size = 14 }: { memberId: string; size?: number }) {
  const { s } = useStore();
  const { t } = useI18n();
  const verified =
    memberId === 'self' ? s.verification.status === 'verified' : s.memberVerification[memberId] === 'verified';
  if (!verified) return null;
  return (
    <span
      role="img"
      aria-label={t.accountFlow.verified}
      title={t.accountFlow.verified}
      data-verified={memberId}
      className="inline-flex flex-none items-center justify-center align-middle"
    >
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="rgb(var(--luxa-verify))" />
        <path
          d="m6.8 12.4 3.6 3.6 7-7.4"
          stroke="rgb(var(--luxa-verify-ink))"
          strokeWidth="2.8"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
