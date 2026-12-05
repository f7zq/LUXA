// Quick share (phase 12): the page's own address, through the phone's share sheet when the browser has one and the
// clipboard when it does not. Nothing but the URL leaves the page, and the address is read at the moment of the press so
// it always matches what the member is looking at.
import { useState } from 'react';
import { useSettings } from '../settings';

type ShareNav = Navigator & { share?: (d: { title: string; url: string }) => Promise<void> };

export function ShareButton({ title, path, label = 'share' }: { title: string; path?: string; label?: string }) {
  const { t } = useSettings();
  const [note, setNote] = useState('');
  const go = async () => {
    const href = new URL(path ?? window.location.pathname + window.location.search, window.location.origin).toString();
    const nav = navigator as ShareNav;
    if (typeof nav.share === 'function') {
      try {
        await nav.share({ title, url: href });
        setNote(t('shareDone'));
        return;
      } catch {
        // The sheet was closed or the browser refused: the clipboard is the fallback, not an error.
      }
    }
    try {
      await navigator.clipboard.writeText(href);
      setNote(t('shareCopied'));
    } catch {
      setNote(t('shareFail'));
    }
  };
  return (
    <span className="row wrap">
      <button type="button" className="btn ghost sm" onClick={() => void go()}>{t(label)}</button>
      {note ? <span className="faint small-note" role="status">{note}</span> : null}
    </span>
  );
}
