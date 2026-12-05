// Emoji for user-written text only (posts and comments). It inserts into the field; the length cap still applies.
// Code points, not literals: the interface itself stays emoji-free.
import { useState } from 'react';
import { useSettings } from '../settings';

const CODES = [0x1f600, 0x1f602, 0x1f60a, 0x1f60d, 0x1f914, 0x1f60e, 0x1f622, 0x1f620, 0x1f44d, 0x1f44f, 0x1f64f, 0x1f4aa, 0x1f389, 0x1f525, 0x2764, 0x2b50, 0x1f4da, 0x270f, 0x1f4a1, 0x2705, 0x1f3c6, 0x1f31f, 0x1f680, 0x1f64c];
const GLYPHS = CODES.map((c) => String.fromCodePoint(c) + (c === 0x2764 || c === 0x2b50 || c === 0x270f || c === 0x2705 ? '\ufe0f' : ''));

export function EmojiPicker({ value, max, onChange }: { value: string; max: number; onChange: (v: string) => void }) {
  const { t } = useSettings();
  const [open, setOpen] = useState(false);
  const add = (g: string) => { if (value.length + g.length <= max) onChange(value + g); };
  return (
    <div className="emojiwrap">
      <button type="button" className="btn ghost sm" aria-expanded={open} onClick={() => setOpen(!open)}>{t('emojiOpen')}</button>
      {open ? (
        <div className="emojigrid" role="group" aria-label={t('emojiOpen')}>
          {GLYPHS.map((g) => <button key={g} type="button" className="emojibtn" aria-label={g} onClick={() => add(g)}>{g}</button>)}
        </div>
      ) : null}
    </div>
  );
}
