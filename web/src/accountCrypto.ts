/** Browser-only credential check. Not a substitute for server authentication. */
const iterations = 210000;
const bytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const base64 = (value: Uint8Array) => btoa(String.fromCharCode(...value));
async function derive(password: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' }, key, 256);
  return base64(new Uint8Array(bits));
}
export async function makeCredential(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: base64(salt), hash: await derive(password, salt) };
}
export async function checkCredential(password: string, salt: string, expected: string) {
  const actual = await derive(password, bytes(salt));
  return actual === expected;
}
export function passwordRules(password: string) {
  return [password.length >= 12, /[a-z]/.test(password) && /[A-Z]/.test(password), /\d/.test(password), /[^A-Za-z0-9]/.test(password)];
}
export function contactValid(contact: string, kind: 'email' | 'phone') {
  return kind === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) : /^\+[1-9]\d{7,14}$/.test(contact.replace(/[\s()-]/g, ''));
}
export function normalizeContact(value: string, kind: 'email' | 'phone') {
  return kind === 'email' ? value.trim().toLowerCase() : value.replace(/[\s()-]/g, '');
}

/** The handle is shown as UR_ plus the name. Only the part after the prefix is stored and checked. */
export const HANDLE_PREFIX = 'UR_';
const RESERVED = ['admin', 'luxa', 'support', 'moderator', 'root', 'system', 'help', 'staff', 'team'];
export type UsernameCheck = 'ok' | 'invalid' | 'reserved';
export function cleanUsername(value: string) {
  const v = value.trim().toLowerCase();
  return v.startsWith(HANDLE_PREFIX.toLowerCase()) ? v.slice(HANDLE_PREFIX.length) : v;
}
export function checkUsername(value: string): UsernameCheck {
  const v = cleanUsername(value);
  if (!/^[a-z][a-z0-9_]{2,19}$/.test(v)) return 'invalid';
  return RESERVED.includes(v) ? 'reserved' : 'ok';
}
/* الشكل الواحد للمقبض: الاسم المخزَّن بلا بادئة، والمعروض بالبادئة، والروابط تُبنى من هنا وحدها. */
export const handleOf = (username: string) => (username ? HANDLE_PREFIX + username : '');
export const bareHandle = (handle: string) => (handle.startsWith(HANDLE_PREFIX) ? handle.slice(HANDLE_PREFIX.length) : handle);
