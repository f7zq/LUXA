// Word of the day on the home page: public read, same word for everyone for one Cairo day. Hidden when the server has none.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { wordOfDay, type Wotd } from './api';

export function WordOfDay() {
  const { t } = useSettings();
  const [w, setW] = useState<Wotd | null>(null);
  useEffect(() => { let on = true; wordOfDay().then((r) => { if (on) setW(r); }).catch(() => undefined); return () => { on = false; }; }, []);
  if (!w || !w.found) return null;
  return (
    <section className="card stack" aria-label={t('wotdTitle')}>
      <span className="muted tiny">{t('wotdTitle')}</span>
      <div className="row between"><b dir="ltr">{w.word}</b><span>{w.ar}</span></div>
      {w.ipa ? <span className="muted tiny" dir="ltr">{w.ipa}</span> : null}
      {w.example ? <p className="muted tiny" dir="ltr">{w.example}</p> : null}
    </section>
  );
}
