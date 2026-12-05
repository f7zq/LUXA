// The install hint (slice 10). The browser only offers installation when it decides to, so this waits for that
// event, shows one quiet card, and remembers a refusal. Nothing is downloaded and no permission is asked.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { store } from '../storage';

type Prompt = { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = 'luxa.install.dismissed';

export function InstallHint() {
  const { t } = useSettings();
  const [ev, setEv] = useState<Prompt | null>(null);
  const [gone, setGone] = useState(() => store.get(KEY) === '1');

  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setEv(e as unknown as Prompt); };
    addEventListener('beforeinstallprompt', on);
    return () => removeEventListener('beforeinstallprompt', on);
  }, []);

  if (!ev || gone) return null;

  const install = async () => {
    try { await ev.prompt(); await ev.userChoice; } catch { /* the browser can withdraw the offer */ }
    setGone(true);
    store.set(KEY, '1');
  };
  const later = () => { setGone(true); store.set(KEY, '1'); };

  return (
    <div className="card stack installhint" role="note">
      <b>{t('installTitle')}</b>
      <p className="muted tiny">{t('installBody')}</p>
      <div className="row">
        <button type="button" className="btn primary" onClick={() => void install()}>{t('installGo')}</button>
        <button type="button" className="btn ghost" onClick={later}>{t('installLater')}</button>
      </div>
    </div>
  );
}
