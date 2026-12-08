/* A dialog is mounted by whoever opens it, so the button that opened it is whatever held focus just before the
   dialog appeared. Escape has to hand focus back to that button: without it the reader lands on the page body
   and the next Tab starts again from the top of the page. One watcher covers every dialog, including the ones
   that are drawn inline inside a screen. */
let opener: HTMLElement | null = null;

/** The control that held focus before the current dialog appeared: the button a reader pressed to open it. */
export function lastFocusOutsideDialog(): HTMLElement | null {
  return opener && opener.isConnected ? opener : null;
}

export function installFocusReturn(): void {

  document.addEventListener(
    'focusin',
    (event) => {
      const el = event.target;
      if (!(el instanceof HTMLElement) || !el.isConnected) return;
      if (el === document.body || el === document.documentElement) return;
      if (el.closest('[role="dialog"]')) return;
      opener = el;
    },
    true,
  );

  const holdsDialog = (node: Node): boolean =>
    node instanceof Element && (node.matches('[role="dialog"]') || node.querySelector('[role="dialog"]') !== null);

  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of Array.from(record.removedNodes)) {
        if (!holdsDialog(node)) continue;
        const target = opener;
        if (!target || !target.isConnected) return;
        requestAnimationFrame(() => {
          if (target.isConnected) target.focus({ preventScroll: true });
        });
        return;
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
}
