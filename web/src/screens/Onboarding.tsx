import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { PrefsSwitch } from '../ui/PrefsSwitch';
import { num } from '../lib/numbers';
import { writeLocal } from '../lib/storage';

/* The last step after the account is ready: language, what the member wants to see first, and the level they
   start from. Everything here is local — the choices are kept in this browser and the screen can be skipped. */
const KEY = 'luxa.onboarding.v1';

export function Onboarding() {
  const { t, lang } = useI18n();
  const d = t.onboarding;
  const nav = useNavigate();
  /* The start screen already asked for the level, so the questions screen opens on the same answer. */
  const [level, setLevel] = useState(() => {
    try {
      const raw = localStorage.getItem(KEY);
      const kept = raw ? JSON.parse(raw) : null;
      return typeof kept?.level === 'number' ? kept.level : 0;
    } catch {
      return 0;
    }
  });
  /* الأقسام تُقرأ من الحفظ نفسه، فما يُعدَّل في الإعدادات يظهر هنا لا يُلغى باختيار قديم. */
  const [picked, setPicked] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(KEY);
      const kept = raw ? JSON.parse(raw) : null;
      return Array.isArray(kept?.interests) ? kept.interests : [0, 2];
    } catch {
      return [0, 2];
    }
  });
  /* الخطة اليومية: المدة المختارة تُكتب في الخلاصة، ويُحفظ الاختيار مع بقية إجابات التعريف. */
  /* المدة هي نفس «الهدف اليومي» في /settings/learning: تُقرأ منه وتُكتب فيه، فلا رقمان لخطة واحدة. */
  const [minutes, setMinutes] = useState(() => {
    try {
      const raw = localStorage.getItem('luxa-learn-ia');
      const kept = raw ? JSON.parse(raw) : null;
      return typeof kept?.goal === 'number' ? kept.goal : 15;
    } catch {
      return 15;
    }
  });

  const toggle = (i: number) => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));

  const finish = (go: string) => {
    try {
      writeLocal(KEY, JSON.stringify({ level, interests: picked, minutes, lang, at: Date.now() }));
      const rawLearn = localStorage.getItem('luxa-learn-ia');
      const keptLearn = rawLearn ? JSON.parse(rawLearn) : {};
      writeLocal('luxa-learn-ia', JSON.stringify({ ...keptLearn, goal: minutes }));
    } catch {
      /* storage can be off; the choices then last for this screen only */
    }
    nav(go);
  };

  return (
    <Shell path="/onboarding">
      <div className="flex flex-col gap-3 pb-2">
        <header className="pt-1 text-center">
          <h1 className="m-0 text-title font-bold text-ink">{d.title}</h1>
          <p className="m-0 mt-2 text-meta leading-[1.9] text-ink2">{d.sub}</p>
        </header>

        <section className="card flex flex-col gap-2 p-3.5">
          <b className="text-sm2 font-bold text-ink">{d.langTitle}</b>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{lang === 'ar' ? 'العربية' : 'English'}</span>
            <PrefsSwitch />
          </div>
        </section>

        <section className="card flex flex-col gap-2.5 p-3.5">
          <b className="text-sm2 font-bold text-ink">{d.interestsTitle}</b>
          <div className="flex flex-wrap gap-1.5">
            {d.interests.map((label, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={picked.includes(i)}
                onClick={() => toggle(i)}
                className={
                  'rounded-full border px-3 py-1.5 text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' +
                  (picked.includes(i) ? 'border-transparent bg-goldgrad text-goldInk' : 'border-line bg-surface2 text-ink2')
                }
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="card flex flex-col gap-2.5 p-3.5">
          <b className="text-sm2 font-bold text-ink">{d.levelTitle}</b>
          <div className="flex flex-col gap-1.5">
            {d.levels.map((label, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={level === i}
                onClick={() => setLevel(i)}
                className={
                  'flex items-center justify-between rounded-[10px] border px-3 py-2.5 text-[calc(12px*var(--ui-scale,1))] font-semibold ' +
                  (level === i ? 'border-gold/60 bg-gold/[0.09] text-goldBright' : 'border-line bg-surface2 text-ink2')
                }
              >
                {label}
                <span className={'h-3.5 w-3.5 rounded-full border ' + (level === i ? 'border-gold bg-gold' : 'border-line')} />
              </button>
            ))}
          </div>
        </section>

        <section className="card flex flex-col gap-2.5 p-3.5">
          <b className="text-sm2 font-bold text-ink">{d.minutesTitle}</b>
          <div className="flex flex-wrap gap-1.5">
            {d.minutes.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={minutes === m}
                onClick={() => setMinutes(m)}
                className={
                  'rounded-full border px-3.5 py-1.5 text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' +
                  (minutes === m ? 'border-transparent bg-goldgrad text-goldInk' : 'border-line bg-surface2 text-ink2')
                }
              >
                {num(m, lang)}
              </button>
            ))}
          </div>
        </section>

        {/* الخلاصة تقول الخطة بالتفصيل من الاختيارات نفسها، فتتغيّر مع كل اختيار قبل البدء */}
        <section className="card flex flex-col gap-1.5 p-3.5">
          <b className="text-sm2 font-bold text-ink">{d.planTitle}</b>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">
            <li>{d.planLevel.replace('{x}', d.levels[level] ?? d.levels[0])}</li>
            <li>{d.planMinutes.replace('{n}', num(minutes, lang))}</li>
            <li>
              {picked.length === 0
                ? d.planNoPick
                : d.planFirst.replace('{x}', picked.map((i) => d.interests[i]).filter(Boolean).join('، '))}
            </li>
            <li>{d.planWhere}</li>
          </ul>
        </section>

        <button
          type="button"
          onClick={() => finish('/')}
          className="h-11 w-full rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
        >
          {d.start}
        </button>
        <button type="button" onClick={() => finish('/')} className="min-h-6 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink3">
          {d.skip}
        </button>
      </div>
    </Shell>
  );
}
