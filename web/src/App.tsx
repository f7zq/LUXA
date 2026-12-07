import { Navigate, Route, Routes } from 'react-router-dom';
import type { ComponentType } from 'react';
import { MOCKUPS } from './mockups';
import { Home } from './screens/Home';
import { Privacy, Support, Terms } from './screens/Legal';
import { Sitemap } from './screens/Sitemap';
import { Rooms } from './screens/Rooms';
import { Room } from './screens/Room';
import { Signup } from './screens/Signup';
import { Signin } from './screens/Signin';
import { Verify } from './screens/Verify';
import { Reset } from './screens/Reset';
import { ResetNew } from './screens/ResetNew';
import { Landing } from './screens/Landing';
import { Lesson } from './screens/Lesson';
import { Unit3 } from './screens/Unit3';
import { Review } from './screens/Review';
import { Flashcards } from './screens/Flashcards';
import { Speed } from './screens/Speed';
import { Practice } from './screens/Practice';
import { Questions } from './screens/Questions';
import { Mistakes } from './screens/Mistakes';
import { Placement } from './screens/Placement';
import { LevelTest } from './screens/LevelTest';
import { DailyAssessment } from './screens/DailyAssessment';
import { Dictionary } from './screens/Dictionary';
import { Library } from './screens/Library';
import { LibraryStory } from './screens/LibraryStory';
import { Sessions } from './screens/Sessions';
import { Security } from './screens/Security';
import { YourData } from './screens/YourData';
import { Subscription } from './screens/Subscription';
import { SubscriptionDone } from './screens/SubscriptionDone';
import { Orders } from './screens/Orders';
import { Welcome } from './screens/Welcome';
import { Onboarding } from './screens/Onboarding';
import { Search } from './screens/Search';
import { CommunityHub } from './screens/CommunityHub';
import { LessonWord } from './screens/LessonWord';
import { Messages, Thread } from './screens/Messages';
import { Communities } from './screens/Communities';
import { Games } from './screens/Games';
import { Learn } from './screens/Learn';
import { Profile } from './screens/Profile';
import { ProfileAchievements } from './screens/ProfileAchievements';
import { ProfileSettings } from './screens/ProfileSettings';
import { Notifications } from './screens/Notifications';
import { Admin, AdminReports } from './screens/Admin';
import { MemberProfile } from './screens/MemberProfile';
import { NotFound } from './screens/NotFound';
import { Shell } from './ui/Shell';
import { RequireAuth } from './ui/RequireAuth';
import { useI18n } from './i18n';
import { useStore } from './store';

/* One route per approved screen. A screen that is not drawn yet keeps its route and says so, so the set of
   addresses always matches the mockup index. */
/* The front door. A visitor who has not signed in gets the public landing page, and a member gets the feed,
   so the first thing anyone sees is a real page rather than a sign-up form. */
function Root() {
  const { s } = useStore();
  return s.signedIn ? <Home /> : <Landing />;
}

const BUILT: Record<string, ComponentType> = {
  '/register': Signup,
  '/': Root,
  '/login': Signin,
  '/verify': Verify,
  '/reset': Reset,
  '/reset/new': ResetNew,
  '/landing': Landing,
  '/communities': Communities,
  '/games': Games,
  '/learn': Learn,
  '/lesson': Lesson,
  '/lesson/new-word': LessonWord,
  '/unit/3': Unit3,
  '/review': Review,
  '/flashcards': Flashcards,
  '/speed': Speed,
  '/practice': Practice,
  '/questions': Questions,
  '/mistakes': Mistakes,
  '/placement': Placement,
  '/level-test': LevelTest,
  '/daily-assessment': DailyAssessment,
  '/dictionary': Dictionary,
  '/library': Library,
  '/library/story': LibraryStory,
  '/sessions': Sessions,
  '/security': Security,
  '/your-data': YourData,
  '/subscription': Subscription,
  '/subscription/done': SubscriptionDone,
  '/sitemap': Sitemap,
  '/rooms': Rooms,
  '/orders': Orders,
  '/welcome': Welcome,
  '/onboarding': Onboarding,
  '/search': Search,
  '/community/hub': CommunityHub,
  '/profile': Profile,
  /* النقاط lives on the achievements screen, which is where the sidebar tab already goes; the route keeps an
     older link from landing on a missing page. */
  '/points': () => <Navigate to="/profile/achievements" replace />,
  '/profile/achievements': ProfileAchievements,
  '/settings': () => <ProfileSettings standalone />,
  '/profile/settings': () => <Navigate to="/settings" replace />,
  '/notifications': Notifications,
  '/admin': Admin,
  '/admin/reports': AdminReports,
  '/messages': Messages,
  '/messages/thread': () => <Thread />,
  '/messages/reply': () => <Thread mode="reply" />,
  '/messages/emoji': () => <Thread mode="emoji" />,
};

function Pending({ route }: { route: string }) {
  const { t } = useI18n();
  const shots = MOCKUPS.filter((m) => m.route === route);
  return (
    <Shell path={route}>
      <div className="flex flex-col gap-3 pt-6">
        <h1 className="m-0 text-title font-bold">{shots[0]?.ar ?? t.pending.title}</h1>
        <p className="m-0 text-base2 text-ink2">{t.pending.body}</p>
        <ul className="flex flex-col gap-1.5">
          {shots.map((s) => (
            <li key={s.n} className="text-sm2 text-ink3">
              {s.n} · {s.en} · {s.w}px
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}

export function App() {
  const routes = Array.from(new Set([...MOCKUPS.map((m) => m.route), ...Object.keys(BUILT)]));
  return (
    <RequireAuth>
    <Routes>
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/support" element={<Support />} />
      <Route path="/rooms/:id" element={<Room />} />
      <Route path="/u/:handle" element={<MemberProfile />} />
      {routes.map((r) => {
        const Screen = BUILT[r];
        return <Route key={r} path={r} element={Screen ? <Screen /> : <Pending route={r} />} />;
      })}
      <Route path="*" element={<NotFound />} />
    </Routes>
    </RequireAuth>
  );
}
