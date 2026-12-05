import { Dialog } from './Dialog';
import { useSettings, type Contrast, type Dys, type FontSize, type Motion, type Saver, type Theme } from '../settings';
import { useAuth } from '../auth/AuthProvider';
import type { Lang } from '../i18n';

function Seg<T extends string>({ label, opts, cur, onPick }: { label: string; opts: [T, string][]; cur: T; onPick: (v: T) => void }) {
  return (
    <div className="setrow">
      <span>{label}</span>
      <div className="seg" role="group" aria-label={label}>
        {opts.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={v === cur} onClick={() => onPick(v)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { t, lang, theme, fs, contrast, dys, motion, data, langOn, setLang, setTheme, setFs, setContrast, setDys, setMotion, setData } = useSettings();
  // The build stamp is a tool for whoever runs the site, not something a member should ever read.
  const { me } = useAuth();
  const staff = !!me?.roles.some((r) => r === 'owner' || r === 'admin' || r === 'moderator');
  const version = staff ? (document.documentElement.getAttribute('data-version') ?? '') : '';
  return (
    <Dialog titleId="setT" onClose={onClose}>
      <h2 id="setT">{t('settings')}</h2>
      <Seg<Theme> label={t('theme')} cur={theme} onPick={setTheme} opts={[['dark', t('dark')], ['light', t('light')], ['system', t('system')]]} />
      <Seg<FontSize> label={t('fontsize')} cur={fs} onPick={setFs} opts={[['sm', t('small')], ['md', t('medium')], ['lg', t('large')], ['xl', t('xlarge')]]} />
      <Seg<Lang> label={t('language')} cur={lang} onPick={setLang}
        opts={langOn ? [['ar', 'العربية'], ['en', 'English']] : [['ar', 'العربية']]} />
      <p className="faint small-note">{t('a11y')}</p>
      <Seg<Contrast> label={t('contrast')} cur={contrast} onPick={setContrast} opts={[['normal', t('contrastNormal')], ['high', t('contrastHigh')]]} />
      <Seg<Dys> label={t('dys')} cur={dys} onPick={setDys} opts={[['off', t('dysOff')], ['on', t('dysOn')]]} />
      <Seg<Motion> label={t('motion')} cur={motion} onPick={setMotion} opts={[['system', t('motionSystem')], ['reduce', t('motionReduce')]]} />
      <Seg<Saver> label={t('dataSave')} cur={data} onPick={setData} opts={[['full', t('dataFull')], ['saver', t('dataSaver')]]} />
      {version && <p className="faint small-note">{t('version')}: {version}</p>}
      <div className="actions"><button className="btn primary" type="button" onClick={onClose}>{t('close')}</button></div>
    </Dialog>
  );
}
