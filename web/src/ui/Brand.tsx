import { Link } from 'react-router-dom';
import { LogoMark } from './icons';
import { app } from '../content/strings';

/** The LUXA lockup: mark tile plus wordmark and the approved tagline. One link, never a button.
    `gold` is for the signed-out screens, where the logo is the only gold mark on the page. */
export function Brand({ size = 'md', center = false, gold = false }: { size?: 'md' | 'lg'; center?: boolean; gold?: boolean }) {
  const tile = size === 'lg' ? 'h-12 w-12 rounded-[15px]' : 'h-10 w-10 rounded-[13px]';
  const word = size === 'lg' ? 'text-[26px]' : 'text-[22px]';
  const tileTone = gold ? 'border-transparent bg-goldgrad shadow-gold' : 'border-line bg-surface2';
  const markTone = gold ? 'text-[#17130a]' : 'text-ink';
  return (
    <Link to="/" className={'flex items-center gap-2.5 ' + (center ? 'justify-center' : '')} aria-label={app.name}>
      <span className={'grid place-items-center border ' + tile + ' ' + tileTone}>
        <span className={markTone + ' [&_svg]:h-[22px] [&_svg]:w-[22px] [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:stroke-[2] [&_svg]:[stroke-linecap:round]'}>
          <LogoMark />
        </span>
      </span>
      <span className="flex flex-col items-start gap-0.5">
        <span className={'font-en font-bold leading-none tracking-[0.16em] text-white ' + word}>{app.name}</span>
        <span className="font-en text-[7px] leading-none tracking-[0.2em] text-ink3">{app.tagline}</span>
      </span>
    </Link>
  );
}
