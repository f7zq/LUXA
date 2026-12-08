import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '../store';
import { kidsLocked } from '../lib/kidsPlan';
import { KidsLock } from '../screens/KidsLock';

/* The welcome page is the front door: a visitor who has no session sees it first, and the only other screens
   that open without one are the sign-in, the sign-up, the confirmation step inside that sign-up, the two
   password-reset screens and the three legal pages the sign-up itself links to. Every other address needs a
   session; the address a visitor asked for is kept and returned to once they have signed in. */
const OPEN_WITHOUT_SESSION = ['/landing', '/login', '/signin', '/register', '/signup', '/verify', '/reset', '/reset/new', '/terms', '/privacy', '/support', '/sitemap', '/pricing', '/welcome', '/onboarding'];
/* خطوة إتمام البيانات: الحساب المؤكَّد يمرّ منها قبل أي شاشة أخرى، فلا يدخل الموقع ناقصًا. */
const ONBOARDING = ['/welcome', '/onboarding'];

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { s } = useStore();
  const { pathname, search } = useLocation();
  /* Under 18 with the kids plan not on: the page stays where it is, the lock is laid over it, and the only way
     out is the payment page the lock points at. */
  if (kidsLocked(s))
    return (
      <>
        {children}
        <KidsLock />
      </>
    );
  /* حساب دخل بالرمز ولم يكمل بياناته: يُعاد إلى الخطوة الثالثة قبل أي شاشة أخرى. */
  if (s.signedIn && s.account && !s.account.profileComplete && !ONBOARDING.includes(pathname))
    return <Navigate to="/welcome" replace />;
  if (s.signedIn || OPEN_WITHOUT_SESSION.includes(pathname)) return <>{children}</>;
  return <Navigate to="/landing" replace state={{ from: pathname + search }} />;
}
