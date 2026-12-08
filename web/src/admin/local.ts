/* ما تكتبه في اللوحة يبقى على هذا الجهاز. مفيش خادم بعد، فالتذاكر والملاحظات بتتخزن في التخزين المحلي بنفس
   طريقة بقية إعدادات الموقع، وبتفضل بعد الريلود، وبتتقري من نفس المكان اللي بتتكتب فيه. */
import { useStored } from '../lib/useStored';

export type TicketReply = { id: string; by: string; at: string; text: string };

export type AdminTicket = {
  id: string;
  user: string;
  subject: string;
  priority: 'low' | 'normal' | 'high';
  state: 'new' | 'open' | 'waiting' | 'closed';
  at: string;
  replies: TicketReply[];
};

export const TICKETS_KEY = 'luxa-admin-tickets';
export const NOTES_KEY = 'luxa-admin-notes';

export const useAdminTickets = () => useStored<AdminTicket[]>(TICKETS_KEY, []);
export const useAdminNotes = () => useStored<Record<string, string>>(NOTES_KEY, {});

/* رقم التذكرة بيزيد من آخر رقم محفوظ، فمفيش رقمين بنفس القيمة على نفس الجهاز. */
export function newTicketId(tickets: AdminTicket[]): string {
  const top = tickets.reduce((max, t) => {
    const n = Number(t.id.replace(/\D/g, ''));
    return Number.isFinite(n) && n > max ? n : max;
  }, 300);
  return 'k-' + (top + 1);
}

export const newReplyId = () => 'r-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

/* التاريخ زي ما هو مكتوب في بقية اللوحة: يوم/شهر/سنة محلي. */
export function nowStamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function nowClock(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}
