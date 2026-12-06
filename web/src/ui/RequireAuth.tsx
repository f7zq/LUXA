import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '../store';

/* Screens that belong to a signed-in member. A signed-out visitor goes to sign in when this browser already has an
   account and to sign up when it does not. */
const OPEN = ['/register', '/login', '/verify', '/reset', '/reset/new', '/landing', '/terms', '/welcome'];

export function RequireAuth({ children, known = [] }: { children: React.ReactNode; known?: string[] }) {
  const { s } = useStore();
  const { pathname } = useLocation();
  /* A path this build has no screen for is not private: it reaches the 404, which picks its own frame. */
  if (s.signedIn || OPEN.includes(pathname) || !known.includes(pathname)) return <>{children}</>;
  return <Navigate to={s.account ? '/login' : '/register'} replace />;
}
