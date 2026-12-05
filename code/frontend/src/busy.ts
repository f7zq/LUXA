// How many requests are in flight. The loading bar reads it; the api layer is the only writer.
let n = 0;
const subs = new Set<() => void>();
export const busyCount = (): number => n;
export const busySubscribe = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function busyTrack<T>(p: Promise<T>): Promise<T> {
  n++; subs.forEach((f) => f());
  const done = () => { n = Math.max(0, n - 1); subs.forEach((f) => f()); };
  p.then(done, done);
  return p;
}
