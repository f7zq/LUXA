import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '../store';

/* The pages that hold someone's own account: their profile, their settings, their orders, their messages and
   the staff console. A visitor who has not signed in is sent to sign in from these, and every other screen in
   the build is open to them, so the site can be read before an account exists. */
const MEMBER_ONLY = [
  '/profile',
  '/profile/achievements',
  '/profile/settings',
  '/settings',
  '/security',
  '/sessions',
  '/your-data',
  '/orders',
  '/notifications',
  '/messages',
  '/messages/thread',
  '/messages/reply',
  '/messages/emoji',
  '/admin',
  '/admin/reports',
];

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { s } = useStore();
  const { pathname } = useLocation();
  if (s.signedIn || !MEMBER_ONLY.includes(pathname)) return <>{children}</>;
  return <Navigate to="/login" replace />;
}
