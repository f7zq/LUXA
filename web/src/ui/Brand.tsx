import { Link } from 'react-router-dom';
import { LogoMark } from './icons';
import { useI18n } from '../i18n';

/** The Kalimira lockup: the K mark plus the wordmark. One link, never a button.
    `gold` is for the signed-out screens, where the logo is the only gold mark on the page.
    `overPhoto` keeps the wordmark light when the lockup sits on the photograph. */
export function Brand({
  size = 'md',
  center = false,
  gold = false,
  overPhoto = false,
}: {
  size?: 'md' | 'lg';
  center?: boolean;
  gold?: boolean;
  overPhoto?: boolean;
}) {
  const { t } = useI18n();
  const word = size === 'lg' ? 'text-[calc(26px*var(--ui-scale,1))]' : 'text-[calc(20px*var(--ui-scale,1))]';
  /* No tile behind the mark: the K stands on its own beside the wordmark at the size the old glyph had, so the
     lockup keeps its weight without turning into a badge. */
  const mark = size === 'lg' ? 'h-[30px] w-[30px]' : 'h-[22px] w-[22px]';
  return (
    <Link to="/" className={'hit44 flex min-h-6 items-center gap-2 ' + (center ? 'justify-center' : '')} aria-label={t.app.name}>
      <span className={(gold ? 'text-goldBright' : 'text-gold') + ' [&_svg]:block ' + mark}>
        <LogoMark />
      </span>
      <span className={'font-en font-bold leading-none tracking-[0.14em] ' + (overPhoto ? 'text-photoInk ' : 'text-ink ') + word}>
        {t.app.name}
      </span>
    </Link>
  );
}
