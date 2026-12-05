import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSettings } from '../../settings';
import { useAuth } from '../AuthProvider';

/** Signed-out visitors go to login; accounts without a finished profile go to profile setup. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, me } = useAuth();
  const { t } = useSettings();
  const { pathname } = useLocation();
  if (status === 'loading') return <p className="muted center" role="status">{t('loading')}</p>;
  if (status === 'out') return <Navigate to="/login" replace />;
  if (me && !me.completed && pathname !== '/welcome') return <Navigate to="/welcome" replace />;
  return <>{children}</>;
}
