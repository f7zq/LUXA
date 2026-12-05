import { useEffect, useState } from 'react';
import { LoadBar } from './LoadBar';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useSettings } from '../settings';
import { BUILT, INFO, NAV_GROUPS } from '../nav';
import { RobotDoor } from './RobotDoor';
import { SettingsDialog } from './SettingsDialog';
import { useAuth } from '../auth/AuthProvider';
import { Icon } from './Icon';
import { AdsProvider } from '../ads/AdsProvider';
import { AdConsentBar } from '../ads/AdSlot';
import { notifList } from '../chat/api';

const GEAR = 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z';
const SEARCH = 'm21 21-4.3-4.3M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0z';
const BELL = 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0';
const MOBILE_PRIMARY = new Set(['home', 'learn', 'community', 'games', 'chat']);

export function Layout() {
  const { t, lang } = useSettings();
  const { status, me } = useAuth();
  const [open, setOpen] = useState(false);
  const [showUp, setShowUp] = useState(false);
  const [mobileMore, setMobileMore] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const loc = useLocation();
  const navigate = useNavigate();
  useEffect(() => { setMobileMore(false); }, [loc.pathname]);
  useEffect(() => {
    if (status !== 'in') { setUnreadNotifications(0); return; }
    let active = true;
    const refreshUnread = () => {
      void notifList().then((box) => { if (active) setUnreadNotifications(Math.max(0, Number(box.unread) || 0)); }).catch(() => undefined);
    };
    refreshUnread();
    const timer = window.setInterval(refreshUnread, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [status]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const typing = target instanceof HTMLElement && (
        target.isContentEditable ||
        target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]') !== null
      );
      if (!typing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !event.altKey) {
        event.preventDefault();
        navigate('/search');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);
  const moreActive = BUILT.some((n) => !MOBILE_PRIMARY.has(n.k) && (loc.pathname === n.to || loc.pathname.startsWith(n.to + '/')));

  useEffect(() => {
    const on = () => setShowUp(scrollY > 450);
    on(); addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  useEffect(() => { scrollTo({ top: 0 }); }, [loc.pathname]);

  return (
    <AdsProvider>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>{t('skip')}</a>
      <LoadBar />
      <header className="topbar">
        <Link className="brand" to="/" aria-label="LUXA"><span className="mark" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M14 10v22c0 3 2 5 5 5h15"/><path d="M14 10 31 14"/><circle cx="14" cy="10" r="3.5"/><circle cx="31" cy="14" r="4.5"/><circle cx="34" cy="37" r="3.5"/></svg></span><span className="brand-copy"><span className="word">LUXA</span><small>LEARN · PLAY · CONNECT</small></span></Link>
        {status === 'in' ? <Link className="top-search" to="/search"><Icon d={SEARCH} /><span>{lang === 'ar' ? 'ابحث عن أشخاص أو ألعاب أو مواضيع...' : 'Search people, games and topics...'}</span><kbd>Ctrl / ⌘ K</kbd></Link> : <span className="top-tagline">{lang === 'ar' ? 'شبكتك الاجتماعية للتعلّم واللعب' : 'A social world built for learning'}</span>}
        <div className="actions-end">
          {status === 'in' ? <Link className="top-notifications" to="/notifications" aria-label={t('notifTitle')} title={t('notifTitle')}><Icon d={BELL} />{unreadNotifications > 0 ? <span className="notification-count" aria-label={String(unreadNotifications)}>{unreadNotifications > 99 ? '99+' : unreadNotifications}</span> : null}</Link> : null}
          {status === 'in' ? <Link className="header-avatar" to="/account" aria-label={t('account')}>{(me?.display_name || me?.username || 'L').slice(0, 1).toLocaleUpperCase()}</Link> : <><Link className="btn ghost sm" to="/login">{lang === 'ar' ? 'دخول' : 'Sign in'}</Link><Link className="btn primary sm" to="/register">{lang === 'ar' ? 'انضم مجانًا' : 'Join free'}</Link></>}
          <button className="iconbtn" type="button" aria-label={t('settings')} title={t('settings')} onClick={() => setOpen(true)}><Icon d={GEAR} /></button>
        </div>
      </header>

      <div className={'app-shell' + (status === 'in' ? ' signed-in' : ' public-shell')}>
        {status === 'in' ? <aside className="left-rail" aria-label={t('menu')}>
          <nav className="side-nav">
            {NAV_GROUPS.map((group) => (
              <section className="side-nav-group" key={group.id} aria-label={lang === 'ar' ? group.ar : group.en}>
                <span className="side-nav-heading">{lang === 'ar' ? group.ar : group.en}</span>
                {BUILT.filter((n) => n.group === group.id).map((n) => <NavLink key={n.k} to={n.to} end={n.to === '/'} className="side-link"><Icon d={n.icon} /><span>{t(n.k)}</span>{n.k === 'games' ? <i className="nav-spark">✦</i> : null}</NavLink>)}
              </section>
            ))}
          </nav>
          <div className="rail-spacer" />
          <Link className="rail-premium" to="/pricing"><span className="premium-orb">✦</span><span><b>LUXA Plus</b><small>{lang === 'ar' ? 'اكتشف المميزات الإضافية' : 'Explore premium features'}</small></span><b className="rail-arrow">↗</b></Link>
          <div className="rail-footer">{INFO.slice(0, 3).map((item) => <Link key={item.k} to={item.to}>{t(item.k)}</Link>)}</div>
        </aside> : null}

        <main id="main" className="page" tabIndex={-1}>
          <div className="route" key={loc.pathname}><Outlet /></div>
          <p className="faint foot">{INFO.map((item, idx) => <span key={item.k}>{idx > 0 && ' · '}<Link to={item.to}>{t(item.k)}</Link></span>)}</p>
        </main>

        {status === 'in' ? <aside className="right-rail">
          <section className="rail-widget social-widget"><span className="widget-kicker">{lang === 'ar' ? 'مساحتك الاجتماعية' : 'YOUR SOCIAL SPACE'}</span><h3>{lang === 'ar' ? 'مجتمعك يبدأ من هنا' : 'Your community starts here'}</h3><p>{lang === 'ar' ? 'اكتشف أشخاصًا يشاركونك الاهتمامات، وابدأ حوارًا أو انضم إلى مجتمع.' : 'Meet people with shared interests, start a conversation or join a community.'}</p><div className="social-widget-links"><Link to="/community/hub">{lang === 'ar' ? 'مركز المجتمع' : 'Community hub'} <span>↗</span></Link><Link to="/chat">{lang === 'ar' ? 'الرسائل والمحادثات' : 'Messages & chats'} <span>↗</span></Link></div></section>
          <section className="rail-widget"><div className="widget-heading"><b>{lang === 'ar' ? 'اكتشف LUXA' : 'Explore LUXA'}</b><span>✦</span></div><Link className="discovery-row" to="/games"><i className="discovery-icon games-icon"><Icon d={BUILT.find((n) => n.k === 'games')?.icon ?? ''} /></i><span><b>{t('games')}</b><small>{lang === 'ar' ? 'تعلم بالمنافسة' : 'Learn by playing'}</small></span><span className="discovery-arrow">↗</span></Link><Link className="discovery-row" to="/teams"><i className="discovery-icon groups-icon"><Icon d={BUILT.find((n) => n.k === 'community')?.icon ?? ''} /></i><span><b>{lang === 'ar' ? 'المجموعات' : 'Groups'}</b><small>{lang === 'ar' ? 'اهتمامات تجمعكم' : 'Find your people'}</small></span><span className="discovery-arrow">↗</span></Link><Link className="discovery-row" to="/learn"><i className="discovery-icon learn-icon"><Icon d={BUILT.find((n) => n.k === 'learn')?.icon ?? ''} /></i><span><b>{t('learn')}</b><small>{lang === 'ar' ? 'مساراتك التعليمية' : 'Your learning paths'}</small></span><span className="discovery-arrow">↗</span></Link></section>
          <div className="right-rail-note">{lang === 'ar' ? 'تعلّم وفق وتيرتك، واستمتع بالتعلّم، وابقَ على تواصل مع مجتمعك.' : 'Learn at your pace. Play your way. Stay close to your community.'}</div>
        </aside> : null}
      </div>

      <RobotDoor />
      {status === 'in' ? <>
        {mobileMore ? <><button type="button" className="mobile-more-backdrop" aria-label={lang === 'ar' ? 'إغلاق القائمة' : 'Close menu'} onClick={() => setMobileMore(false)} /><nav className="mobile-more-panel" id="mobile-more-panel" aria-label={lang === 'ar' ? 'روابط إضافية' : 'More links'}>
          {BUILT.filter((n) => !MOBILE_PRIMARY.has(n.k)).map((n) => <NavLink key={n.k} to={n.to} end={n.to === '/'} className="mobile-more-link"><Icon d={n.icon} /><span>{t(n.k)}</span></NavLink>)}
        </nav></> : null}
        <nav className="tabbar" aria-label={t('menu')}>
          {BUILT.filter((n) => MOBILE_PRIMARY.has(n.k)).map((n) => <NavLink key={n.k} to={n.to} end={n.to === '/'} className="tab"><Icon d={n.icon} /><span>{t(n.k)}</span></NavLink>)}
          <button type="button" className={'tab tab-more' + (moreActive ? ' more-active' : '')} aria-expanded={mobileMore} aria-controls="mobile-more-panel" onClick={() => setMobileMore((v) => !v)}><span className="more-dots" aria-hidden="true">•••</span><span>{lang === 'ar' ? 'المزيد' : 'More'}</span></button>
        </nav>
      </> : null}
      <button className={'iconbtn totop' + (showUp ? ' on' : '')} type="button" aria-label={t('totop')} onClick={() => scrollTo({ top: 0 })}>↑</button>
      {open && <SettingsDialog onClose={() => setOpen(false)} />}
      <AdConsentBar />
    </AdsProvider>
  );
}
