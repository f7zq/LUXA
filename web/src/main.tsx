import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/index.css';

import { App, preloadRoute, resolveRoute } from './App';
import { I18nProvider } from './i18n';
import { ThemeProvider } from './theme';
import { StoreProvider } from './store';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { installFocusReturn } from './ui/focusReturn';

/* Escape closes a dialog: focus goes back to the button that opened it, not to the top of the page. */
installFocusReturn();

/* كل أوزان الخطين تُطلب من أول تحميل، فمافيش رقم أو حرف بيظهر بشكل خط احتياطي في أول شاشة. */
for (const fam of ['LUXA Arabic', 'LUXA Latin']) {
  for (const weight of ['400', '600', '700']) {
    document.fonts.load(`${weight} 16px "${fam}"`).catch(() => {
      /* الخط الاحتياطي يكفي لو الملف ماوصلش. */
    });
  }
}

/* The offline shell only exists in a production build; the dev server keeps no cache. */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* No worker means the app still runs, it just needs the network. */
    });
  });
}

/* The gold focus ring belongs to keyboard users. Browsers disagree about :focus-visible after a click or a
   tap (some keep the ring on the pressed control), so the ring is gated on the last input being the keyboard:
   Tab and the arrow keys switch it on, any pointer press switches it off again. */
{
  const root = document.documentElement;
  root.dataset.focusMode = 'pointer';
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Tab' || e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') {
      root.dataset.focusMode = 'keyboard';
    }
  };
  const onPointer = () => { root.dataset.focusMode = 'pointer'; };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('pointerdown', onPointer, true);
  window.addEventListener('touchstart', onPointer, { capture: true, passive: true });
}

/* The boot shell stays up until the screen the address asks for is in hand, so the app draws once, complete.
   It is taken down two frames after that first commit, which is when the browser has painted it. */
const draw = () => {
  createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <ThemeProvider>
        <I18nProvider>
          <BrowserRouter>
            <ErrorBoundary>
              <App />
            </ErrorBoundary>
          </BrowserRouter>
        </I18nProvider>
      </ThemeProvider>
    </StoreProvider>
  </StrictMode>,
  );
  /* The shell comes down when the screen behind it has drawn text, not on a timer: a frame that commits an empty
     placeholder would otherwise uncover an empty page. Three seconds is the cap, so a failure never traps anyone
     behind the shell. */
  let left = 180;
  const handOver = () => {
    const root = document.getElementById('root');
    if ((root && (root.textContent || '').trim().length > 0) || left <= 0) {
      document.documentElement.classList.add('app-ready');
      return;
    }
    left -= 1;
    requestAnimationFrame(handOver);
  };
  requestAnimationFrame(handOver);
};

const target = resolveRoute(window.location.pathname);
/* An address that moves to a mode keeps the query the map gives it: '/questions' lands on
   '/practice?mode=questions', so the mode is part of the address rather than a hidden state. */
const full = target.includes('?') ? target : target + window.location.search + window.location.hash;
if (full !== window.location.pathname + window.location.search + window.location.hash) {
  window.history.replaceState(null, '', full);
}

void Promise.race([preloadRoute(target.split('?')[0]), new Promise((r) => setTimeout(r, 1200))]).finally(draw);
