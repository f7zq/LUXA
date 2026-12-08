import { useI18n } from '../i18n';
import { Icon } from './icons';

/* The three account steps at the head of each account screen: account, confirmation code, then the
   remaining details. Done steps get a check, the current one is gold, and the numbers follow the
   on-screen language. */
export function AccountSteps({ current }: { current: 1 | 2 | 3 }) {
  const { t, lang } = useI18n();
  const d = t.accountFlow;
  const labels = [d.stepAccount, d.stepVerify, d.stepProfile];
  const fmt = new Intl.NumberFormat(lang, { useGrouping: false });
  return (
    <ol className="m-0 flex list-none items-start p-0">
      {labels.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={label} className="flex min-w-0 flex-1 flex-col items-center gap-1" aria-current={active ? 'step' : undefined}>
            <span className="flex w-full items-center">
              <span
                className={
                  'grid h-6 w-6 flex-none place-items-center rounded-full border text-[calc(10px*var(--ui-scale,1))] font-bold ' +
                  (done || active ? 'border-gold bg-goldgrad text-goldInk' : 'border-line bg-surface2 text-ink3')
                }
              >
                {done ? <Icon name="check" size={11} /> : <span aria-hidden="true">{fmt.format(n)}</span>}
                <span className="sr-only">{label}</span>
              </span>
              {n < 3 ? <span className={'mx-1 h-px flex-1 ' + (done ? 'bg-gold' : 'bg-line')} aria-hidden="true" /> : null}
            </span>
            {/* The label sits under the whole step, not inside the dot's column, so a longer step name has the
                full width to wrap into instead of being cut off at 390 px. */}
            <span className={'w-full text-balance px-0.5 text-center text-[calc(9px*var(--ui-scale,1))] leading-tight ' + (active ? 'font-bold text-goldBright' : 'text-ink3')}>
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
