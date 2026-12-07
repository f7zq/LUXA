import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/index.css';

import { App, preloadRoute, resolveRoute } from './App';
import { I18nProvider } from './i18n';
import { ThemeProvider } from './theme';
import { StoreProvider } from './store';
import { ErrorBoundary } from './ui/ErrorBoundary';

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

/* The boot shell stays up until the screen the address asks for is in hand, so the app draws once, complete. */
const draw = () =>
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

const target = resolveRoute(window.location.pathname);
if (target !== window.location.pathname) {
  window.history.replaceState(null, '', target + window.location.search + window.location.hash);
}

void Promise.race([preloadRoute(target), new Promise((r) => setTimeout(r, 1200))]).finally(draw);
