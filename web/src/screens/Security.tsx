import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { Toast } from '../ui/Toast';
import { useI18n } from '../i18n';
import { SettingsTabs } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';

/* 46 · 47 — /security. التحقق بخطوتين: حالة مفعل/متوقف بتتغيّر من الزرار الذهبي، وعدّاد أكواد الاسترجاع
   بيتصفّر لأكواد جديدة. مفيش نصوص إنجليزية جوّه الكومبوننت. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

const CODE_COUNT = 8;

export function Security() {
  const { t } = useI18n();
  const d = t.security;
  const [on, setOn] = useState(true);
  const [codes, setCodes] = useState(CODE_COUNT);
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };

  const toggle = () => {
    const next = !on;
    setOn(next);
    say(next ? d.onDone : d.offDone);
  };

  const regen = () => {
    setCodes(CODE_COUNT);
    say(fill(d.regenDone, { n: CODE_COUNT }));
  };

  return (
    <Shell path="/security" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{d.title}</h1>}>
      <div className="flex flex-col gap-3">
        <Eyebrow ar="" en={d.kicker} />

        <SettingsTabs path="/security" />

        <section className="card flex flex-col p-0">
          <div className="flex items-center gap-2.5 px-3.5 py-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
              <Icon name="shield" size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.title}</b>
              <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.twoStepSub}</span>
            </div>
            <span
              className={
                'flex-none rounded-full border px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
                (on ? 'border-gold/50 text-goldBright' : 'border-line text-ink3')
              }
            >
              {on ? d.on : d.off}
            </span>
          </div>

          <div className="flex items-center gap-2.5 border-t border-line px-3.5 py-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
              <Icon name="key" size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.recoveryTitle}</b>
              <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.recoverySub}</span>
            </div>
            <span className="flex-none rounded-full border border-line px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
              {fill(d.codesLeft, { n: codes })}
            </span>
          </div>
        </section>

        <button
          type="button"
          onClick={regen}
          className="min-h-11 rounded-[10px] bg-goldgrad px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk"
        >
          {d.regen}
        </button>
        {/* Turning protection off is never the primary action on this screen: it sits under the primary and
            keeps a quiet danger outline only while it is the button that removes something. */}
        <button
          type="button"
          onClick={toggle}
          className={
            'min-h-11 rounded-[10px] border px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold ' +
            (on ? 'border-danger/50 bg-danger/[0.06] text-danger' : 'border-line bg-surface2 text-ink')
          }
        >
          {on ? d.turnOff : d.turnOn}
        </button>
      </div>
      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
