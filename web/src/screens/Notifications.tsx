import { useMemo, useState } from 'react';
import { DisabledNote } from '../ui/DisabledNote';
import { Link } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { useStore } from '../store';
import { Icon } from '../ui/icons';
import { typeOn, type NotifType } from '../notify';
import { useStored } from '../lib/useStored';
import type { IconName } from '../ui/icons';
import { stressData } from '../content/stress';
import { StressStrip } from './stressParts';

/* 10 · 23 — الإشعارات. كل حاجة شغالة: الضغط على إشعار بيعلّمه مقروء، «علّم الكل مقروء» بيصفّر
   العداد، تاب التفضيلات بيعرض بطاقات التفضيل، وساعات الهدوء ووقت التذكير بيتغيّروا فعلاً. */

/* Each notice opens the screen it is about: a comment or a mention lands in the community hub, the streak
   warning on the lesson path, the workshop on the community centre. */
/* One mark per kind of notice: a comment, a follow, a mention, a reply, the streak warning and an announcement
   each keep their own symbol and colour, so the column reads as a list of kinds instead of four loose shapes. */
const LOOK: Record<string, { icon: IconName; tone: string }> = {
  comment: { icon: 'comment', tone: 'border-gold/45 bg-gold/[0.08] text-goldBright' },
  follow: { icon: 'user', tone: 'border-ok/45 bg-ok/10 text-ok' },
  mention: { icon: 'quote', tone: 'border-gold/45 bg-gold/[0.08] text-goldBright' },
  reply: { icon: 'reply', tone: 'border-gold/45 bg-gold/[0.08] text-goldBright' },
  streak: { icon: 'flame', tone: 'border-danger/45 bg-danger/10 text-danger' },
  system: { icon: 'bell', tone: 'border-line bg-surface2 text-ink2' },
};

/* Which kind each sample notice is: the kind picks the mark, and the id is the same in every language. */
const KIND: Record<string, string> = {
  n1: 'comment',
  n2: 'follow',
  n3: 'mention',
  n4: 'reply',
  n5: 'streak',
  n6: 'system',
};

const DEST: Record<string, string> = {
  n1: '/community/hub',
  n2: '/communities',
  n3: '/community/hub',
  n4: '/community/hub',
  n5: '/learn',
  n6: '/communities',
};

