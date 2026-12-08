import { useEffect, useRef } from 'react';
import { lastFocusOutsideDialog } from './focusReturn';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* A dialog holds the keyboard while it is open: the focus moves inside it, Tab and Shift+Tab cycle through what it
   carries instead of walking off into the page behind, Escape closes it, and the control that opened it takes the
   focus back when it goes away. The page behind is still in the document, so without this a keyboard reader leaves
   the dialog without meaning to and lands on a screen they cannot see. */
export function useFocusTrap<T extends HTMLElement = HTMLDivElement>(
  active: boolean,
  onClose?: () => void,
  /** Where the focus starts: the first control, or the sheet itself when its own keys (space, arrows) matter. */
  start: 'first' | 'container' = 'first',
) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!active) return;
    const host = ref.current;
    if (!host) return;
    /* A dialog that opens with autoFocus has already taken the focus by the time this runs, so the element that
       had it is read from the shared tracker: it is the button the reader pressed, not the field inside the sheet. */
    const back = lastFocusOutsideDialog() ?? (document.activeElement as HTMLElement | null);
    const items = () =>
      Array.from(host.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
    const first = start === 'first' ? items()[0] : null;
    if (first) first.focus({ preventScroll: true });
    else {
      host.setAttribute('tabindex', '-1');
      host.focus({ preventScroll: true });
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!close.current) return;
        e.stopPropagation();
        close.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = items();
      if (!list.length) {
        e.preventDefault();
        return;
      }
      const firstEl = list[0];
      const lastEl = list[list.length - 1];
      const at = document.activeElement;
      if (!e.shiftKey && at === lastEl) {
        e.preventDefault();
        firstEl.focus();
      } else if (e.shiftKey && (at === firstEl || at === host)) {
        e.preventDefault();
        lastEl.focus();
      }
    };
    host.addEventListener('keydown', onKey);
    return () => {
      host.removeEventListener('keydown', onKey);
      if (back && document.contains(back)) back.focus({ preventScroll: true });
    };
  }, [active, start]);

  return ref;
}
