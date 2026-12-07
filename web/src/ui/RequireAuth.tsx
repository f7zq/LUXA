import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '../store';

/* Everything sits behind the front door: without a session the only screens that open are the sign-in, the
   sign-up, the confirmation step inside that sign-up and the two password-reset screens. Every other address
   is remembered, and the visitor comes back to it once they have signed in. */
const OPEN_WITHOUT_SESSION = ['/login', '/register', '/verify', '/reset', '/reset/new'];

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { s } = useStore();
  const { pathname, search } = useLocation();
  if (s.signedIn || OPEN_WITHOUT_SESSION.includes(pathname)) return <>{children}</>;
  return <Navigate to="/login" replace state={{ from: pathname + search }} />;
}
