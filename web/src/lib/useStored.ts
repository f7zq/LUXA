import { useEffect, useRef, useState } from 'react';
import { WIPE_EVENT } from './storage';

/* One small piece of state kept on the device: read once on the first render, written on every change. It is
   how the settings that no server owns survive a reload. A full wipe clears the key and this hook goes back to
   its default without writing that default back, so a deleted key stays deleted. */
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
  useEffect(() => {
    const next = JSON.stringify(value);
    if (written.current === next) return;
    written.current = next;
    try {
      window.localStorage.setItem(key, next);
    } catch {
      /* storage unavailable */
    }
  }, [key, value]);
  useEffect(() => {
    const onWipe = () => {
      /* mark the default as already written, so the write above does not put the key back */
      written.current = JSON.stringify(fallback.current);
      setValue(fallback.current);
    };
    window.addEventListener(WIPE_EVENT, onWipe);
    return () => window.removeEventListener(WIPE_EVENT, onWipe);
  }, []);
  return [value, setValue] as const;
}
