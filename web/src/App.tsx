import { Suspense, lazy, type ComponentType } from 'react';
import { useParams } from 'react-router-dom';
import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MOCKUPS } from './mockups';
import { Shell } from './ui/Shell';
import { RequireAuth } from './ui/RequireAuth';
import { AdminGate } from './ui/AdminGate';
import { applyReadScale, READ_SCALE_EVENT } from './lib/readScale';
import { PageSkeleton } from './ui/Skeleton';
import { SettingsIndex, SettingsAccess, SettingsAccessDevices, SettingsAccessPassword, SettingsProfile, SettingsPrivacy, SettingsNotifications, SettingsLearning, SettingsCommunity, SettingsAppearance, SettingsBilling, SettingsData, SettingsFamily, SettingsDanger, SettingsInvoices } from './screens/Settings';
import { UpdateBar } from './ui/UpdateBar';
import { SaveErrorBar } from './ui/SaveErrorBar';
import { Birthday } from './ui/Birthday';
import { useI18n } from './i18n';
import { useStore } from './store';
import { kidsMode, blockedForKids } from './lib/kidsPlan';
import { DeletedBar } from './ui/DeletedBar';
import { Numerals } from './ui/Numerals';

/* The paths the reader actually opened, kept for the search screen's list of what was opened last. Only a path the
   site's own sitemap lists is recorded, so the list never offers a screen the site does not name. */
function OpenTracker() {
  const { pathname } = useLocation();
  const { rememberOpen } = useStore();
  const { t } = useI18n();
  useEffect(() => {
    /* Only a screen the site itself lists is worth offering again, and the sitemap is that list. */
    if (t.sitemap.groups.some((g) => g.links.some((l) => l.to === pathname))) rememberOpen(pathname);
  }, [pathname, rememberOpen, t.sitemap.groups]);
  return null;
}

/* Every screen is its own file, fetched when its address is opened, so the first page a visitor loads carries
   the frame and the front door only. While a screen is on its way the shell stays up and its middle column
   holds the loading shapes, so nothing stands empty and nothing jumps when the screen arrives. */
const RELOAD_KEY = 'luxa-screen-reload';

const screen = (load: () => Promise<Record<string, unknown>>, name: string) =>
  lazy(async () => {
    try {
      const module = await load();
      try {
        sessionStorage.removeItem(RELOAD_KEY);
      } catch {
        /* private mode blocks storage; the reload guard simply does not apply there */
      }
      return { default: module[name] as ComponentType<Record<string, unknown>> };
    } catch (error) {
      /* A tab left open across a deploy asks for a file the new build no longer has. Reload once so the page
         picks up the current build instead of landing on the error screen. If the reload does not fix it the
         error screen shows as usual, so a real fault is never hidden behind a reload loop. */
      let reloaded = '1';
      try {
        reloaded = sessionStorage.getItem(RELOAD_KEY) ?? '';
      } catch {
        /* no storage: fall through to the error screen */
      }
      if (!reloaded) {
        try {
          sessionStorage.setItem(RELOAD_KEY, '1');
        } catch {
          /* no storage: fall through to the error screen */
        }
        window.location.reload();
        return new Promise<never>(() => undefined);
      }
      throw error;
    }
  });

