// One badge, drawn: the shape says which family it belongs to (a crown for a founder, a gem or a shield for the
// rare ones, a moon or a star for the secrets), and the ring repeats it in the small size on a profile.
// Colours come from the tokens only, so light and dark both work.
export type BadgeShape = 'crown' | 'gem' | 'shield' | 'moon' | 'star' | 'medal';

const SHAPES: Record<string, BadgeShape> = {
  founder: 'crown',
  rare_perfect: 'gem',
  rare_200: 'shield',
  night_owl: 'moon',
  streak_100: 'star',
};

export const badgeShape = (code: string): BadgeShape => SHAPES[code] ?? 'medal';
export const badgeFamily = (code: string): 'founder' | 'rare' | 'secret' | 'plain' => {
  const s = badgeShape(code);
  return s === 'crown' ? 'founder' : s === 'gem' || s === 'shield' ? 'rare' : s === 'moon' || s === 'star' ? 'secret' : 'plain';
};

type Part = { d: string; fill: boolean };

const DRAW: Record<BadgeShape, Part[]> = {
  crown: [
    { d: 'M8 44h48l-4-22-12 9-8-15-8 15-12-9-4 22z', fill: true },
    { d: 'M10 46h44v6H10z', fill: true },
  ],
  gem: [
    { d: 'M32 6l18 12v20L32 58 14 38V18L32 6z', fill: false },
    { d: 'M32 6v52M14 18l36 20M50 18 14 38', fill: false },
  ],
  shield: [
    { d: 'M32 6l20 7v18c0 12-9 20-20 27C21 51 12 43 12 31V13l20-7z', fill: false },
    { d: 'M32 16l3.4 7.4 8 .8-6 5.5 1.7 7.9L32 33.8l-7.1 3.8 1.7-7.9-6-5.5 8-.8L32 16z', fill: true },
  ],
  moon: [
    { d: 'M40 10a20 20 0 1 0 12 30A22 22 0 0 1 40 10z', fill: true },
    { d: 'M47 17a2.5 2.5 0 1 0 .1 0', fill: true },
    { d: 'M52 26a1.6 1.6 0 1 0 .1 0', fill: true },
  ],
  star: [{ d: 'M32 6l7.6 16.4 17.4 1.8-13 11.6 3.8 17.2L32 44.6 16.2 53l3.8-17.2-13-11.6 17.4-1.8L32 6z', fill: true }],
  medal: [
    { d: 'M24 8h16l-5 12h-6L24 8z', fill: true },
    { d: 'M32 18a14 14 0 1 1 0 28 14 14 0 0 1 0-28z', fill: false },
    { d: 'M32 26l2.6 5.6 6 .6-4.5 4 1.3 5.8L32 39.2l-5.4 2.8 1.3-5.8-4.5-4 6-.6L32 26z', fill: true },
  ],
};

export function BadgeIcon({ code }: { code: string }) {
  const shape = badgeShape(code);
  const family = badgeFamily(code);
  return (
    <span className={'bic fam-' + family} data-shape={shape} aria-hidden="true">
      <svg viewBox="0 0 64 64" focusable="false">
        {DRAW[shape].map((p, i) => (
          <path key={i} d={p.d} fill={p.fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        ))}
      </svg>
    </span>
  );
}
