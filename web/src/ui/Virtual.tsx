import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

/* A list that keeps only the rows on screen in the page. A busy feed is thousands of cards, and laying all of
   them out costs the browser seconds of work and hundreds of megabytes before the reader sees anything; this
   renders the window around the scroll position instead, measures each row it shows, and keeps the total height
   of the list so the scrollbar still tells the truth.

   It works against the element that really scrolls, which is not always the window: on a wide screen the
   messages screen hands its panes the scrolling, so the list asks the page which box scrolls it. */

type Row = { index: number; top: number; height: number };

function scrollParentOf(el: HTMLElement | null): HTMLElement | null {
  let node = el?.parentElement ?? null;
  while (node) {
    const style = getComputedStyle(node);
    const scrolls = /(auto|scroll|overlay)/.test(style.overflowY);
    if (scrolls && node.scrollHeight > node.clientHeight + 1) return node;
    node = node.parentElement;
  }
  return null;
}

export function VirtualList({
  count,
  estimate,
  row,
  rowKey,
  overscan = 4,
  gap = 0,
  className = '',
  label = '',
  /** The container element: `ul` when the rows are list items, so the markup stays a real list. */
  tag = 'div' as 'div' | 'ul',
  rowTag = 'div' as 'div' | 'li',
  /** How far down the list the window may run before more rows are asked for. */
  onNearEnd,
}: {
  count: number;
  /** The height a row is assumed to have before it has been measured. */
  estimate: number;
  row: (index: number) => React.ReactNode;
  rowKey?: (index: number) => string | number;
  overscan?: number;
  gap?: number;
  className?: string;
  label?: string;
  tag?: 'div' | 'ul';
  rowTag?: 'div' | 'li';
  onNearEnd?: () => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const heights = useRef<number[]>([]);
  const nodes = useRef(new Map<number, HTMLElement>());
  const [version, setVersion] = useState(0);
  const [scroll, setScroll] = useState(0);
  const [view, setView] = useState({ top: 0, height: 800 });
  const [listTop, setListTop] = useState(0);
  const frame = useRef(0);

  /* Offsets are rebuilt from the measured heights, with the estimate standing in for the rows not seen yet. */
  const { offsets, total } = useMemo(() => {
    const out = new Array<number>(count + 1);
    out[0] = 0;
    for (let i = 0; i < count; i += 1) out[i + 1] = out[i] + (heights.current[i] ?? estimate) + gap;
    return { offsets: out, total: Math.max(0, out[count] - gap) };
    // the version is what tells this to rebuild after a measurement
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, estimate, gap, version]);

  const remeasure = useCallback(() => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      let changed = false;
      for (const [index, el] of nodes.current) {
        const h = el.offsetHeight;
        if (h > 0 && Math.abs((heights.current[index] ?? 0) - h) > 0.5) {
          heights.current[index] = h;
          changed = true;
        }
      }
      if (changed) setVersion((v) => v + 1);
    });
  }, []);

  const readScroll = useCallback(() => {
    const host = hostRef.current;
    if (!host) return;
    const parent = scrollParentOf(host);
    const rect = host.getBoundingClientRect();
    const box = parent ? parent.getBoundingClientRect() : { top: 0, bottom: window.innerHeight, height: window.innerHeight };
    const top = parent ? rect.top - box.top : rect.top;
    setListTop(top);
    setScroll(parent ? parent.scrollTop : window.scrollY);
    setView({ top: 0, height: parent ? parent.clientHeight : window.innerHeight });
  }, []);

  useLayoutEffect(() => {
    readScroll();
    const host = hostRef.current;
    const parent = scrollParentOf(host);
    const target: HTMLElement | Window = parent ?? window;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        readScroll();
      });
    };
    target.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const ro = new ResizeObserver(onScroll);
    if (host) ro.observe(host);
    return () => {
      target.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      ro.disconnect();
    };
  }, [readScroll]);

  /* The visible window, in the list's own coordinates. */
  const from = Math.max(0, scroll - listTop);
  const rows = useMemo<Row[]>(() => {
    if (count === 0) return [];
    const end = from + view.height;
    /* a binary search for the first row whose bottom edge is past the top of the window */
    let lo = 0;
    let hi = count - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (offsets[mid + 1] > from) hi = mid;
      else lo = mid + 1;
    }
    const first = Math.max(0, lo - overscan);
    const out: Row[] = [];
    for (let i = first; i < count; i += 1) {
      if (offsets[i] > end + estimate * overscan) break;
      out.push({ index: i, top: offsets[i], height: (heights.current[i] ?? estimate) });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, from, view.height, offsets, estimate, overscan, version]);

  useEffect(() => {
    if (!onNearEnd || count === 0) return;
    if (from + view.height >= total - view.height) onNearEnd();
  }, [from, view.height, total, count, onNearEnd]);

  /* Rows are measured before the browser paints, so the window lands on real heights instead of the estimate:
     a row that draws taller than it was guessed is corrected inside the same frame, and the list never moves
     after it has been seen. The frame-after pass stays for a row that grows later, such as an image arriving. */
  useLayoutEffect(() => {
    if (!nodes.current.size) return;
    let changed = false;
    for (const [index, el] of nodes.current) {
      const h = el.offsetHeight;
      if (h > 0 && Math.abs((heights.current[index] ?? 0) - h) > 0.5) {
        heights.current[index] = h;
        changed = true;
      }
    }
    if (changed) setVersion((v) => v + 1);
  }, [rows]);

  useEffect(() => {
    if (nodes.current.size) remeasure();
  }, [rows, remeasure]);

  const setNode = useCallback((index: number) => (el: HTMLDivElement | null) => {
    if (el) nodes.current.set(index, el);
    else nodes.current.delete(index);
  }, []);

  const Tag = tag as React.ElementType;
  const RowTag = rowTag as React.ElementType;
  return (
    <Tag
      ref={(el: HTMLElement | null) => {
        hostRef.current = el as HTMLDivElement | null;
      }}
      className={className}
      style={{ position: 'relative', height: total }}
      aria-label={label || undefined}
    >
      {rows.map((r) => (
        <RowTag
          key={rowKey ? rowKey(r.index) : r.index}
          ref={setNode(r.index)}
          style={{ position: 'absolute', top: r.top, insetInlineStart: 0, insetInlineEnd: 0 }}
        >
          {row(r.index)}
        </RowTag>
      ))}
    </Tag>
  );
}

/** True while the screen is in the heavy mode. Kept here so every list asks the same question. */
export function useHeavy(): boolean {
  return false;
}
