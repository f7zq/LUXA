import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '../store';

/* Screens that belong to a signed-in member. A signed-out visitor goes to sign in when this browser already has an
   account and to sign up when it does not. */
const OPEN = ['/register', '/login', '/verify', '/reset', '/reset/new', '/landing', '/terms', '/welcome'];

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { s } = useStore();
  const { pathname } = useLocation();
  if (s.signedIn || OPEN.includes(pathname)) return <>{children}</>;
  return <Navigate to={s.account ? '/login' : '/register'} replace />;
}
