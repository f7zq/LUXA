/* The interface fonts have no colour emoji glyphs: drawn as text, every emoji falls back to a flat one-colour
   shape. These twelve are drawn from bundled Twemoji artwork instead (CC-BY 4.0, see public/emoji/ATTRIBUTION.txt),
   so a heart looks like a heart in both languages and both themes. */
const FILES: Record<string, string> = {
  '❤': '2764',
  '😂': '1f602',
  '😮': '1f62e',
  '😢': '1f622',
  '👍': '1f44d',
  '👌': '1f44c',
  '😍': '1f60d',
  '😀': '1f600',
  '😊': '1f60a',
  '😉': '1f609',
  '😎': '1f60e',
  '⭐': '2b50',
};

export function Emoji({ char, size = 20 }: { char: string; size?: number }) {
  const file = FILES[char];
  if (!file) return <span>{char}</span>;
  return (
    <img
      src={`/emoji/${file}.svg`}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className="inline-block align-[-0.15em] select-none"
    />
  );
}
