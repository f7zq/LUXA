import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { Toast } from '../ui/Toast';
import { useI18n } from '../i18n';
import { SettingsTabs } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';

/* 44 · 45 — /sessions. الأجهزة المسجّل دخولها: الجهاز الحالي بيتعلّم عليه، وكل جهاز تاني ليه «إنهاء الجلسة»،
   وفيه زرار بينهي الباقي كله. الإنهاء بيشيل الصف فعلاً، مش بيقول تم وهو سايب الحاجة زي ما هي. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

type Session = { id: string; nameAr: string; nameEn: string; whenAr: string; whenEn: string; current?: boolean };

/* The device row describes the browser that is reading the page, from its own user agent. A list of invented
   phones with invented times would be a claim about the account that nothing here can back, so the screen
   shows this device and says plainly that other devices need a server. */
function osName(lang: string): string {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (/iPhone/.test(ua)) return lang === 'ar' ? 'آيفون' : 'iPhone';
  if (/iPad/.test(ua)) return lang === 'ar' ? 'آيباد' : 'iPad';
  if (/Android/.test(ua)) return lang === 'ar' ? 'أندرويد' : 'Android';
  if (/Windows/.test(ua)) return lang === 'ar' ? 'ويندوز' : 'Windows';
  if (/Mac OS X/.test(ua)) return lang === 'ar' ? 'ماك' : 'Mac';
  if (/Linux/.test(ua)) return lang === 'ar' ? 'لينكس' : 'Linux';
  return '';
}

function browserName(): string {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\//.test(ua)) return 'Opera';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return '';
}

function deviceLabel(lang: string): string {
  const parts = [osName(lang), browserName()].filter(Boolean);
  return parts.length ? parts.join(' · ') : lang === 'ar' ? 'هذا الجهاز' : 'This device';
}

function nowLabel(lang: string): string {
  const time = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { hour: 'numeric', minute: '2-digit' }).format(new Date());
  return lang === 'ar' ? `الآن ${time}` : `now ${time}`;
}

export function Sessions() {
  const { t, lang } = useI18n();
  const d = t.sessions;
  const [rows, setRows] = useState<Session[]>(() => [
    { id: 'x1', nameAr: deviceLabel('ar'), nameEn: deviceLabel('en'), whenAr: nowLabel('ar'), whenEn: nowLabel('en'), current: true },
  ]);
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };

  const name = (s: Session) => (lang === 'ar' ? s.nameAr : s.nameEn);
  const when = (s: Session) => (lang === 'ar' ? s.whenAr : s.whenEn);

  const end = (id: string) => {
    setRows((rs) => rs.filter((r) => r.id !== id));
    say(d.ended);
  };
  const endOthers = () => {
    setRows((rs) => rs.filter((r) => r.current));
    say(d.endedAll);
  };

  const others = rows.filter((r) => !r.current).length;

  return (
    <Shell path="/sessions" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{d.title}</h1>}>
      <div className="flex flex-col gap-3">
        <Eyebrow ar="" en={d.kicker} />

        <SettingsTabs path="/sessions" />

        <section className="card flex flex-col p-0">
          {rows.map((s) => (
            <div key={s.id} className="flex items-center gap-2.5 border-t border-line px-3.5 py-3 first:border-t-0">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
                <Icon name="device" size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{name(s)}</b>
                <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] text-ink3">{fill(d.lastActive, { when: when(s) })}</span>
              </div>
              {s.current ? (
                <span className="flex-none rounded-full border border-gold/50 px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                  {d.thisDevice}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => end(s.id)}
                  className="flex-none rounded-full border border-line px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2 hover:text-ink"
                >
                  {d.endSession}
                </button>
              )}
            </div>
          ))}
        </section>

        {others === 0 ? (
          <p data-empty className="m-0 rounded-[10px] border border-line bg-surface px-3.5 py-3 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.9] text-ink3">
            {d.otherNote}
          </p>
        ) : (
          <button
            type="button"
            onClick={endOthers}
            className="min-h-11 rounded-[10px] border border-line bg-surface px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink"
          >
            {d.endOthers}
          </button>
        )}
      </div>
      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
