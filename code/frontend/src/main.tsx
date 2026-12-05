import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './tokens.css';
import './base.css';
import './components.css';
import './rebrand.css';
import './design-system.css';
import './motion.css';
import './print.css';
import App from './App';

// Apply the saved writing direction before React paints. This avoids a one-frame RTL layout flash for English members.
try {
  const initialLanguage = localStorage.getItem('luxa.lang') === 'en' ? 'en' : 'ar';
  document.documentElement.lang = initialLanguage;
  document.documentElement.dir = initialLanguage === 'ar' ? 'rtl' : 'ltr';
} catch {
  document.documentElement.lang = 'ar';
  document.documentElement.dir = 'rtl';
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// the worker only exists in a built site: in dev it would cache the dev server's own files
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* no worker: the site still works */ }); });
}

fetch('/version.json')
  .then((r) => (r.ok ? r.json() : null))
  .then((j: { version?: string } | null) => { if (j?.version) document.documentElement.setAttribute('data-version', j.version); })
  .catch(() => { /* version label is optional */ });
