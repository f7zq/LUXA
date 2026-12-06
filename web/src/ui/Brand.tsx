import { Link } from 'react-router-dom';
import { LogoMark } from './icons';
import { useI18n } from '../i18n';

/** The LUXA lockup: mark tile plus wordmark and the approved tagline. One link, never a button.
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
  const tile = size === 'lg' ? 'h-12 w-12 rounded-[15px]' : 'h-10 w-10 rounded-[13px]';
  const word = size === 'lg' ? 'text-[26px]' : 'text-[22px]';
  const tileTone = gold ? 'border-transparent bg-goldgrad shadow-gold' : 'border-line bg-surface2';
  const markTone = gold ? 'text-goldMarkInk' : 'text-ink';
  return (
    <Link to="/" className={'flex items-center gap-2.5 ' + (center ? 'justify-center' : '')} aria-label={t.app.name}>
      <span className={'grid place-items-center border ' + tile + ' ' + tileTone}>
        <span className={markTone + ' [&_svg]:h-[22px] [&_svg]:w-[22px] [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:stroke-[2] [&_svg]:[stroke-linecap:round]'}>
          <LogoMark />
        </span>
      </span>
      <span className="flex flex-col items-start gap-0.5">
        <span className={'font-en font-bold leading-none tracking-[0.16em] ' + (overPhoto ? 'text-photoInk ' : 'text-ink ') + word}>
          {t.app.name}
        </span>
        <span className={'font-en text-[7px] leading-none tracking-[0.2em] ' + (overPhoto ? 'text-photoInk/80' : 'text-ink2')}>
          {t.app.tagline}
        </span>
      </span>
    </Link>
  );
}
