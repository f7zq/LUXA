import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { SAVE_FAIL_EVENT, WIPE_EVENT, writeLocal } from './storage';

/* One small piece of state kept on the device: read once on the first render, written on every change. It is
   how the settings that no server owns survive a reload. A full wipe clears the key and this hook goes back to
   its default without writing that default back, so a deleted key stays deleted.

   The write happens inside the setter, not only in an effect: a screen that says "saved" and a store that still
   holds the old value for a frame is a lie the reader can catch, and a check that reads the key right after a
   click must see what the click did. */
export function useStored<T>(key: string, initial: T) {
  const fallback = useRef(initial);
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback.current;
    } catch {
      return fallback.current;
    }
  });
  const written = useRef<string | null>(null);

  const save = useCallback((next: T) => {
    let raw: string;
    try {
      raw = JSON.stringify(next);
    } catch {
      return;
    }
    if (written.current === raw) return;
    try {
      writeLocal(key, raw);
      /* Remembered only once the write landed: a refused write has to be tried again, not skipped as done. */
      written.current = raw;
    } catch {
      try {
        window.dispatchEvent(new Event(SAVE_FAIL_EVENT));
      } catch {
        /* no window */
      }
    }
  }, [key]);

  const set = useCallback<Dispatch<SetStateAction<T>>>(
    (next) => {
      setValue((prev) => {
        const val = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        save(val);
        return val;
      });
    },
    [save],
  );

  useEffect(() => {
    save(value);
  }, [save, value]);

  useEffect(() => {
    const onWipe = () => {
      /* mark the default as already written, so the write above does not put the key back */
      written.current = JSON.stringify(fallback.current);
      setValue(fallback.current);
    };
    window.addEventListener(WIPE_EVENT, onWipe);
    return () => window.removeEventListener(WIPE_EVENT, onWipe);
  }, []);

  return [value, set] as const;
}
