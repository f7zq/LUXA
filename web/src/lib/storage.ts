/* One rule for everything this app keeps on the device: every key starts with `luxa`. Deleting an account, the
   "everything" export and the fourteen-day purge all walk that prefix, so a key added later cannot be left out of
   any of them by hand. */
export const LUXA_PREFIX = 'luxa';
export const WIPE_EVENT = 'luxa-wiped';
/* A write the browser refused. The key keeps its old value, so the app has to say so instead of claiming it saved. */
export const SAVE_FAIL_EVENT = 'luxa-save-failed';

export function luxaKeys(): string[] {
  const out: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LUXA_PREFIX)) out.push(k);
    }
  } catch {
    /* storage unavailable */
  }
  return out;
}

/* Every key and its raw value, for the export: what is downloaded is what is stored. */
export function luxaSnapshot(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of luxaKeys()) {
    try {
      const raw = localStorage.getItem(k);
      out[k] = raw === null ? null : (JSON.parse(raw) as unknown);
    } catch {
      /* The value is there but not JSON: keep the text as it stands, so a backup does not lose what it could not parse. */
      try {
        out[k] = localStorage.getItem(k);
      } catch {
        out[k] = null;
      }
    }
  }
  return out;
}

/* Removes every key and tells the components that keep their own key to drop their copy instead of writing it
   straight back: without that notice a mounted screen restores its default and the wipe looks partial. */
export function wipeLuxaStorage(): string[] {
  const keys = luxaKeys();
  try {
    for (const k of keys) localStorage.removeItem(k);
  } catch {
    /* storage unavailable */
  }
  try {
    window.dispatchEvent(new Event(WIPE_EVENT));
  } catch {
    /* no window */
  }
  return keys;
}

/* The one place this app writes to the device. A component that called localStorage.setItem itself turned a
   refused write into an exception thrown inside an effect, and React unmounted the page: a blank screen instead of
   a notice. Every caller goes through here, so a refusal becomes one line the reader can act on. */
export function writeLocal(key: string, value: string, notify = true): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    if (notify) {
      try {
        window.dispatchEvent(new Event(SAVE_FAIL_EVENT));
      } catch {
        /* no window: there is nobody to tell */
      }
    }
    return false;
  }
}

/* What the download button writes: the store with the credential taken out of the account, the keys that live
   outside the store, and a line saying what was left behind. The salt, the hash, the pending code and its expiry
   never leave the device, and the store's own key is dropped because it holds that same account. */
export function exportPayload(state: unknown, note: string): Record<string, unknown> {
  const { account, ...rest } = state as { account?: Record<string, unknown> };
  const keys = luxaSnapshot();
  delete keys['luxa.store.v1'];
  return {
    ...rest,
    account: account
      ? {
          contact: account.contact,
          kind: account.kind,
          contactConfirmed: account.contactConfirmed,
          profileComplete: account.profileComplete,
          guardianConsentAt: account.guardianConsentAt,
          createdAt: account.createdAt,
        }
      : null,
    keys,
    note,
    exportedAt: new Date().toISOString(),
  };
}
