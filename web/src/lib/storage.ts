/* One rule for everything this app keeps on the device: every key starts with `luxa`. Deleting an account, the
   "everything" export and the fourteen-day purge all walk that prefix, so a key added later cannot be left out of
   any of them by hand. */
export const LUXA_PREFIX = 'luxa';
export const WIPE_EVENT = 'luxa-wiped';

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
      out[k] = null;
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
