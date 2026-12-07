/* Loading placeholders. A screen file now arrives on its own, so there is a real moment before it draws; these
   keep the middle column's shape in that moment instead of leaving the page empty. No text inside: a screen
   reader is told the area is busy, and the shapes are hidden from it. */

export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`sk block ${className}`} />;
}

/* The shape of one feed block: who wrote it, then the lines they wrote. */
function Block() {
  return (
    <div className="rounded-[14px] border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-3 w-28 rounded-full" />
          <Skeleton className="h-2.5 w-20 rounded-full" />
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <Skeleton className="h-3 w-full rounded-full" />
        <Skeleton className="h-3 w-11/12 rounded-full" />
        <Skeleton className="h-3 w-7/12 rounded-full" />
      </div>
    </div>
  );
}

export function FeedSkeleton({ blocks = 2 }: { blocks?: number }) {
  return (
    <div className="flex flex-col gap-3" role="status" aria-busy="true">
      {Array.from({ length: blocks }, (_, i) => <Block key={i} />)}
    </div>
  );
}

/* The page-shaped one: a title line over feed blocks. */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4 pt-6" role="status" aria-busy="true">
      <Skeleton className="h-6 w-40 rounded-full" />
      <FeedSkeleton />
    </div>
  );
}
