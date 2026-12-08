/* إشعارات النظام الحقيقية: نوتيفيكيشن من المتصفح لما التاب مش في المقدمة، وباب-أب جوه الموقع
   لكل حدث. النوع بيحترم تفضيلات الإشعارات المحفوظة، فلو النوع مقفول مفيش باب-أب ولا نوتيفيكيشن. */

export type NotifyKind = 'comments' | 'followers' | 'likes' | 'messages' | 'announce';
export type NotifyPayload = { id: string; title: string; body: string; kind: NotifyKind };

type Listener = (payload: NotifyPayload) => void;
const listeners = new Set<Listener>();

export function onPopup(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function kindEnabled(kind: NotifyKind) {
  try {
    const raw = window.localStorage.getItem('luxa-notif-prefs');
    if (!raw) return true;
    const prefs = JSON.parse(raw) as Record<string, boolean>;
    return prefs[kind] !== false;
  } catch {
    return true;
  }
}

export function permissionState(): 'unsupported' | 'default' | 'granted' | 'denied' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission as 'default' | 'granted' | 'denied';
}

export async function askPermission(): Promise<'unsupported' | 'default' | 'granted' | 'denied'> {
  if (permissionState() === 'unsupported') return 'unsupported';
  const result = await Notification.requestPermission();
  return result as 'default' | 'granted' | 'denied';
}

/* The pause chosen in settings: until that moment nothing pops up and nothing reaches the system tray. */
function paused() {
  try {
    const raw = window.localStorage.getItem('luxa-notif-ia');
    const until = raw ? (JSON.parse(raw) as { pauseUntil?: string }).pauseUntil : '';
    return Boolean(until) && new Date(until as string).getTime() > Date.now();
  } catch {
    return false;
  }
}

export function pushNotification(payload: NotifyPayload) {
  if (!kindEnabled(payload.kind) || paused()) return;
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
}