const Signup = screen(() => import('./screens/Signup'), 'Signup');
const Signin = screen(() => import('./screens/Signin'), 'Signin');
const Verify = screen(() => import('./screens/Verify'), 'Verify');
const Reset = screen(() => import('./screens/Reset'), 'Reset');
const ResetNew = screen(() => import('./screens/ResetNew'), 'ResetNew');
const Landing = screen(() => import('./screens/Landing'), 'Landing');
const Home = screen(() => import('./screens/Home'), 'Home');
const Points = screen(() => import('./screens/Points'), 'Points');
const Lesson = screen(() => import('./screens/Lesson'), 'Lesson');
const Unit3 = screen(() => import('./screens/Unit3'), 'Unit3');
const Review = screen(() => import('./screens/Review'), 'Review');
const Flashcards = screen(() => import('./screens/Flashcards'), 'Flashcards');
const Speed = screen(() => import('./screens/Speed'), 'Speed');
const Practice = screen(() => import('./screens/Practice'), 'Practice');
const Questions = screen(() => import('./screens/Questions'), 'Questions');
const Mistakes = screen(() => import('./screens/Mistakes'), 'Mistakes');
const Placement = screen(() => import('./screens/Placement'), 'Placement');
const LevelTest = screen(() => import('./screens/LevelTest'), 'LevelTest');
const DailyAssessment = screen(() => import('./screens/DailyAssessment'), 'DailyAssessment');
const Dictionary = screen(() => import('./screens/Dictionary'), 'Dictionary');
const Library = screen(() => import('./screens/Library'), 'Library');
const LibraryStory = screen(() => import('./screens/LibraryStory'), 'LibraryStory');
const Sessions = screen(() => import('./screens/Sessions'), 'Sessions');
const Security = screen(() => import('./screens/Security'), 'Security');
const YourData = screen(() => import('./screens/YourData'), 'YourData');
const Subscription = screen(() => import('./screens/Subscription'), 'Subscription');
const SubscriptionDone = screen(() => import('./screens/SubscriptionDone'), 'SubscriptionDone');
const Orders = screen(() => import('./screens/Orders'), 'Orders');
const Welcome = screen(() => import('./screens/Welcome'), 'Welcome');
const Onboarding = screen(() => import('./screens/Onboarding'), 'Onboarding');
const Search = screen(() => import('./screens/Search'), 'Search');
const CommunityHub = screen(() => import('./screens/CommunityHub'), 'CommunityHub');
const LessonWord = screen(() => import('./screens/LessonWord'), 'LessonWord');
const Messages = screen(() => import('./screens/Messages'), 'Messages');
const Thread = screen(() => import('./screens/Messages'), 'Thread');
const Communities = screen(() => import('./screens/Communities'), 'Communities');
const Games = screen(() => import('./screens/Games'), 'Games');
const Learn = screen(() => import('./screens/Learn'), 'Learn');
const Profile = screen(() => import('./screens/Profile'), 'Profile');
const MemberProfile = screen(() => import('./screens/MemberProfile'), 'MemberProfile');
const ProfileAchievements = screen(() => import('./screens/ProfileAchievements'), 'ProfileAchievements');
const Notifications = screen(() => import('./screens/Notifications'), 'Notifications');
const AdminHome = screen(() => import('./admin/AdminHome'), 'AdminHome');
const AdminUsers = screen(() => import('./admin/AdminUsers'), 'AdminUsers');
const AdminUser = screen(() => import('./admin/AdminUser'), 'AdminUser');
const AdminContent = screen(() => import('./admin/AdminContent'), 'AdminContent');
const AdminBilling = screen(() => import('./admin/AdminBilling'), 'AdminBilling');
const AdminCommunity = screen(() => import('./admin/AdminCommunity'), 'AdminCommunity');
const AdminReportsPanel = screen(() => import('./admin/AdminReports'), 'AdminReports');
const AdminMessages = screen(() => import('./admin/AdminMessages'), 'AdminMessages');
const AdminSupport = screen(() => import('./admin/AdminSupport'), 'AdminSupport');
const AdminSettings = screen(() => import('./admin/AdminSettings'), 'AdminSettings');
const NotFound = screen(() => import('./screens/NotFound'), 'NotFound');
const Rooms = screen(() => import('./screens/Rooms'), 'Rooms');
const Room = screen(() => import('./screens/Room'), 'Room');
const Sitemap = screen(() => import('./screens/Sitemap'), 'Sitemap');
const Pricing = screen(() => import('./screens/Pricing'), 'Pricing');
const KidsSafe = screen(() => import('./screens/KidsSafe'), 'KidsSafe');
const Privacy = screen(() => import('./screens/Legal'), 'Privacy');
const Support = screen(() => import('./screens/Legal'), 'Support');
const Terms = screen(() => import('./screens/Legal'), 'Terms');

/* One route per approved screen. A screen that is not drawn yet keeps its route and says so, so the set of
   addresses always matches the mockup index. */
/* The front door. A visitor who has not signed in gets the public landing page, and a member gets the feed,
   so the first thing anyone sees is a real page rather than a sign-up form. */
function Root() {
  const { s } = useStore();
  return s.signedIn ? <Home /> : <Landing />;
}

