import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { SettingsProvider } from './settings';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { VisitBeacon } from './components/VisitBeacon';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { RequireAuth } from './auth/pages/RequireAuth';
import type { ReactNode } from 'react';

const Feed = lazy(() => import('./feed/Feed').then((module) => ({ default: module.Feed })));
const Hub = lazy(() => import('./community/Hub').then((module) => ({ default: module.Hub })));
const Online = lazy(() => import('./community/Online').then((module) => ({ default: module.Online })));
const Chat = lazy(() => import('./chat/Chat').then((module) => ({ default: module.Chat })));
const Arcade = lazy(() => import('./games/Arcade').then((module) => ({ default: module.Arcade })));
const Points = lazy(() => import('./points/Points').then((module) => ({ default: module.Points })));
const Events = lazy(() => import('./points/Events').then((module) => ({ default: module.Events })));
const Notifications = lazy(() => import('./chat/Notifications').then((module) => ({ default: module.Notifications })));
const Home = lazy(() => import('./pages/Home').then((module) => ({ default: module.Home })));
const Legal = lazy(() => import('./pages/Legal').then((module) => ({ default: module.Legal })));
const Contact = lazy(() => import('./pages/Contact').then((module) => ({ default: module.Contact })));
const Pricing = lazy(() => import('./pages/Pricing').then((module) => ({ default: module.Pricing })));
const Sitemap = lazy(() => import('./pages/Sitemap').then((module) => ({ default: module.Sitemap })));
const Dictionary = lazy(() => import('./library/Dictionary').then((module) => ({ default: module.Dictionary })));
const Library = lazy(() => import('./library/Library').then((module) => ({ default: module.Library })));
const LibraryItem = lazy(() => import('./library/Item').then((module) => ({ default: module.LibraryItem })));
const Search = lazy(() => import('./library/Search').then((module) => ({ default: module.Search })));
const NotFound = lazy(() => import('./pages/NotFound').then((module) => ({ default: module.NotFound })));
const Account = lazy(() => import('./auth/pages/Account').then((module) => ({ default: module.Account })));
const Look = lazy(() => import('./auth/pages/Look').then((module) => ({ default: module.Look })));
const Checkout = lazy(() => import('./pay/Checkout').then((module) => ({ default: module.Checkout })));
const PayDone = lazy(() => import('./pay/Done').then((module) => ({ default: module.PayDone })));
const Orders = lazy(() => import('./pay/Orders').then((module) => ({ default: module.Orders })));
const PayPanel = lazy(() => import('./admin/PayPanel').then((module) => ({ default: module.PayPanel })));
const PaySettings = lazy(() => import('./admin/PaySettings').then((module) => ({ default: module.PaySettings })));
const Moderation = lazy(() => import('./admin/Moderation').then((module) => ({ default: module.Moderation })));
const PointsPanel = lazy(() => import('./admin/PointsPanel').then((module) => ({ default: module.PointsPanel })));
const Certificates = lazy(() => import('./cert/Certificates').then((module) => ({ default: module.Certificates })));
const CertVerify = lazy(() => import('./cert/Verify').then((module) => ({ default: module.CertVerify })));
const Profile = lazy(() => import('./profile/Profile').then((module) => ({ default: module.Profile })));
const Support = lazy(() => import('./support/Support').then((module) => ({ default: module.Support })));
const Teams = lazy(() => import('./teams/Teams').then((module) => ({ default: module.Teams })));
const SiteSettings = lazy(() => import('./admin/SiteSettings').then((module) => ({ default: module.SiteSettings })));
const AdminSecurity = lazy(() => import('./admin/Security').then((module) => ({ default: module.Security })));
const BackupsPanel = lazy(() => import('./admin/Backups').then((module) => ({ default: module.BackupsPanel })));
const AdsPanel = lazy(() => import('./admin/AdsPanel').then((module) => ({ default: module.AdsPanel })));
const ResourceControl = lazy(() => import('./admin/ResourceControl').then((module) => ({ default: module.ResourceControl })));
const GameAccess = lazy(() => import('./admin/GameAccess').then((module) => ({ default: module.GameAccess })));
const CurriculumAdmin = lazy(() => import('./admin/Curriculum').then((module) => ({ default: module.CurriculumAdmin })));
const Confirm = lazy(() => import('./auth/pages/Confirm').then((module) => ({ default: module.Confirm })));
const GoogleBack = lazy(() => import('./auth/pages/GoogleBack').then((module) => ({ default: module.GoogleBack })));
const Data = lazy(() => import('./auth/pages/Data').then((module) => ({ default: module.Data })));
const Login = lazy(() => import('./auth/pages/Login').then((module) => ({ default: module.Login })));
const NewPassword = lazy(() => import('./auth/pages/NewPassword').then((module) => ({ default: module.NewPassword })));
const Register = lazy(() => import('./auth/pages/Register').then((module) => ({ default: module.Register })));
const Reset = lazy(() => import('./auth/pages/Reset').then((module) => ({ default: module.Reset })));
const Security = lazy(() => import('./auth/pages/Security').then((module) => ({ default: module.Security })));
const Sessions = lazy(() => import('./auth/pages/Sessions').then((module) => ({ default: module.Sessions })));
const Verify = lazy(() => import('./auth/pages/Verify').then((module) => ({ default: module.Verify })));
const Welcome = lazy(() => import('./auth/pages/Welcome').then((module) => ({ default: module.Welcome })));
const Roadmap = lazy(() => import('./learn/Roadmap').then((module) => ({ default: module.Roadmap })));
const CurriculumDayTest = lazy(() => import('./learn/CurriculumDayTest').then((module) => ({ default: module.CurriculumDayTest })));
const Unit = lazy(() => import('./learn/Unit').then((module) => ({ default: module.Unit })));
const Lesson = lazy(() => import('./learn/Lesson').then((module) => ({ default: module.Lesson })));
const Review = lazy(() => import('./learn/Review').then((module) => ({ default: module.Review })));
const Train = lazy(() => import('./learn/Train').then((module) => ({ default: module.Train })));
const Flashcards = lazy(() => import('./learn/Flashcards').then((module) => ({ default: module.Flashcards })));
const Speed = lazy(() => import('./learn/Speed').then((module) => ({ default: module.Speed })));
const Questions = lazy(() => import('./learn/Questions').then((module) => ({ default: module.Questions })));
const LevelTest = lazy(() => import('./learn/LevelTest').then((module) => ({ default: module.LevelTest })));
const Placement = lazy(() => import('./learn/Placement').then((module) => ({ default: module.Placement })));
const Mistakes = lazy(() => import('./learn/Mistakes').then((module) => ({ default: module.Mistakes })));
const Bot = lazy(() => import('./bot/Chat').then((module) => ({ default: module.Bot })));
const BotPanel = lazy(() => import('./admin/BotPanel').then((module) => ({ default: module.BotPanel })));
const KidsPanel = lazy(() => import('./admin/KidsPanel').then((module) => ({ default: module.KidsPanel })));
const Closures = lazy(() => import('./admin/Closures').then((module) => ({ default: module.Closures })));
const Monitor = lazy(() => import('./admin/Monitor').then((module) => ({ default: module.Monitor })));
const Analytics = lazy(() => import('./admin/Analytics').then((module) => ({ default: module.Analytics })));
const Import = lazy(() => import('./admin/Import').then((module) => ({ default: module.Import })));
const AdminHome = lazy(() => import('./admin/Home').then((module) => ({ default: module.AdminHome })));
const CommunityAdmin = lazy(() => import('./admin/Community').then((module) => ({ default: module.CommunityAdmin })));
const Supervision = lazy(() => import('./admin/Supervision').then((module) => ({ default: module.Supervision })));
const EventsAdmin = lazy(() => import('./admin/Events').then((module) => ({ default: module.EventsAdmin })));
const KidsLock = lazy(() => import('./kids/Lock').then((module) => ({ default: module.KidsLock })));
const AccountClosed = lazy(() => import('./pages/Closed').then((module) => ({ default: module.AccountClosed })));

