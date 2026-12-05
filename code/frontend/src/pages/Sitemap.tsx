import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { BUILT, INFO, MINE, PLAY } from '../nav';
import { AdSlot } from '../ads/AdSlot';

export function Sitemap() {
  const { t } = useSettings();
  useTitle(t('sitemap'));
  return (
    <>
      <h1>{t('sitemap')}</h1>
      <p className="muted">{t('sitemapIntro')}</p>
      <div className="sitemap-group">
        <h2>{t('groupMain')}</h2>
        <ul className="plain">{BUILT.map((n) => <li key={n.k}><Link to={n.to}>{t(n.k)}</Link></li>)}</ul>
      </div>
      <div className="sitemap-group">
        <h2>{t('groupPlay')}</h2>
        <ul className="plain">{PLAY.map((n) => <li key={n.to}><Link to={n.to}>{t(n.k)}</Link></li>)}</ul>
      </div>
      <div className="sitemap-group">
        <h2>{t('groupMine')}</h2>
        <ul className="plain">{MINE.map((n) => <li key={n.to}><Link to={n.to}>{t(n.k)}</Link></li>)}</ul>
      </div>
      <div className="sitemap-group">
        <h2>{t('libTitle')}</h2>
        <ul className="plain">
          <li><Link to="/library">{t('libTitle')}</Link></li>
          <li><Link to="/dictionary">{t('dictTitle')}</Link></li>
          <li><Link to="/search">{t('searchTitle')}</Link></li>
        </ul>
      </div>
      <div className="sitemap-group">
        <h2>{t('groupInfo')}</h2>
        <ul className="plain">{INFO.map((i) => <li key={i.k}><Link to={i.to}>{t(i.k)}</Link></li>)}</ul>
        <AdSlot slot="pages" />
      </div>
    </>
  );
}