const BUILT: Record<string, ComponentType> = {
  /* the same two screens answer to both spellings, so a link written either way lands on the form */
  '/register': Signup,
  '/signup': Signup,
  '/': Root,
  '/login': Signin,
  '/signin': Signin,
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
  '/kids-lock': KidsSafe,
  '/rooms': Rooms,
  '/orders': Orders,
  '/welcome': Welcome,
  '/onboarding': Onboarding,
  '/search': Search,
  '/community/hub': CommunityHub,
  '/profile': Profile,
  /* النقاط lives on the achievements screen, which is where the sidebar tab already goes; the route keeps an
     older link from landing on a missing page. */
  '/points': Points,
  '/profile/achievements': ProfileAchievements,
  /* 11-SETTINGS-IA: a path per section, so a link from a message opens the section itself. */
  '/settings': SettingsIndex,
  '/settings/access': SettingsAccess,
  '/settings/access/devices': SettingsAccessDevices,
  '/settings/access/password': SettingsAccessPassword,
  '/settings/profile': SettingsProfile,
  '/settings/privacy': SettingsPrivacy,
  '/settings/notifications': SettingsNotifications,
  '/settings/learning': SettingsLearning,
  '/settings/community': SettingsCommunity,
  '/settings/appearance': SettingsAppearance,
  '/settings/billing': SettingsBilling,
  '/settings/data': SettingsData,
  '/settings/family': SettingsFamily,
  '/settings/danger': SettingsDanger,
  '/settings/billing/invoices': SettingsInvoices,
  /* the profile editor keeps its old screen until T2 is built on its own path */
  '/notifications': Notifications,
  '/admin': AdminHome,
  '/admin/users': AdminUsers,
  '/admin/content': AdminContent,
  '/admin/billing': AdminBilling,
  '/admin/community': AdminCommunity,
  '/admin/messages': AdminMessages,
  '/admin/support': AdminSupport,
  '/admin/settings': AdminSettings,
  '/admin/hub': () => <Navigate to="/admin" replace />,
  '/admin/reports': AdminReportsPanel,
  '/admin/hub/reports': () => <Navigate to="/admin/reports" replace />,
  '/messages': Messages,
  '/messages/thread': () => <Thread />,
  '/messages/reply': () => <Thread mode="reply" />,
  '/messages/emoji': () => <Thread mode="emoji" />,
};

/* A cold visit to an admin address used to paint the member frame first and then replace it with the panel, which
   moved what was already on screen: the two bands do not share a shell. The chunk for the address is fetched
   before the first render instead, so the member frame is never shown for a band that looks nothing like it. */
const ADMIN_CHUNKS: [string, () => Promise<unknown>][] = [
  ['/admin/users/', () => import('./admin/AdminUser')],
  ['/admin/users', () => import('./admin/AdminUsers')],
  ['/admin/content', () => import('./admin/AdminContent')],
  ['/admin/billing', () => import('./admin/AdminBilling')],
  ['/admin/community', () => import('./admin/AdminCommunity')],
  ['/admin/messages', () => import('./admin/AdminMessages')],
  ['/admin/support', () => import('./admin/AdminSupport')],
  ['/admin/settings', () => import('./admin/AdminSettings')],
  ['/admin/reports', () => import('./admin/AdminReports')],
  ['/admin/hub', () => import('./admin/AdminHome')],
  ['/admin', () => import('./admin/AdminHome')],
];

/* Addresses that only forward. The move happens before the first render, so a bookmarked address lands on its
   screen in one step instead of drawing a frame and then replacing it. */
export const ROUTE_REDIRECTS: Record<string, string> = {
  /* 12-SITE-IA · طبقة الدخول: لكل سطح عنوان واحد. */
  '/signup': '/register',
  '/signin': '/login',
  /* 12-SITE-IA · طبقة التعلّم: L9 صار وضعًا داخل L8، وL12 وضعًا داخل L11. */
  '/questions': '/practice?mode=questions',
  /* 12-SITE-IA · طبقة المجتمع: C10 وC11 صارا تبويبين داخل C9، وC12 حالة منه. */
  '/community/hub': '/communities?tab=hub',
  '/community': '/communities',
  '/messages/reply': '/messages/thread?mode=reply',
  '/messages/emoji': '/messages/thread?mode=emoji',
  '/points': '/profile?tab=points',
  /* قرار ٨ ديسمبر: مدخل واحد لكل إعداد — الاشتراك والحماية العائلية والبيانات صارت في /settings. */
  '/subscription': '/settings/billing',
  '/kids-lock': '/settings/family',
  '/your-data': '/settings/data',
  '/profile/achievements': '/profile?tab=achievements',
  '/level-test': '/placement?mode=level',
  '/admin/hub': '/admin',
  '/admin/hub/reports': '/admin/reports',
  '/security': '/settings/access',
  '/sessions': '/settings/access/devices',
  '/orders': '/settings/billing/invoices',
  /* A payment address with no screen of its own opens the plan, not the 404. */
  '/pay': '/settings/billing',
  '/profile/settings': '/settings/profile',
};

