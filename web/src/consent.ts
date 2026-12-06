/* The record of agreeing to the terms. There is no server in this build, so the agreement is kept in this
   browser only: the moment it happened and which revision of the terms it covered. */
const KEY = 'luxa.consent.terms';

export const CONSENT_VERSION = '2026-12';

export type Consent = { at: string; version: string };

export function readConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const record = parsed as Partial<Consent>;
    return typeof record.at === 'string' && typeof record.version === 'string'
      ? { at: record.at, version: record.version }
      : null;
  } catch {
    return null;
  }
}

export function saveConsent(): Consent {
  const record: Consent = { at: new Date().toISOString(), version: CONSENT_VERSION };
  try {
    localStorage.setItem(KEY, JSON.stringify(record));
  } catch {
    /* storage can be blocked; the flow still works for this visit */
  }
  return record;
}
