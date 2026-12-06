/* What the visitor typed on the sign-up form, kept for this tab so a detour through the terms page does not
   empty the form. There is no server in this build. */
const KEY = 'luxa.register.draft';

export type RegisterDraft = { username?: string; email?: string; password?: string };

export function readRegisterDraft(): RegisterDraft {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
    return typeof parsed === 'object' && parsed !== null ? (parsed as RegisterDraft) : {};
  } catch {
    return {};
  }
}

export function saveRegisterDraft(draft: RegisterDraft) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    /* storage can be blocked; the form still works without the draft */
  }
}