export const resolveRoute = (path: string) => ROUTE_REDIRECTS[path] ?? path;

export function preloadRoute(path: string): Promise<unknown> {
  const hit = ADMIN_CHUNKS.find(([prefix]) => path === prefix || path.startsWith(prefix + '/') || path.startsWith(prefix));
  return hit ? hit[1]() : Promise.resolve();
}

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

/* Held while a screen's file arrives: the frame for a member, a plain column for a visitor who has no
   columns yet. */
function Loading() {
  const { pathname } = useLocation();
  const { s } = useStore();
  if (!s.signedIn) {
    return (
      <div className="min-h-screen bg-page">
        <main className="mx-auto w-full max-w-[400px] px-5 pb-14 pt-20">
          <PageSkeleton />
        </main>
      </div>
    );
  }
  /* The admin band has its own shell, so the member frame is never shown while an admin screen is on its way:
     the band draws its own background and nothing else for the frame it takes. */
  if (pathname.startsWith('/admin')) return <div className="min-h-screen bg-bg" />;
  return (
    <Shell path={pathname}>
      <PageSkeleton />
    </Shell>
  );
}

/* C12: عنوان العضو يفتح الملف نفسه بحالة عضو، فلا صفحة ثانية للملف العام.
   /u/<handle> كان بيعرض ملف القارئ نفسه أيا كان العنوان، فالضغط على اسم صاحب المنشور كان بيفتح ملفك أنت.
   دلوقتي العنوان بيفتح صاحب العنوان، ولو العنوان هو اسمك بيفتح ملفك بضوابطه. */
function MemberRoute() {
  const { handle = '' } = useParams();
  const own = useStore().s.profile.username;
  return handle && own && handle === own ? <Profile /> : <MemberProfile />;
}

export function App() {
  /* حجم خط القراءة يُطبَّق عند الإقلاع وعند كل تغيير من قسم المظهر. */
  useEffect(() => {
    applyReadScale();
    window.addEventListener(READ_SCALE_EVENT, applyReadScale);
    return () => window.removeEventListener(READ_SCALE_EVENT, applyReadScale);
  }, []);
  const routes = Array.from(new Set([...MOCKUPS.map((m) => m.route), ...Object.keys(BUILT)])).filter(
    (r) => !(r in ROUTE_REDIRECTS),
  );
  /* On the kids plan the sections that need a grown-up never render: the address lands on the lock screen
     instead of the screen behind it, so hiding an entry point is not what holds the mode up. */
  const { s } = useStore();
  const kids = kidsMode(s);
  return (
    <RequireAuth>
      <UpdateBar />
      <SaveErrorBar />
      <DeletedBar />
      <Birthday />
      <Numerals />
      <OpenTracker />
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/support" element={<Support />} />
          {Object.entries(ROUTE_REDIRECTS).map(([from, to]) => (
            <Route key={from} path={from} element={<Navigate to={to} replace />} />
          ))}
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/rooms/:id" element={kids ? <KidsSafe /> : <Room />} />
          <Route path="/u/:handle" element={<MemberRoute />} />
          <Route path="/admin/users/:id" element={<AdminGate>{kids ? <KidsSafe /> : <AdminUser />}</AdminGate>} />
          {routes.map((r) => {
            const Screen = BUILT[r];
            if (!Screen) return <Route key={r} path={r} element={<Pending route={r} />} />;
            const el = kids && blockedForKids(r) ? <KidsSafe /> : <Screen />;
            return <Route key={r} path={r} element={r.startsWith('/admin') ? <AdminGate>{el}</AdminGate> : el} />;
          })}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </RequireAuth>
  );
}
