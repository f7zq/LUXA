// The look: my avatar frame and my name colour. The server keeps the closed lists (028_profile_style.sql);
// this page only offers those choices and shows what came back.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../../settings';
import { useAuth } from '../AuthProvider';
import * as api from '../api';
import { ErrorNotice, Shell, useAction } from '../ui';

const FRAMES = ['none', 'gold', 'navy', 'green', 'rose'] as const;
const COLORS = ['default', 'gold', 'green', 'blue', 'rose'] as const;
export function Look() {
  const { t } = useSettings();
  const { me } = useAuth();
  const { err, run } = useAction();
  const [frame, setFrame] = useState<string>('none');
  const [color, setColor] = useState<string>('default');
  const [saved, setSaved] = useState('');
  const load = useCallback(() => run(async () => { const s = await api.myStyle(); setFrame(s.frame); setColor(s.name_color); }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [load]);
  const save = () => run(async () => {
    const s = await api.setStyle(frame, color);
    setFrame(s.frame); setColor(s.name_color); setSaved(t('lookSaved'));
  });
  return (
    <Shell title={t('lookTitle')}>
      <ErrorNotice msg={err} />
      <div className="card stack">
        <div className="row">
          <span className={'me-avatar frame-' + frame}><span className={'av ' + (me?.avatar_key ?? 'a1')} /></span>
          <b className={'nm-' + color}>{me?.display_name ?? me?.username ?? ''}</b>
        </div>
        <p className="muted small-note">{t('lookHint')}</p>
      </div>
      <div className="card stack">
        <b>{t('lookFrame')}</b>
        <div className="swatches">
          {FRAMES.map((f) => (
            <button key={f} type="button" className="swatch" aria-pressed={frame === f} aria-label={t('frame_' + f)} onClick={() => setFrame(f)}>
              <i className={'frame-' + f} />
            </button>
          ))}
        </div>
      </div>
      <div className="card stack">
        <b>{t('lookName')}</b>
        <div className="swatches">
          {COLORS.map((c) => (
            <button key={c} type="button" className="swatch" aria-pressed={color === c} aria-label={t('nm_' + c)} onClick={() => setColor(c)}>
              <i className={'nm-' + c} />
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="btn primary" onClick={() => void save()}>{t('lookSave')}</button>
      {saved ? <div className="notice" role="status"><span>{saved}</span></div> : null}
    </Shell>
  );
}
