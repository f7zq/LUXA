import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../../settings';
import * as api from '../api';
import { deviceLabel } from '../deviceName';
import { ErrorNotice, Shell, useAction } from '../ui';

export function Sessions() {
  const { t, lang } = useSettings();
  const when = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const { err, run } = useAction();
  const [rows, setRows] = useState<api.SessionRow[]>([]);
  const load = useCallback(() => run(async () => { setRows(await api.listSessions()); }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [load]);
  const end = (ids: string[]) => run(async () => { for (const id of ids) await api.revokeSession(id); setRows(await api.listSessions()); });
  const others = rows.filter((r) => !r.current).map((r) => r.id);
  return (
    <Shell title={t('sessionsTitle')}>
      <ErrorNotice msg={err} />
      {rows.map((x) => (
        <div key={x.id} className="card row between">
          <div>
            <b>{deviceLabel(x.user_agent, t)}</b>{x.current && <div><span className="chip">{t('thisDevice')}</span></div>}
            <p className="muted small-note">{t('lastActive')}: <bdi>{when.format(new Date(x.updated_at))}</bdi></p>
          </div>
          {!x.current && <button type="button" className="btn" onClick={() => void end([x.id])}>{t('endSession')}</button>}
        </div>
      ))}
      {others.length > 0 && <button type="button" className="btn danger" onClick={() => void end(others)}>{t('endOthers')}</button>}
    </Shell>
  );
}
