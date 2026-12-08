import { Icon } from '../ui/icons';
import { imgFailed } from '../ui/img';
import { useI18n } from '../i18n';
import { ofCountNum } from '../lib/numbers';

/* Shared pieces for the training screens: head with a counter and progress, the media card that holds the
   word, the rows card for the numbers, and the two answer buttons. */

/* The title of a training screen rides in the shell's one-row header, so the head here carries the counter, the
   term and the progress bar only. */
export function TrainHead({ kicker, index, total }: { kicker: string; index: number; total: number }) {
  const { lang } = useI18n();
  const pct = Math.round((index / Math.max(total, 1)) * 100);
  /* The letter-spaced caps treatment is for a Latin label. Arabic joins its letters, so spacing them pulls the
     word apart, and the Arabic label carries no case at all. */
  const latin = /[A-Za-z]/.test(kicker);
  return (
    <header className="flex flex-col gap-1.5 pt-1">
      <div className="flex items-end justify-end gap-3">
        <span className="text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2" dir="ltr">
          {ofCountNum(index, total, lang)}
        </span>
      </div>
      <span className={'text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright ' + (latin ? 'uppercase tracking-[0.18em]' : '')}>{kicker}</span>
      <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-surface2">
        <div className="h-full rounded-full bg-goldgrad" style={{ width: pct + '%' }} />
      </div>
    </header>
  );
}

export function MediaCard({
  src,
  word,
  phonetic,
  onPlay,
  playLabel,
  level,
  playing = false,
}: {
  src: string;
  word: string;
  phonetic: string;
  onPlay: () => void;
  playLabel: string;
  level?: string;
  /* A button that is reading aloud shows a stop, so the same tap can end it. */
  playing?: boolean;
}) {
  return (
    <section className="relative overflow-hidden rounded-[14px] border border-line">
      <img loading="lazy" decoding="async" onError={imgFailed} src={src} alt="" className="h-[210px] w-full object-cover lg:h-[300px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/20" />
      <button
        type="button"
        onClick={onPlay}
        aria-label={playLabel}
        aria-pressed={playing}
        data-speak={playing ? 'on' : 'off'}
        className={
          'absolute end-3 top-3 grid h-9 w-9 place-items-center rounded-full border bg-black/35 backdrop-blur ' +
          (playing ? 'border-gold/80 text-goldBright' : 'border-white/40 text-white')
        }
      >
        <Icon name={playing ? 'stop' : 'play'} size={14} />
      </button>
      {level ? (
        <span className="absolute bottom-3 end-3 rounded-full border border-white/35 bg-black/35 px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-white backdrop-blur">
          {level}
        </span>
      ) : null}
      <div className={"absolute inset-x-3 bottom-3 flex flex-col items-start gap-0.5 text-white" + (level ? " pe-12" : "")}>
        <b className="text-[calc(26px*var(--ui-scale,1))] font-bold leading-tight" dir="ltr">
          {word}
        </b>
        <span
          className="font-en text-[calc(11px*var(--ui-scale,1))] text-white/80"
          dir="ltr"
          style={{ unicodeBidi: 'isolate-override', direction: 'ltr' }}
        >
          {phonetic}
        </span>
      </div>
    </section>
  );
}

export function RowsCard({
  title,
  kicker,
  rows,
}: {
  title: string;
  kicker?: string;
  rows: readonly { id: string; label: string; value: string }[];
}) {
  return (
    <section className="rounded-[12px] border border-line bg-surface px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{title}</h2>
        {kicker ? <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{kicker}</span> : null}
      </div>
      <ul className="m-0 mt-1 flex list-none flex-col p-0">
        {rows.map((row, i) => (
          <li key={row.id} className={'flex items-center justify-between gap-3 py-2 ' + (i ? 'border-t border-line' : '')}>
            <span className="text-[calc(11px*var(--ui-scale,1))] text-ink3">{row.label}</span>
            <span className="text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">{row.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TrainActions({ left, right }: { left: { label: string; onClick: () => void }; right: { label: string; onClick: () => void } }) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={left.onClick}
        className="h-11 flex-1 rounded-[11px] border border-line bg-surface2 text-[calc(12px*var(--ui-scale,1))] font-semibold text-ink2"
      >
        {left.label}
      </button>
      <button
        type="button"
        onClick={right.onClick}
        className="h-11 flex-1 rounded-[11px] bg-goldgrad text-[calc(12px*var(--ui-scale,1))] font-bold text-goldInk"
      >
        {right.label}
      </button>
    </div>
  );
}
