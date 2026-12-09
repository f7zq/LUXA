import { writeLocal } from './lib/storage';
/* The record of agreeing to the terms. There is no server in this build, so the agreement is kept in this
   browser only: the moment it happened and which revision of the terms it covered. */
const KEY = 'luxa.consent.terms';

/* The record of opening the terms. The sign-up box stays locked until this browser has actually shown the
   terms page, so nobody can agree to a document they never saw. A second tab writes the same record, which is
   why it is read again whenever the form comes back into view. */
const SEEN_KEY = 'luxa.terms.seen';
let seenThisVisit: string | null = null;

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

export function readTermsSeen(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY) ?? seenThisVisit;
  } catch {
    return seenThisVisit;
  }
}

export function markTermsSeen(): void {
  seenThisVisit = new Date().toISOString();
  try {
    if (!localStorage.getItem(SEEN_KEY)) writeLocal(SEEN_KEY, seenThisVisit);
  } catch {
    /* storage can be blocked; the visit still counts for this tab */
  }
}

export function saveConsent(): Consent {
  const record: Consent = { at: new Date().toISOString(), version: CONSENT_VERSION };
  try {
    writeLocal(KEY, JSON.stringify(record));
  } catch {
    /* storage can be blocked; the flow still works for this visit */
  }
  return record;
}
