import { useI18n } from '../i18n';

/* The label that rides above a line. The interface speaks Arabic, so in Arabic the label is the Arabic term and
   the English caps kicker the mockups carried is gone; in English the same place carries the English wording. */
export function Eyebrow({ ar, en, className = '' }: { ar: string; en?: string; className?: string }) {
  const { lang } = useI18n();
  const label = lang === 'ar' ? ar : (en ?? '');
  if (!label) return null;
  return <b className={'block text-[calc(11px*var(--ui-scale,1))] font-bold leading-tight text-goldBright ' + className}>{label}</b>;
}
