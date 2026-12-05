import { useSyncExternalStore } from 'react';
import { busyCount, busySubscribe } from '../busy';
import { useSettings } from '../settings';

/** A thin bar under the top edge while the site is waiting on the server. It shows after a short delay (CSS), so quick answers never flash it. */
export function LoadBar() {
  const { t } = useSettings();
  const busy = useSyncExternalStore(busySubscribe, busyCount, busyCount) > 0;
  return busy ? <div className="loadbar" role="progressbar" aria-busy="true" aria-label={t('loading')}><span /></div> : null;
}
