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
          <li key={label} className="flex min-w-0 flex-1 items-start" aria-current={active ? 'step' : undefined}>
            <span className="flex min-w-0 flex-col items-center gap-1">
              <span
                className={
                  'grid h-6 w-6 place-items-center rounded-full border text-[10px] font-bold ' +
                  (done || active ? 'border-gold bg-goldgrad text-goldInk' : 'border-line bg-surface2 text-ink3')
                }
              >
                {done ? <Icon name="check" size={11} /> : <span aria-hidden="true">{fmt.format(n)}</span>}
                <span className="sr-only">{label}</span>
              </span>
              <span className={'max-w-full truncate text-center text-[9px] leading-tight ' + (active ? 'font-bold text-goldBright' : 'text-ink3')}>
                {label}
              </span>
            </span>
            {n < 3 ? <span className={'mx-1 mt-3 h-px flex-1 ' + (done ? 'bg-gold' : 'bg-line')} aria-hidden="true" /> : null}
          </li>
        );
      })}
    </ol>
  );
}