// Dev-only component page. `import.meta.env.DEV` is false in production builds, so this import is removed from dist.
const DevStyleguide = import.meta.env.DEV ? lazy(() => import('./dev/Styleguide')) : null;

/** The kids lock sits over every route: a locked account sees this screen and nothing else. */
function LockGate({ children }: { children: ReactNode }) {
  const { status, me } = useAuth();
  if (status === 'in' && me?.closed) return <AccountClosed />;
  if (status === 'in' && me?.locked) return <KidsLock />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <SettingsProvider>
        <ToastProvider>
          <BrowserRouter>
            <AuthProvider>
            <VisitBeacon />
            <Suspense fallback={<div className="muted" role="status" aria-live="polite">جارٍ تحميل الصفحة…</div>}>
            <LockGate>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="privacy" element={<Legal kind="privacy" />} />
                <Route path="terms" element={<Legal kind="terms" />} />
                <Route path="pricing" element={<Pricing />} />
                <Route path="contact" element={<Contact />} />
                <Route path="sitemap" element={<Sitemap />} />
                {DevStyleguide && <Route path="__dev/components" element={<Suspense fallback={null}><DevStyleguide /></Suspense>} />}
                <Route path="login" element={<Login />} />
                <Route path="register" element={<Register />} />
                <Route path="verify" element={<Verify />} />
                <Route path="auth/confirm" element={<Confirm />} />
                <Route path="auth/google" element={<GoogleBack />} />
                <Route path="reset" element={<Reset />} />
                <Route path="reset/new" element={<NewPassword />} />
                <Route path="welcome" element={<RequireAuth><Welcome /></RequireAuth>} />
                <Route path="account" element={<RequireAuth><Account /></RequireAuth>} />
                <Route path="account/style" element={<RequireAuth><Look /></RequireAuth>} />
                <Route path="pay" element={<RequireAuth><Checkout /></RequireAuth>} />
                <Route path="pay/done" element={<RequireAuth><PayDone /></RequireAuth>} />
                <Route path="orders" element={<RequireAuth><Orders /></RequireAuth>} />
                <Route path="account/sessions" element={<RequireAuth><Sessions /></RequireAuth>} />
                <Route path="account/security" element={<RequireAuth><Security /></RequireAuth>} />
                <Route path="account/data" element={<RequireAuth><Data /></RequireAuth>} />
                <Route path="learn" element={<RequireAuth><Roadmap /></RequireAuth>} />
                <Route path="learn/day-test" element={<RequireAuth><CurriculumDayTest /></RequireAuth>} />
                <Route path="dictionary" element={<RequireAuth><Dictionary /></RequireAuth>} />
                <Route path="library" element={<RequireAuth><Library /></RequireAuth>} />
                <Route path="library/:slug" element={<RequireAuth><LibraryItem /></RequireAuth>} />
                <Route path="search" element={<RequireAuth><Search /></RequireAuth>} />
                <Route path="learn/unit/:level/:unit" element={<RequireAuth><Unit /></RequireAuth>} />
                <Route path="learn/lesson/:activity" element={<RequireAuth><Lesson /></RequireAuth>} />
                <Route path="learn/review" element={<RequireAuth><Review /></RequireAuth>} />
                <Route path="learn/train" element={<RequireAuth><Train /></RequireAuth>} />
                <Route path="learn/cards" element={<RequireAuth><Flashcards /></RequireAuth>} />
                <Route path="learn/speed" element={<RequireAuth><Speed /></RequireAuth>} />
                <Route path="learn/questions" element={<RequireAuth><Questions /></RequireAuth>} />
                <Route path="learn/questions/:id" element={<RequireAuth><Questions /></RequireAuth>} />
                <Route path="learn/level-test" element={<RequireAuth><LevelTest /></RequireAuth>} />
                <Route path="learn/placement" element={<RequireAuth><Placement /></RequireAuth>} />
                <Route path="learn/mistakes" element={<RequireAuth><Mistakes /></RequireAuth>} />
                <Route path="bot" element={<RequireAuth><Bot /></RequireAuth>} />
                <Route path="admin/bot" element={<RequireAuth><BotPanel /></RequireAuth>} />
                <Route path="admin/pay" element={<RequireAuth><PayPanel /></RequireAuth>} />
                <Route path="admin/pay/settings" element={<RequireAuth><PaySettings /></RequireAuth>} />
                <Route path="admin/moderation" element={<RequireAuth><Moderation /></RequireAuth>} />
                <Route path="admin/kids" element={<RequireAuth><KidsPanel /></RequireAuth>} />
                <Route path="admin" element={<RequireAuth><AdminHome /></RequireAuth>} />
                <Route path="admin/community" element={<RequireAuth><CommunityAdmin /></RequireAuth>} />
                <Route path="admin/supervision" element={<RequireAuth><Supervision /></RequireAuth>} />
                <Route path="admin/events" element={<RequireAuth><EventsAdmin /></RequireAuth>} />
                <Route path="admin/monitor" element={<RequireAuth><Monitor /></RequireAuth>} />
                <Route path="admin/analytics" element={<RequireAuth><Analytics /></RequireAuth>} />
                <Route path="admin/resources" element={<RequireAuth><ResourceControl /></RequireAuth>} />
                <Route path="admin/games" element={<RequireAuth><GameAccess /></RequireAuth>} />
                <Route path="admin/curriculum" element={<RequireAuth><CurriculumAdmin /></RequireAuth>} />
                <Route path="admin/import" element={<RequireAuth><Import /></RequireAuth>} />
                <Route path="admin/closures" element={<RequireAuth><Closures /></RequireAuth>} />
                <Route path="admin/points" element={<RequireAuth><PointsPanel /></RequireAuth>} />
                <Route path="certificates" element={<RequireAuth><Certificates /></RequireAuth>} />
                <Route path="verify/certificate" element={<CertVerify />} />
                <Route path="u/:username" element={<Profile />} />
                <Route path="community" element={<RequireAuth><Feed /></RequireAuth>} />
                <Route path="community/hub" element={<RequireAuth><Hub /></RequireAuth>} />
                <Route path="community/online" element={<RequireAuth><Online /></RequireAuth>} />
                <Route path="chat" element={<RequireAuth><Chat /></RequireAuth>} />
                <Route path="games" element={<RequireAuth><Arcade /></RequireAuth>} />
                <Route path="notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
                <Route path="points" element={<RequireAuth><Points /></RequireAuth>} />
                <Route path="events" element={<RequireAuth><Events /></RequireAuth>} />
                <Route path="support" element={<Support />} />
                <Route path="teams" element={<RequireAuth><Teams /></RequireAuth>} />
                <Route path="admin/settings" element={<RequireAuth><SiteSettings /></RequireAuth>} />
                <Route path="admin/security" element={<RequireAuth><AdminSecurity /></RequireAuth>} />
                <Route path="admin/backups" element={<RequireAuth><BackupsPanel /></RequireAuth>} />
                <Route path="admin/ads" element={<RequireAuth><AdsPanel /></RequireAuth>} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
            </LockGate>
            </Suspense>
          </AuthProvider>
          </BrowserRouter>
        </ToastProvider>
      </SettingsProvider>
    </ErrorBoundary>
  );
}
