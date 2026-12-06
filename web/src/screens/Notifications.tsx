import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';

/* 10 · 23 — الإشعارات. كل حاجة شغالة: الضغط على إشعار بيعلّمه مقروء، «علّم الكل مقروء» بيصفّر
   العداد، تاب التفضيلات بيعرض بطاقات التفضيل، وساعات الهدوء ووقت التذكير بيتغيّروا فعلاً. */

export function Notifications() {
  const { t } = useI18n();
  const n = t.notifications;
  const [items, setItems] = useState(n.items.map((x) => ({ ...x })));
  const [tab, setTab] = useState<'activity' | 'prefs'>('activity');
  const [quiet, setQuiet] = useState(true);
  const [reminder, setReminder] = useState('20:00');
  const [toast, setToast] = useState('');

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };

  const unread = items.filter((i) => i.unread).length;

  const quietCard = (
    <section className="card flex flex-col gap-2 p-3.5">
      <h2 className="m-0 text-sm2 font-bold text-ink">{n.quiet.title}</h2>
      <p className="m-0 text-[11px] leading-[1.9] text-ink3">{n.quiet.sub}</p>
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-semibold text-ink2">
          {n.quiet.from} 23:00 {n.quiet.to} 07:00
        </span>
        <button
          type="button"
          aria-pressed={quiet}
          onClick={() => {
            setQuiet((v) => !v);
            say(quiet ? n.quiet.offToast : n.quiet.onToast);
          }}
          className={
            'h-8 rounded-full px-3 text-[11px] font-bold ' +
            (quiet ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface2 text-ink2')
          }
        >
          {quiet ? n.quiet.on : n.quiet.off}
        </button>
      </div>
    </section>
  );

  const reminderCard = (
    <section className="card flex flex-col gap-2 p-3.5">
      <h2 className="m-0 text-sm2 font-bold text-ink">{n.reminder.title}</h2>
      <p className="m-0 text-[11px] leading-[1.9] text-ink3">{n.reminder.sub}</p>
      <div className="mt-1 flex items-center gap-2">
        {['18:00', '20:00', '22:00'].map((slot) => (
          <button
            key={slot}
            type="button"
            aria-pressed={reminder === slot}
            onClick={() => {
              setReminder(slot);
              say(n.reminder.saved);
            }}
            className={
              'h-8 flex-1 rounded-full text-[11px] font-bold ' +
              (reminder === slot ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface2 text-ink2')
            }
          >
            {slot}
          </button>
        ))}
      </div>
    </section>
  );

  return (
    <Shell path="/notifications">
      <div className="flex flex-col gap-3">
        <header className="flex items-start justify-between gap-2 pt-1">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 text-title font-bold text-ink">{n.title}</h1>
            <span className="text-[11px] text-ink3">
              {unread} {n.unreadUnit}
            </span>
          </div>
          <button
            type="button"
            disabled={unread === 0}
            onClick={() => {
              setItems((list) => list.map((i) => ({ ...i, unread: false })));
              say(n.markedAll);
            }}
            className={
              'h-8 flex-none rounded-full border px-3 text-[11px] font-semibold ' +
              (unread === 0 ? 'cursor-not-allowed border-line text-ink3' : 'border-gold/45 text-goldBright')
            }
          >
            {n.markAll}
          </button>
        </header>

        <div className="flex gap-1.5 rounded-full border border-line bg-surface2 p-1 lg:w-[230px] lg:self-end">
          {(['activity', 'prefs'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={tab === k}
              onClick={() => setTab(k)}
              className={
                'h-8 flex-1 rounded-full text-[11.5px] font-semibold ' + (tab === k ? 'bg-goldgrad text-goldInk' : 'text-ink2')
              }
            >
              {n.tabs[k]}
            </button>
          ))}
        </div>

        {tab === 'activity' ? (
          <>
            <section className="card divide-y divide-line overflow-hidden p-0">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (!item.unread) return;
                    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, unread: false } : i)));
                    say(n.markedOne);
                  }}
                  className="flex w-full items-start gap-2.5 px-3.5 py-3 text-start"
                >
                  <span className="mt-2 flex w-2 flex-none justify-center">
                    {item.unread ? <span className="h-1.5 w-1.5 rounded-full bg-gold" /> : null}
                  </span>
                  <span
                    className={
                      'grid h-9 w-9 flex-none place-items-center rounded-full border text-[11px] font-bold ' +
                      (item.unread ? 'border-gold/50 bg-surface3 text-goldBright' : 'border-line bg-surface2 text-ink2')
                    }
                  >
                    {item.initials}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={'block truncate text-[12px] font-bold ' + (item.unread ? 'text-goldBright' : 'text-ink')}>
                      {item.name}
                    </span>
                    <span className="block text-[11.5px] leading-[1.8] text-ink2">{item.text}</span>
                    {item.sub ? <span className="block text-[10px] text-ink3">{item.sub}</span> : null}
                    <span className="mt-0.5 block text-[10px] text-ink3">{item.time}</span>
                  </span>
                </button>
              ))}
            </section>

            <div className="grid gap-3 lg:grid-cols-2">
              {quietCard}
              <div className="hidden lg:block">{reminderCard}</div>
            </div>
          </>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {quietCard}
            {reminderCard}
          </div>
        )}
      </div>
      {toast ? <Toast text={toast} icon="bell" /> : null}
    </Shell>
  );
}
