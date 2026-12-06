import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/index.css';

import { App } from './App';
import { I18nProvider } from './i18n';
import { ThemeProvider } from './theme';
import { StoreProvider } from './store';
import { ErrorBoundary } from './ui/ErrorBoundary';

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
