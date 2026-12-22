import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fortawesome/fontawesome-free/css/all.min.css';
import './index.css';
import App from './app/App';
import { installGlobalErrorHandlers } from '@/shared/logging';

installGlobalErrorHandlers();

// After a deployment the old page chunks are gone. Reload once to pick up the new build.
window.addEventListener('vite:preloadError', (event) => {
  const key = 'hopkid_crm_chunk_reload';
  const last = Number(sessionStorage.getItem(key) || 0);
  if (Date.now() - last < 30_000) return;
  sessionStorage.setItem(key, String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
