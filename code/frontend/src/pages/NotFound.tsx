import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import think from '../assets/think.webp';

export function NotFound() {
  const { t } = useSettings();
  useTitle(t('notFoundT'));
  return (
    <section className="empty">
      <img src={think} alt="" width={96} height={96} />
      <h1>{t('notFoundT')}</h1>
      <p className="muted">{t('notFoundB')}</p>
      <Link className="btn primary" to="/">{t('backHome')}</Link>
    </section>
  );
}