export function Notifications() {
  const { t, lang } = useI18n();
  const n = t.notifications;
  const { s, readNotifs } = useStore();
  /* The reminder hour is the learning settings' own value, so this card and that screen show the same time. */
  const [learn, setLearn] = useStored<{ hour?: string; reminder?: boolean }>('luxa-learn-ia', {});
  /* The same key the settings write and the pop-ups read: the column, the pop-ups and the settings never disagree. */
  const [prefs, setPrefs] = useStored<{ quietOn?: boolean; quietFrom?: string; quietTo?: string; types?: Record<string, boolean> }>('luxa-notif-ia', {});
  type Row = { id: string; name: string; text: string; sub?: string; time: string; unread: boolean; kind?: string; handle?: string };
  const items = useMemo<Row[]>(() => {
    /* A real account has no notifications until something actually happens on it, so the column is empty. */
    if (!s.stress) return [];
    /* the heavy set's thousand notices, in the shape this column already draws */
    const fmt = new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: 'numeric' });
    const typeOf: Record<string, NotifType> = { comment: 'comments', reply: 'comments', follow: 'followers', mention: 'mentions', system: 'announce' };
    return stressData().notices.filter((x) => typeOn(typeOf[x.kind] ?? 'announce', prefs)).map((x) => ({
      id: x.id,
      name: x.name,
      text: x.text,
      sub: x.sub,
      time: fmt.format(new Date(x.at)),
      unread: x.unread && !s.notifRead.includes(x.id),
      kind: x.kind,
      handle: x.handle,
    }));
  }, [s.stress, s.notifRead, n.items, prefs, lang]);
  const [tab, setTab] = useState<'activity' | 'prefs'>('activity');
  /* Sixty notices at a time, with the next sixty a press away: a thousand rows do not all have to be in the page
     for the reader to reach the end of them. */
  const [shown, setShown] = useState(60);
  /* The notices that name a member point at that member, so the name and the mark above it open the member's page. */
  const quiet = prefs.quietOn !== false;
  const reminder = learn.hour ?? '19:00';
  const [toast, setToast] = useState('');

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };

  const unread = items.filter((i) => i.unread).length;

  const quietCard = (
    <section className="card flex flex-col gap-2 p-3.5">
      <h2 className="m-0 text-sm2 font-bold text-ink">{n.quiet.title}</h2>
      <p className="m-0 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink3">{n.quiet.sub}</p>
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2">
          {n.quiet.from} <bdi dir="ltr">{prefs.quietFrom ?? '23:00'}</bdi> {n.quiet.to} <bdi dir="ltr">{prefs.quietTo ?? '07:00'}</bdi>
        </span>
        <button
          type="button"
          aria-pressed={quiet}
          onClick={() => {
            setPrefs({ ...prefs, quietOn: !quiet });
            say(quiet ? n.quiet.offToast : n.quiet.onToast);
          }}
          className={
            'h-8 rounded-full px-3 text-[calc(11px*var(--ui-scale,1))] font-bold ' +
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
      <p className="m-0 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink3">{n.reminder.sub}</p>
      <div className="mt-1 flex items-center gap-2">
        {['18:00', '20:00', '22:00'].map((slot) => (
          <button
            key={slot}
            type="button"
            aria-pressed={reminder === slot}
            onClick={() => {
              setLearn({ ...learn, hour: slot, reminder: true });
              say(n.reminder.saved);
            }}
            className={
              'h-8 flex-1 rounded-full text-[calc(11px*var(--ui-scale,1))] font-bold ' +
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
    <Shell
      path="/notifications"
      head={
        <>
          <h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{n.title}</h1>
          <span className="ms-auto hidden flex-none text-[calc(11px*var(--ui-scale,1))] text-ink3 sm:inline">
            {unread} {n.unreadUnit}
          </span>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <StressStrip />

        <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={unread === 0}
          onClick={() => {
            readNotifs(items.map((i) => i.id));
            say(n.markedAll);
          }}
          className={
            'h-8 flex-none rounded-full border px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
            (unread === 0 ? 'cursor-not-allowed border-line text-ink3' : 'border-gold/45 text-goldBright')
          }
        >
          {n.markAll}
        </button>
        <div className="flex flex-1 gap-1.5 rounded-full border border-line bg-surface2 p-1 lg:w-[230px] lg:flex-none lg:self-end">
          {(['activity', 'prefs'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={tab === k}
              onClick={() => setTab(k)}
              className={
                'h-8 flex-1 rounded-full text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' + (tab === k ? 'bg-goldgrad text-goldInk' : 'text-ink2')
              }
            >
              {n.tabs[k]}
            </button>
          ))}
        </div>
        </div>
        {unread === 0 ? <DisabledNote text={t.whyOff.allRead} /> : null}

        {tab === 'activity' ? (
          <>
            {items.length === 0 ? (
              <p className="m-0 rounded-[10px] border border-line bg-surface px-3.5 py-4 text-center text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink3">
                {n.none}
              </p>
            ) : null}
            <section className={'card divide-y divide-line overflow-hidden p-0' + (items.length === 0 ? ' hidden' : '')}>
              {items.slice(0, shown).map((item) => {
                const mark = () => {
                  if (!item.unread) return;
                  readNotifs([item.id]);
                };
                const dest = DEST[item.id] ?? '/notifications';
                const tone = (LOOK[KIND[item.id] ?? item.kind ?? ''] ?? LOOK.system).tone;
                const glyph = (LOOK[KIND[item.id] ?? item.kind ?? ''] ?? LOOK.system).icon;
                return (
                  <div key={item.id} className="flex w-full items-start gap-2.5 px-3.5 py-3">
                    {/* The row opens the notice it carries, all of it: icon, name, text and time. The name is a
                        label here, not a second destination, so a tap never leaves the notice for a profile. */}
                    <span className="mt-2 flex w-2 flex-none justify-center">
                      {item.unread ? <span className="h-1.5 w-1.5 rounded-full bg-gold" /> : null}
                    </span>
                    <Link to={dest} onClick={mark} className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span className={'grid h-9 w-9 flex-none place-items-center rounded-full border ' + tone}>
                        <Icon name={glyph} size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={'block truncate text-[calc(12px*var(--ui-scale,1))] font-bold ' + (item.unread ? 'text-goldBright' : 'text-ink')}>
                          {item.name}
                        </span>
                        <span className="mt-0.5 block text-[calc(11.5px*var(--ui-scale,1))] leading-[1.8] text-ink2">{item.text}</span>
                        {item.sub ? <span className="block text-[calc(10px*var(--ui-scale,1))] text-ink3">{item.sub}</span> : null}
                        <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] text-ink3">{item.time}</span>
                      </span>
                    </Link>
                  </div>
                );
              })}
            </section>

            {items.length > shown ? (
              <button
                type="button"
                onClick={() => setShown((n) => n + 60)}
                className="min-h-9 w-full rounded-[10px] border border-line bg-surface2 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
              >
                {t.stress.more} · <span className="font-en text-ink3">{items.length - shown}</span>
              </button>
            ) : items.length > 60 ? (
              <p className="m-0 text-center text-[calc(10px*var(--ui-scale,1))] text-ink3">{t.stress.end}</p>
            ) : null}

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
