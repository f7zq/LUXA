import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { Brand } from '../ui/Brand';
import { PrefsSwitch } from '../ui/PrefsSwitch';
import { AccountSteps } from '../ui/AccountSteps';
import { useI18n } from '../i18n';
import { ageYears } from '../birth';
import { writeLocal } from '../lib/storage';

/* الخطوة الأخيرة: كل البيانات أُخذت عند إنشاء الحساب، وهنا يختار العضو فقط ظهوره في لوحة
   المتصدرين. القاصر — بعد إقرار ولي الأمر عند التسجيل — يرى تذكير وضع الأطفال. */
export function Welcome() {
  const { t, lang } = useI18n();
  const d = t.welcome;
  const levels = t.onboarding.levels;
  /* The level chosen here is the same choice the questions screen asks for, so it is kept where that screen reads it. */
  const readLevel = () => {
    try {
      const raw = localStorage.getItem('luxa.onboarding.v1');
      const kept = raw ? JSON.parse(raw) : null;
      return typeof kept?.level === 'number' ? kept.level : 0;
    } catch {
      return 0;
    }
  };
  const go = useNavigate();
  const { s, finishProfile } = useStore();
  const [hide, setHide] = useState(false);
  const [level, setLevel] = useState(readLevel);
  const pickLevel = (i: number) => {
    setLevel(i);
    try {
      const raw = localStorage.getItem('luxa.onboarding.v1');
      const kept = raw ? JSON.parse(raw) : {};
      writeLocal('luxa.onboarding.v1', JSON.stringify({ ...kept, level: i, lang, at: Date.now() }));
    } catch {
      /* storage can be off; the choice then lasts for this screen only */
    }
  };

  if (!s.account?.contactConfirmed) return <Navigate to="/register" replace />;
  if (s.signedIn && s.account?.profileComplete) return <Navigate to="/" replace />;

  const minor = ageYears(s.profile.birthDate) < 18 && !!s.profile.birthDate;

  return (
    <div className="relative min-h-screen bg-page">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72"
        style={{ background: 'radial-gradient(65% 100% at 50% 0%, color-mix(in srgb, var(--gold) 13%, transparent), transparent)' }}
      />
      <header className="relative z-10 mx-auto flex w-full max-w-[430px] items-center justify-between px-5 pt-5">
        <Brand gold />
        <PrefsSwitch />
      </header>

      <main className="relative z-10 mx-auto w-full max-w-[430px] px-5 pb-12 pt-5">
        <div className="rounded-[18px] border border-line bg-surface p-5 shadow-pop">
          <AccountSteps current={3} />
          <h1 className="m-0 mt-4 text-center text-title font-bold text-ink">{d.title}</h1>

          <div className="mt-5 flex flex-col gap-2">
            <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.pickTitle}</b>
            <span className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3">{d.pickSub}</span>
            <div className="flex flex-wrap gap-1.5">
              {levels.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={level === i}
                  onClick={() => pickLevel(i)}
                  className={
                    'min-h-[44px] rounded-full border px-3.5 text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' +
                    (level === i ? 'border-transparent bg-goldgrad text-goldInk' : 'border-line bg-surface2 text-ink2')
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="m-0 rounded-[10px] border border-line bg-surface2 px-3 py-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink2">
              {d.pickNow.replace('{level}', levels[level])} {d.pickEffect}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={!hide}
            onClick={() => setHide((v) => !v)}
            className="mt-5 flex items-center justify-start gap-2 py-1"
          >
            <span
              className={
                'relative h-5 w-9 flex-none rounded-full border ' +
                (!hide ? 'border-transparent bg-goldgrad' : 'border-line bg-surface2')
              }
            >
              <span
                className={
                  'absolute top-[2px] h-[14px] w-[14px] rounded-full transition-all ' +
                  (!hide ? 'start-[2px] bg-goldInk' : 'start-[18px] bg-ink3')
                }
              />
            </span>
            <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{t.accountFlow.leaderboard}</span>
          </button>

          {minor ? <p className="m-0 mt-3 rounded-[10px] border border-line bg-surface2 p-2.5 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.minorNote}</p> : null}

          <button
            type="button"
            onClick={() => {
              finishProfile({ leaderboard: !hide });
              go('/onboarding');
            }}
            className="mt-4 h-12 w-full rounded-[10px] bg-goldgrad px-4 text-[calc(13px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
          >
            {d.save}
          </button>
        </div>
      </main>
    </div>
  );
}
