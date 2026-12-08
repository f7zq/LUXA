import { useState } from 'react';
import { DisabledNote } from '../ui/DisabledNote';
import { Link } from 'react-router-dom';
import { useAdminCopy } from './copy';
import { useStore } from '../store';
import { STRESS_COUNTS, stressData } from '../content/stress';

/* اختبار الحمل — the switch the owner presses to see the site under a real load.
   One button builds the heavy dataset and puts it in front of every screen; the other takes it away again.
   The line under the buttons states exactly how much is loaded, built from the same numbers the dataset uses. */

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

const countsText = (tpl: string) =>
  fill(tpl, {
    posts: STRESS_COUNTS.posts.toLocaleString('en-US'),
    comments: STRESS_COUNTS.comments.toLocaleString('en-US'),
    stories: STRESS_COUNTS.stories,
    messages: STRESS_COUNTS.messages.toLocaleString('en-US'),
    members: STRESS_COUNTS.members.toLocaleString('en-US'),
    notices: STRESS_COUNTS.notices.toLocaleString('en-US'),
  });

export function AdminStress() {
  const c = useAdminCopy();
  const d = c.stress;
  const { s, setStress } = useStore();
  const [busy, setBusy] = useState<'load' | 'clear' | null>(null);
  const [ms, setMs] = useState<number | null>(null);
  const on = s.stress === true;

  const load = () => {
    setBusy('load');
    /* the build runs after the button has had a frame to show its working state, so the click is not a frozen
       second with nothing on screen */
    window.setTimeout(() => {
      const started = performance.now();
      stressData();
      setMs(Math.round(performance.now() - started));
      setStress(true);
      setBusy(null);
    }, 30);
  };

  const clear = () => {
    setBusy('clear');
    window.setTimeout(() => {
      setStress(false);
      setMs(null);
      setBusy(null);
    }, 30);
  };

  return (
    <section className="card flex flex-col gap-2 p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{d.title}</b>
        <span
          className={
            'ms-auto flex-none rounded-full border px-2.5 py-0.5 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
            (on ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line bg-surface2 text-ink3')
          }
        >
          {on ? d.stateOn : d.stateOff}
        </span>
      </div>
      <p className="m-0 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink2">{d.lead}</p>
      <p className="m-0 rounded-[9px] border border-line bg-surface2 px-3 py-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">
        {countsText(d.counts)}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={load}
          disabled={busy !== null}
          className={
            'min-h-9 rounded-[9px] px-3.5 text-[calc(11px*var(--ui-scale,1))] font-bold ' +
            (busy !== null ? 'cursor-not-allowed bg-surface2 text-ink3' : 'bg-goldgrad text-goldInk')
          }
        >
          {busy === 'load' ? d.working : d.load}
        </button>
        <button
          type="button"
          onClick={clear}
          disabled={busy !== null || !on}
          className={
            'min-h-9 rounded-[9px] border px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
            (!on || busy !== null ? 'cursor-not-allowed border-line text-ink3' : 'border-gold/45 text-goldBright')
          }
        >
          {busy === 'clear' ? d.working : d.clear}
        </button>
        {on ? (
          <Link to="/" className="text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright no-underline">
            {d.open}
          </Link>
        ) : null}
      </div>
      {!on && busy === null ? <DisabledNote text={d.offNote} /> : null}
      {ms !== null ? (
        <span dir="rtl" className="text-[calc(10px*var(--ui-scale,1))] text-ink3">
          {fill(d.built, { ms })}
        </span>
      ) : null}
      <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.note}</span>
    </section>
  );
}
