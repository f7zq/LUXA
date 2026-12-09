import { writeLocal } from './lib/storage';
/* إشعارات النظام الحقيقية: نوتيفيكيشن من المتصفح لما التاب مش في المقدمة، وباب-أب جوه الموقع
   لكل حدث. النوع بيحترم تفضيلات الإشعارات المحفوظة، فلو النوع مقفول مفيش باب-أب ولا نوتيفيكيشن. */

export type NotifyKind = 'comments' | 'followers' | 'likes' | 'messages' | 'announce' | 'learning';
export type NotifyPayload = { id: string; title: string; body: string; kind: NotifyKind };

type Listener = (payload: NotifyPayload) => void;
const listeners = new Set<Listener>();

export function onPopup(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/* One key, luxa-notif-ia, written by the notification settings and read here. Nothing else decides whether a
   notice shows: the master switch, the twelve types, the digest, the quiet hours and the timed pause all live in it. */
export type NotifType =
  | 'comments' | 'likes' | 'followers' | 'mentions' | 'messages' | 'friends'
  | 'rooms' | 'community' | 'challenges' | 'learning' | 'announce' | 'invoices';

type Prefs = {
  inapp?: boolean;
  rhythm?: string;
  digestHour?: string;
  quietOn?: boolean;
  quietFrom?: string;
  quietTo?: string;
  pauseUntil?: string;
  types?: Partial<Record<NotifType, boolean>>;
};

const TYPE_DEFAULTS: Record<NotifType, boolean> = {
  comments: true, likes: true, followers: true, mentions: true, messages: true, friends: true,
  rooms: false, community: true, challenges: false, learning: true, announce: true, invoices: true,
};

export function readPrefs(): Prefs {
  try {
    const raw = window.localStorage.getItem('luxa-notif-ia');
    return raw ? (JSON.parse(raw) as Prefs) : {};
  } catch {
    return {};
  }
}

const minutes = (hhmm: string | undefined, fallback: number) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
};

export function typeOn(type: NotifType, p: Prefs = readPrefs()) {
  return (p.types?.[type] ?? TYPE_DEFAULTS[type]) !== false;
}

/** Whether a notice of this type may show at this moment. Billing notices are never held back by a pause, the
    quiet hours or the digest, as the pause line in settings says. */
export function notifAllowed(type: NotifType, at: Date = new Date()): boolean {
  const p = readPrefs();
  if (!typeOn(type, p)) return false;
  if (p.inapp === false) return false;
  if (type === 'invoices') return true;
  if (p.pauseUntil && new Date(p.pauseUntil).getTime() > at.getTime()) return false;
  const now = at.getHours() * 60 + at.getMinutes();
  if (p.quietOn) {
    const from = minutes(p.quietFrom, 23 * 60);
    const to = minutes(p.quietTo, 7 * 60);
    const inside = from <= to ? now >= from && now < to : now >= from || now < to;
    if (inside) return false;
  }
  if (p.rhythm === 'digest') {
    const start = minutes(p.digestHour, 20 * 60);
    if (!(now >= start && now < start + 60)) return false;
  }
  return true;
}

const KIND_TYPE: Record<NotifyKind, NotifType> = { comments: 'comments', followers: 'followers', likes: 'likes', messages: 'messages', announce: 'announce', learning: 'learning' };

export function permissionState(): 'unsupported' | 'default' | 'granted' | 'denied' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission as 'default' | 'granted' | 'denied';
}

export async function askPermission(): Promise<'unsupported' | 'default' | 'granted' | 'denied'> {
  if (permissionState() === 'unsupported') return 'unsupported';
  const result = await Notification.requestPermission();
  return result as 'default' | 'granted' | 'denied';
}

export function pushNotification(payload: NotifyPayload): boolean {
  if (!notifAllowed(KIND_TYPE[payload.kind])) return false;
  listeners.forEach((fn) => fn(payload));
  if (permissionState() === 'granted' && document.hidden) {
    const system = new Notification(payload.title, {
      body: payload.body,
      icon: '/icons/favicon-v2.svg',
      tag: payload.id,
    });
    system.onclick = () => {
      window.focus();
      system.close();
      window.location.assign('/notifications');
    };
  }
  return true;
}

/* The daily learning reminder. One time (luxa-learn-ia hour), one switch (reminder) and the chosen weekdays
   (luxa-learn-days, 0 = Sunday), all written by the learning settings. It fires once a day, inside the hour that
   starts at the chosen time, and only while the site is open. */
export function learningReminderDue(at: Date = new Date()): boolean {
  try {
    const raw = window.localStorage.getItem('luxa-learn-ia');
    const learn = raw ? (JSON.parse(raw) as { reminder?: boolean; hour?: string }) : {};
    if (learn.reminder === false) return false;
    const daysRaw = window.localStorage.getItem('luxa-learn-days');
    const days = daysRaw ? (JSON.parse(daysRaw) as number[]) : [0, 1, 2, 3, 4, 5, 6];
    if (!days.includes(at.getDay())) return false;
    const start = minutes(learn.hour, 19 * 60);
    const now = at.getHours() * 60 + at.getMinutes();
    if (!(now >= start && now < start + 60)) return false;
    const today = at.toLocaleDateString('en-CA');
    return window.localStorage.getItem('luxa-reminder-last') !== today;
  } catch {
    return false;
  }
}

export function markLearningReminder(at: Date = new Date()) {
  try {
    writeLocal('luxa-reminder-last', at.toLocaleDateString('en-CA'));
  } catch {
    /* a browser that refuses storage simply asks again next minute */
  }
}
