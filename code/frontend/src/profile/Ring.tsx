// The daily goal ring: one small circle showing how much of today's target is done. The value is a plain number from
// the server, and the ring is drawn with SVG attributes so the page needs no inline style.
export function GoalRing({ done, target, label }: { done: number; target: number; label: string }) {
  const pct = target > 0 ? Math.min(1, done / target) : 0;
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <svg className="ring" viewBox="0 0 64 64" role="img" aria-label={label}>
      <circle className="ringbg" cx="32" cy="32" r={r} />
      <circle className="ringfg" cx="32" cy="32" r={r} strokeDasharray={c.toFixed(1)} strokeDashoffset={(c * (1 - pct)).toFixed(1)} transform="rotate(-90 32 32)" />
      <text className="ringtxt" x="32" y="37" textAnchor="middle" direction="ltr">{done + '/' + target}</text>
    </svg>
  );
}
