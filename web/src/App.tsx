import { Route, Routes, Link } from 'react-router-dom';
import type { ComponentType } from 'react';
import { MOCKUPS } from './mockups';
import { Home } from './screens/Home';
import { Privacy, Terms } from './screens/Legal';
import { Register } from './screens/Register';
import { Login } from './screens/Login';
import { Verify } from './screens/Verify';
import { AuthConfirm } from './screens/AuthConfirm';
import { Reset } from './screens/Reset';
import { ResetNew } from './screens/ResetNew';
import { Shell } from './ui/Shell';
import { useI18n } from './i18n';

/* One route per approved screen. A screen that is not drawn yet keeps its route and says so, so the set of
   addresses always matches the mockup index. */
const BUILT: Record<string, ComponentType> = {
  '/register': Register,
  '/': Home,
  '/login': Login,
  '/verify': Verify,
  '/auth-confirm': AuthConfirm,
  '/reset': Reset,
  '/reset/new': ResetNew,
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
        <Link to="/mockups" className="text-sm2 font-semibold text-goldBright">{t.pending.back} ←</Link>
      </div>
    </Shell>
  );
}

function Board() {
  const { t } = useI18n();
  return (
    <Shell path="/mockups">
      <div className="pt-6">
        <h1 className="m-0 text-title font-bold">{t.mockupBoard.title}</h1>
        <p className="mb-4 mt-2 text-base2 text-ink2">{t.mockupBoard.sub}</p>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
          {MOCKUPS.map((m) => (
            <Link key={m.n} to={m.route} className="card flex items-center gap-2 p-2.5">
              <span className="font-en text-meta text-gold">{m.n}</span>
              <span className="min-w-0 flex-1 truncate text-sm2">{m.ar}</span>
              <span className="font-en text-[10px] text-ink3">{m.w}</span>
            </Link>
          ))}
        </div>
      </div>
    </Shell>
  );
}

export function App() {
  const routes = Array.from(new Set(MOCKUPS.map((m) => m.route)));
  return (
    <Routes>
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      {routes.map((r) => {
        const Screen = BUILT[r];
        return <Route key={r} path={r} element={Screen ? <Screen /> : <Pending route={r} />} />;
      })}
      <Route path="/mockups" element={<Board />} />
      <Route path="*" element={<Pending route="*" />} />
    </Routes>
  );
}
