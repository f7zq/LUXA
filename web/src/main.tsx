import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/index.css';

import { App } from './App';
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
