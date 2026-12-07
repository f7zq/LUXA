import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '../store';

/* The welcome page is the front door: a visitor who has no session sees it first, and the only other screens
   that open without one are the sign-in, the sign-up, the confirmation step inside that sign-up, the two
   password-reset screens and the three legal pages the sign-up itself links to. Every other address needs a
   session; the address a visitor asked for is kept and returned to once they have signed in. */
const OPEN_WITHOUT_SESSION = ['/landing', '/login', '/register', '/verify', '/reset', '/reset/new', '/terms', '/privacy', '/support', '/sitemap', '/pricing'];

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { s } = useStore();
  const { pathname, search } = useLocation();
  if (s.signedIn || OPEN_WITHOUT_SESSION.includes(pathname)) return <>{children}</>;
  return <Navigate to="/landing" replace state={{ from: pathname + search }} />;
}
