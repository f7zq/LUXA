/* One place that answers whether this browser can read a word aloud, so a speaker button can say so instead of
   doing nothing when it cannot. Five screens used to carry their own copy of this; a browser without speech
   synthesis left all five silent with no explanation. */
export function canSpeak(): boolean {
  /* Feature-detected on the method itself, not on the property name: a browser can carry speechSynthesis with no
     usable speak(), and a check that only asks whether the name exists would call that supported. */
  return (
    typeof window !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined' &&
    typeof window.speechSynthesis?.speak === 'function'
  );
}

/* Returns false when nothing was spoken, so the caller can tell the reader instead of leaving the tap unanswered. */
export function speak(text: string, lang = 'en-GB'): boolean {
  if (!canSpeak()) return false;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

/* One speaker for every screen. The button that was pressed shows «speaking» and a second press stops it; a
   browser with no speech, or with no voice installed, says so in a notice instead of staying silent. */
import { useCallback, useEffect, useRef, useState } from 'react';

export function useSpeaker(notify: (text: string) => void, none: string) {
  const [active, setActive] = useState<string | null>(null);
  const token = useRef(0);
  const stop = useCallback(() => {
    token.current += 1;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* nothing to cancel */
    }
    setActive(null);
  }, []);
  useEffect(() => () => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* gone with the page */
    }
  }, []);
  const toggle = useCallback(
    (id: string, text: string, lang = 'en-GB', onBoundary?: (charIndex: number) => void, onDone?: () => void) => {
      if (active === id) {
        stop();
        onDone?.();
        return;
      }
      if (!canSpeak()) {
        notify(none);
        return;
      }
      try {
        window.speechSynthesis.cancel();
        token.current += 1;
        const mine = token.current;
        let started = false;
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang;
        u.onstart = () => {
          started = true;
        };
        if (onBoundary) u.onboundary = (e: SpeechSynthesisEvent) => onBoundary(e.charIndex);
        const finish = () => {
          if (token.current !== mine) return;
          setActive(null);
          onDone?.();
        };
        u.onend = finish;
        u.onerror = (e: SpeechSynthesisErrorEvent) => {
          if (e.error !== 'canceled' && e.error !== 'interrupted' && token.current === mine) notify(none);
          finish();
        };
        setActive(id);
        window.speechSynthesis.speak(u);
        /* No voice installed: the engine accepts the call and never starts. Say so rather than sit mute. */
        window.setTimeout(() => {
          if (token.current === mine && !started) {
            window.speechSynthesis.cancel();
            token.current += 1;
            setActive(null);
            onDone?.();
            notify(none);
          }
        }, 1800);
      } catch {
        setActive(null);
        notify(none);
      }
    },
    [active, notify, stop, none],
  );
  return { active, toggle, stop };
}
