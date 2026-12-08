import { useEffect, useMemo, useRef, useState } from 'react';

/* One panel for every emoji in the app: categories on top, a search that reads Arabic and English names, a skin
   tone that only touches the hands, a quick row for the reactions people reach for most, and arrow-key movement
   through the grid so the whole panel works without a pointer. */

type Item = { char: string; ar: string; en: string; tone?: boolean };
type Group = { key: string; label: string; items: Item[] };

const TONES = ['', '\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}'];

const GROUPS: Group[] = [
  {
    key: 'faces',
    label: 'faces',
    items: [
      { char: '😀', ar: 'ضحكة', en: 'grin' },
      { char: '😄', ar: 'فرح', en: 'happy' },
      { char: '😊', ar: 'ابتسامة', en: 'smile' },
      { char: '🙂', ar: 'هادئ', en: 'slight smile' },
      { char: '😉', ar: 'غمزة', en: 'wink' },
      { char: '😍', ar: 'إعجاب', en: 'love eyes' },
      { char: '🥰', ar: 'حب', en: 'hearts face' },
      { char: '😘', ar: 'قبلة', en: 'kiss' },
      { char: '😋', ar: 'لذيذ', en: 'yum' },
      { char: '😜', ar: 'مشاغبة', en: 'playful' },
      { char: '🤔', ar: 'تفكير', en: 'thinking' },
      { char: '😐', ar: 'محايد', en: 'neutral' },
      { char: '😴', ar: 'نوم', en: 'sleep' },
      { char: '😢', ar: 'حزن', en: 'sad' },
      { char: '😭', ar: 'بكاء', en: 'cry' },
      { char: '😮', ar: 'دهشة', en: 'wow' },
      { char: '😡', ar: 'غضب', en: 'angry' },
      { char: '🥳', ar: 'احتفال', en: 'party' },
      { char: '😎', ar: 'نظارة', en: 'cool' },
      { char: '🤩', ar: 'انبهار', en: 'star eyes' },
    ],
  },
  {
    key: 'hands',
    label: 'hands',
    items: [
      { char: '👍', ar: 'موافق', en: 'thumbs up', tone: true },
      { char: '👎', ar: 'غير موافق', en: 'thumbs down', tone: true },
      { char: '👌', ar: 'تمام', en: 'ok', tone: true },
      { char: '✌', ar: 'نصر', en: 'peace', tone: true },
      { char: '🤞', ar: 'حظ', en: 'fingers crossed', tone: true },
      { char: '🤙', ar: 'اتصل بي', en: 'call me', tone: true },
      { char: '👏', ar: 'تصفيق', en: 'clap', tone: true },
      { char: '🙌', ar: 'رفع اليدين', en: 'raise hands', tone: true },
      { char: '🙏', ar: 'شكرًا', en: 'thanks', tone: true },
      { char: '💪', ar: 'قوة', en: 'strong', tone: true },
      { char: '👋', ar: 'تحية', en: 'wave', tone: true },
      { char: '🤝', ar: 'اتفاق', en: 'handshake', tone: true },
      { char: '✍', ar: 'كتابة', en: 'writing', tone: true },
    ],
  },
  {
    key: 'hearts',
    label: 'hearts',
    items: [
      { char: '❤', ar: 'قلب', en: 'heart' },
      { char: '🧡', ar: 'قلب برتقالي', en: 'orange heart' },
      { char: '💛', ar: 'قلب أصفر', en: 'yellow heart' },
      { char: '💚', ar: 'قلب أخضر', en: 'green heart' },
      { char: '💙', ar: 'قلب أزرق', en: 'blue heart' },
      { char: '💜', ar: 'قلب بنفسجي', en: 'purple heart' },
      { char: '🤍', ar: 'قلب أبيض', en: 'white heart' },
      { char: '💔', ar: 'قلب مكسور', en: 'broken heart' },
      { char: '💯', ar: 'مئة', en: 'hundred' },
      { char: '✨', ar: 'لمعان', en: 'sparkles' },
      { char: '⭐', ar: 'نجمة', en: 'star' },
      { char: '🔥', ar: 'نار', en: 'fire' },
      { char: '✅', ar: 'صح', en: 'check' },
      { char: '❌', ar: 'خطأ', en: 'cross' },
    ],
  },
  {
    key: 'things',
    label: 'things',
    items: [
      { char: '🎉', ar: 'احتفال', en: 'party popper' },
      { char: '🎁', ar: 'هدية', en: 'gift' },
      { char: '📚', ar: 'كتب', en: 'books' },
      { char: '📝', ar: 'ملاحظة', en: 'note' },
      { char: '✏', ar: 'قلم', en: 'pencil' },
      { char: '🔔', ar: 'جرس', en: 'bell' },
      { char: '⏰', ar: 'منبّه', en: 'alarm' },
      { char: '💡', ar: 'فكرة', en: 'idea' },
      { char: '☕', ar: 'قهوة', en: 'coffee' },
      { char: '🍎', ar: 'تفاحة', en: 'apple' },
      { char: '🌙', ar: 'قمر', en: 'moon' },
      { char: '🌸', ar: 'زهرة', en: 'flower' },
      { char: '🚀', ar: 'صاروخ', en: 'rocket' },
    ],
  },
];

const QUICK = ['❤', '😂', '😮', '👍', '🔥', '🎉'];

export type EmojiLabels = {
  title: string;
  search: string;
  tone: string;
  quick: string;
  empty: string;
  faces: string;
  hands: string;
  hearts: string;
  things: string;
};

