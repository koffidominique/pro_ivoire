import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Synchroniser le thème sombre dès le montage initial (préférence UI uniquement, aucune donnée métier)
try {
  const saved = localStorage.getItem('ivoirepro_ui_v1');
  if (saved) {
    const parsed = JSON.parse(saved) as { darkMode?: boolean };
    if (parsed.darkMode) {
      document.documentElement.classList.add('dark');
    }
  }
} catch {
  // ignore localStorage read error
}

// Défense quota Google Maps Platform
window.gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const originalConsoleError = console.error;
console.error = (...args: unknown[]) => {
  if (
    args.some(
      (a) =>
        typeof a === 'string' &&
        (a.includes('OverQuotaMapError') ||
          a.includes('QuotaExceededError') ||
          a.includes('RESOURCE_EXHAUSTED'))
    )
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  originalConsoleError.apply(console, args);
};

createRoot(document.getElementById('root')!).render(<App />);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = import.meta.env.DEV ? '/dev-sw.js?dev-sw' : '/sw.js';
    navigator.serviceWorker.register(swUrl, { scope: '/' }).catch((err: unknown) => {
      // Enregistrement SW non critique : journaliser sans casser l'app
      console.warn('[PWA] Échec enregistrement service worker', err);
    });
  });
}
