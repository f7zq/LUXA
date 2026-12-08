/* One track, one fill, one rendering on every size: the mockups drew this meter three different ways, which is
   the defect this component removes. */
export function StrengthBar({ ratio, label, value }: { ratio: number; label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="h-1.5 overflow-hidden rounded-full bg-surface2" aria-hidden="true">
        <span className="block h-full rounded-full bg-gold transition-[width] duration-200" style={{ width: `${Math.round(ratio * 100)}%` }} />
      </div>
      <p className="m-0 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink3">
        {label} <b className="font-semibold text-ink2">{value}</b>
      </p>
    </div>
  );
}