type LabelDict = {
  emojiTitle: string;
  emojiSearch: string;
  emojiTone: string;
  emojiQuick: string;
  emojiEmpty: string;
  emojiFaces: string;
  emojiHands: string;
  emojiHearts: string;
  emojiThings: string;
};

/* Both the conversation and the post feed build the same labels from their own dictionary slice, so the two
   places cannot drift into two panels. */
export function emojiLabelsOf(m: LabelDict): EmojiLabels {
  return {
    title: m.emojiTitle,
    search: m.emojiSearch,
    tone: m.emojiTone,
    quick: m.emojiQuick,
    empty: m.emojiEmpty,
    faces: m.emojiFaces,
    hands: m.emojiHands,
    hearts: m.emojiHearts,
    things: m.emojiThings,
  };
}

export function EmojiPanel({ labels, onPick, onClose }: { labels: EmojiLabels; onPick: (char: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState(GROUPS[0].key);
  const [q, setQ] = useState('');
  const [tone, setTone] = useState(0);
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (needle) return GROUPS.flatMap((g) => g.items).filter((i) => i.ar.includes(needle) || i.en.toLowerCase().includes(needle));
    return GROUPS.find((g) => g.key === tab)?.items ?? [];
  }, [q, tab]);

  const char = (i: Item) => (i.tone && tone ? i.char + TONES[tone] : i.char);

  useEffect(() => {
    setActive(0);
    refs.current[0]?.focus();
  }, [tab, q]);

  const move = (next: number) => {
    if (!list.length) return;
    const i = (next + list.length) % list.length;
    setActive(i);
    refs.current[i]?.focus();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') move(active - 1);
    else if (e.key === 'ArrowLeft') move(active + 1);
    else if (e.key === 'ArrowDown') move(active + 6);
    else if (e.key === 'ArrowUp') move(active - 6);
    else if (e.key === 'Home') move(0);
    else if (e.key === 'End') move(list.length - 1);
    else if (e.key === 'Escape') onClose();
    else return;
    e.preventDefault();
  };

  return (
    <div data-emoji-panel className="w-[268px] rounded-[12px] border border-line bg-surface2 p-2 shadow-pop" onKeyDown={onKey}>
      <div className="flex items-center justify-between gap-1">
        <span className="text-[calc(10px*var(--ui-scale,1))] font-bold text-ink2">{labels.title}</span>
        <button type="button" aria-label={labels.title} onClick={onClose} className="hit44 grid h-6 w-6 place-items-center text-ink3">
          ×
        </button>
      </div>

      <input
        data-emoji-search
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label={labels.search}
        placeholder={labels.search}
        className="mt-1.5 h-8 w-full rounded-full border border-line bg-surface3 px-3 text-[calc(11px*var(--ui-scale,1))] text-ink placeholder:text-ink3"
      />

      <div className="mt-1.5 flex items-center gap-1" role="tablist" aria-label={labels.title}>
        {GROUPS.map((g) => (
          <button
            key={g.key}
            type="button"
            role="tab"
            data-emoji-tab={g.key}
            aria-selected={tab === g.key && !q}
            onClick={() => {
              setQ('');
              setTab(g.key);
            }}
            className={
              'hit44 flex-1 rounded-full px-1 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
              (tab === g.key && !q ? 'bg-gold/[0.12] text-goldBright' : 'text-ink3 hover:bg-surface3')
            }
          >
            {labels[g.label as 'faces' | 'hands' | 'hearts' | 'things']}
          </button>
        ))}
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-1">
        <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{labels.tone}</span>
        <span className="flex items-center gap-0.5" role="radiogroup" aria-label={labels.tone}>
          {TONES.map((t, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={tone === i}
              aria-label={labels.tone + ' ' + (i + 1)}
              data-emoji-tone={i}
              onClick={() => setTone(i)}
              className={
                'hit44 font-emoji grid h-5 w-5 place-items-center rounded-full border text-[calc(10px*var(--ui-scale,1))] ' +
                (tone === i ? 'border-gold text-goldBright' : 'border-line text-ink3')
              }
            >
              {'👍' + t}
            </button>
          ))}
        </span>
      </div>

      <div className="mt-1.5">
        <span className="block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{labels.quick}</span>
        <div className="mt-0.5 grid grid-cols-6 gap-0.5">
          {QUICK.map((c) => (
            <button key={c} type="button" data-emoji-quick={c} onClick={() => onPick(c)} className="hit44 grid h-8 w-8 place-items-center rounded-[8px] hover:bg-surface3">
              <span className="font-emoji text-[15px] leading-none">{c}</span>
            </button>
          ))}
        </div>
      </div>

      {list.length ? (
        <div data-emoji-grid className="mt-1.5 grid max-h-[170px] grid-cols-6 gap-0.5 overflow-y-auto">
          {list.map((i, idx) => (
            <button
              key={i.char + i.en}
              ref={(el) => {
                refs.current[idx] = el;
              }}
              type="button"
              tabIndex={idx === active ? 0 : -1}
              data-emoji={char(i)}
              aria-label={i.ar}
              onClick={() => onPick(char(i))}
              className="hit44 grid h-8 w-8 place-items-center rounded-[8px] hover:bg-surface3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            >
              <span className="font-emoji text-[17px] leading-none">{char(i)}</span>
            </button>
          ))}
        </div>
      ) : (
        <p data-emoji-empty className="m-0 mt-2 text-center text-[calc(10px*var(--ui-scale,1))] text-ink3">
          {labels.empty}
        </p>
      )}
    </div>
  );
}
