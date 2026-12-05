// The control panel's front door. Until now every admin page existed only at its own address, so the owner had no page
// called "the panel": /admin itself answered with the not-found card. This page is the list of what he can do, and it
// shows nothing at all to anyone who is not staff.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { adminOnline, type Online } from './api';

const PANELS: { to: string; title: string; desc: string; group: 'overview' | 'learning' | 'community' | 'operations' | 'trust' }[] = [
  { to: '/admin/analytics', title: 'anTitle', desc: 'admAnalytics', group: 'overview' },
  { to: '/admin/resources', title: 'resTitle', desc: 'admResources', group: 'operations' },
  { to: '/admin/games', title: 'gameAccessTitle', desc: 'gameAccessDesc', group: 'learning' },
  { to: '/admin/curriculum', title: 'curriculumAdminTitle', desc: 'curriculumAdminDesc', group: 'learning' },
  { to: '/admin/import', title: 'impTitle', desc: 'admImport', group: 'learning' },
  { to: '/admin/monitor', title: 'monTitle', desc: 'admMonitor', group: 'overview' },
  { to: '/admin/moderation', title: 'modTitle', desc: 'admMod', group: 'community' },
  { to: '/admin/pay', title: 'adminPayTitle', desc: 'admPay', group: 'operations' },
  { to: '/admin/bot', title: 'adminBotTitle', desc: 'admBot', group: 'operations' },
  { to: '/admin/kids', title: 'kdPanelTitle', desc: 'admKids', group: 'trust' },
  { to: '/admin/closures', title: 'clPanelTitle', desc: 'admClosures', group: 'trust' },
  { to: '/admin/points', title: 'ptPanelTitle', desc: 'admPoints', group: 'community' },
  { to: '/admin/settings', title: 'siteTitle', desc: 'admSite', group: 'operations' },
  { to: '/admin/security', title: 'secTitle', desc: 'admSecurity', group: 'trust' },
  { to: '/admin/backups', title: 'bkTitle', desc: 'admBackups', group: 'trust' },
  { to: '/admin/ads', title: 'adsTitle', desc: 'admAds', group: 'operations' },
  { to: '/admin/community', title: 'cmAdminTitle', desc: 'admCommunity', group: 'community' },
  { to: '/admin/supervision', title: 'supTitle', desc: 'admSupervision', group: 'community' },
  { to: '/admin/events', title: 'evAdmTitle', desc: 'evAdmNew', group: 'learning' },
];

export function AdminHome() {
  const { t, lang } = useSettings();
  const { me } = useAuth();
  const roles = me?.roles ?? [];
  const staff = roles.some((r) => r === 'owner' || r === 'admin' || r === 'moderator');
  useTitle(t('admTitle'));
  const [online, setOnline] = useState<Online | null>(null);
  useEffect(() => {
    if (!staff) return;
    let on = true;
    const load = () => { adminOnline().then((r) => { if (on) setOnline(r); }).catch(() => { if (on) setOnline(null); }); };
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => { on = false; clearInterval(id); };
  }, [staff]);

  if (!staff) return <div className="stack"><h1>{t('admTitle')}</h1><p>{t('admOnly')}</p></div>;

  return (
    <div className="stack">
      <h1>{t('admTitle')}</h1>
      <p className="muted">{t('admBody')}</p>
      {online ? <div className="row wrap"><span className="chip solid">{`${t('admOnlineNow')}:\u00a0`}<b dir="ltr">{online.now}</b></span><span className="chip">{`${t('admOnlineHour')}:\u00a0`}<b dir="ltr">{online.hour}</b></span></div> : null}
      <div className="admin-panel-groups">
        {([
          { id: 'overview', ar: 'نظرة عامة', en: 'Overview' },
          { id: 'learning', ar: 'التعلّم والألعاب', en: 'Learning & games' },
          { id: 'community', ar: 'المجتمع والأعضاء', en: 'Community & members' },
          { id: 'operations', ar: 'إدارة المنصة', en: 'Platform operations' },
          { id: 'trust', ar: 'الأمان والحماية', en: 'Trust & safety' },
        ] as const).map((group) => (
          <section className="admin-panel-section" key={group.id} aria-labelledby={`admin-group-${group.id}`}>
            <h2 id={`admin-group-${group.id}`}>{lang === 'ar' ? group.ar : group.en}</h2>
            <div className="admin-panel-grid">
              {PANELS.filter((panel) => panel.group === group.id).map((panel) => (
                <Link className="admin-panel-card" key={panel.to} to={panel.to}>
                  <b>{t(panel.title)}</b>
                  <p className="muted tiny">{t(panel.desc)}</p>
                  <span className="admin-panel-arrow" aria-hidden="true">↗</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
