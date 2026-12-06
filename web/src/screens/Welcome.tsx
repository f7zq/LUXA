import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brand } from '../ui/Brand';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';

/* 42 · 43 — /welcome. أول شاشة بعد التسجيل: يكمّل بياناته (صورة، اسم، ميلاد، بلد، محافظة) ويختار
   ظهوره في لوحة المتصدرين. كل حقل بيتغيّر فعلًا، والصورة بتتعرض قبل الحفظ. */

const DEFAULTS = { name: 'مصطفى الجوهري', birth: '2003', country: 'مصر', city: 'قنا' };

export function Welcome() {
  const { t } = useI18n();
  const d = t.welcome;
  const go = useNavigate();
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(DEFAULTS.name);
  const [birth, setBirth] = useState(DEFAULTS.birth);
  const [country, setCountry] = useState(DEFAULTS.country);
  const [city, setCity] = useState(DEFAULTS.city);
  const [photo, setPhoto] = useState('');
  const [hide, setHide] = useState(true);

  const field =
    'h-10 w-full rounded-[9px] border border-line bg-surface2 px-3 text-[11.5px] text-ink outline-none focus:border-gold/60';

  return (
    <div className="min-h-screen bg-page px-4 pb-10 pt-24 md:py-16">
      <div className="mx-auto flex w-full max-w-[340px] flex-col gap-4 md:max-w-[405px] md:rounded-[18px] md:border md:border-line md:bg-surface md:p-6">
        <div className="flex justify-center">
          <Brand gold />
        </div>

        <h1 className="m-0 pt-2 text-center text-[17px] font-bold text-ink">{d.title}</h1>

        <div className="flex flex-col items-start gap-1.5">
          <span className="text-[10px] font-semibold text-ink3">{d.photoLabel}</span>
          <div className="flex w-full items-center justify-start gap-2">
            <button
              type="button"
              onClick={() => file.current?.click()}
              aria-label={d.changePhoto}
              className="grid h-11 w-11 flex-none place-items-center overflow-hidden rounded-full border border-gold/50 text-goldBright"
            >
              {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <Icon name="user" size={16} />}
            </button>
            <button
              type="button"
              onClick={() => file.current?.click()}
              className="min-h-9 rounded-full border border-line bg-surface px-3.5 text-[10.5px] font-bold text-ink"
            >
              {d.changePhoto}
            </button>
            <input
              ref={file}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setPhoto(URL.createObjectURL(f));
              }}
            />
          </div>
        </div>

        <label className="flex flex-col items-start gap-1.5">
          <span className="text-[10px] font-semibold text-ink3">{d.nameLabel}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className={field} />
        </label>

        <div className="flex gap-2">
          <label className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
            <span className="text-[10px] font-semibold text-ink3">{d.birthLabel}</span>
            <input value={birth} onChange={(e) => setBirth(e.target.value)} inputMode="numeric" className={field} />
          </label>
          <label className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
            <span className="text-[10px] font-semibold text-ink3">{d.countryLabel}</span>
            <input value={country} onChange={(e) => setCountry(e.target.value)} className={field} />
          </label>
        </div>

        <label className="flex flex-col items-start gap-1.5">
          <span className="text-[10px] font-semibold text-ink3">{d.govLabel}</span>
          <input value={city} onChange={(e) => setCity(e.target.value)} className={field} />
        </label>

        <button
          type="button"
          role="switch"
          aria-checked={hide}
          onClick={() => setHide((v) => !v)}
          className="flex items-center justify-start gap-2 py-1"
        >
          <span
            className={
              'relative h-5 w-9 flex-none rounded-full border ' +
              (hide ? 'border-transparent bg-goldgrad' : 'border-line bg-surface2')
            }
          >
            <span
              className={
                'absolute top-[2px] h-[14px] w-[14px] rounded-full transition-all ' +
                (hide ? 'start-[2px] bg-goldInk' : 'start-[18px] bg-ink3')
              }
            />
          </span>
          <span className="text-[10.5px] text-ink3">{d.hideLabel}</span>
        </button>

        <span className="text-[9.5px] leading-[1.7] text-ink3">{d.minorNote}</span>

        <button
          type="button"
          onClick={() => go('/')}
          className="mt-1 min-h-11 rounded-[10px] bg-goldgrad px-4 text-[11.5px] font-bold text-goldInk"
        >
          {d.save}
        </button>
      </div>
    </div>
  );
}
