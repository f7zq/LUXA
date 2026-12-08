/* A search that finds nothing offers the nearest word the index does carry, so a mistyped letter does not end in
   an empty screen. The distance is plain edit distance, and the allowance grows with the length of what was typed:
   one edit for a short word, two for a longer one. Nothing is invented: the offer is always a word the index holds. */

function distance(a: string, b: string): number {
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    const cur = [i];
    for (let j = 1; j <= n; j += 1) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

/** The closest word to what was typed, or null when nothing is close enough or the word is already known. */
export function nearest(typed: string, words: string[]): string | null {
  const t = typed.trim().toLowerCase();
  if (t.length < 2) return null;
  const limit = t.length <= 4 ? 1 : 2;
  let best: { w: string; d: number } | null = null;
  for (const raw of words) {
    const w = raw.trim();
    if (!w || w.toLowerCase() === t) continue;
    if (Math.abs(w.length - t.length) > limit) continue;
    const d = distance(t, w.toLowerCase());
    if (d > 0 && d <= limit && (!best || d < best.d)) best = { w, d };
  }
  return best ? best.w : null;
}
