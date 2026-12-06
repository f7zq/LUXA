import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import './styles/index.css';

import { App } from './App';

document.documentElement.lang = 'ar';
document.documentElement.dir = 'rtl';

// Static hosts that cannot rewrite unknown paths to index.html need hash routing; the app itself uses real paths.
const Router = import.meta.env.VITE_HASH_ROUTER === '1' ? HashRouter : BrowserRouter;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <App />
    </Router>
  </StrictMode>,
);
