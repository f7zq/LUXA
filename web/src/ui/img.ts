import type { SyntheticEvent } from 'react';

/* A picture that will not load leaves its own quiet frame instead of the browser's broken-image mark. */
export function imgFailed(e: SyntheticEvent<HTMLImageElement>) {
  const el = e.currentTarget;
  if (el.dataset.failed === '1') return;
  el.dataset.failed = '1';
  el.removeAttribute('src');
  el.classList.add('img-failed');
}
