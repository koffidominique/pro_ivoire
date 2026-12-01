import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { useAppStore } from './store/useAppStore';

// Synchroniser le thème sombre dès le montage initial
try {
  const saved = localStorage.getItem('ivoirepro_workspace_v1');
  if (saved) {
    const parsed = JSON.parse(saved) as { darkMode?: boolean };
    if (parsed.darkMode) {
      document.documentElement.classList.add('dark');
    }
  }
} catch {
  // ignore localStorage read error
}

// Défense quota Google Maps Platform (Case A : clé démo auto-provisionnée)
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

// Accès console Webmaster (aucun lien visible dans l'interface publique)
window.ivoireproConsole = {
  open: () => {
    window.history.pushState({}, '', '/console');
    window.dispatchEvent(new PopStateEvent('popstate'));
  },
  authorize: (email: string, secret: string) => {
    if (!email || !email.includes('@') || !secret || secret.length < 8) {
      return false;
    }
    const store = useAppStore.getState();
    if (!store.claimedAdminPasswordHash) {
      store.claimFirstRunAdmin(email.trim());
    }
    store.setCurrentUser('user-admin-demo');
    window.history.pushState({}, '', '/console');
    window.dispatchEvent(new PopStateEvent('popstate'));
    return true;
  },
  lock: () => {
    useAppStore.getState().setCurrentUser('user-client-demo');
    window.history.pushState({}, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  },
};

createRoot(document.getElementById('root')!).render(<App />);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = import.meta.env.DEV ? '/dev-sw.js?dev-sw' : '/sw.js';
    navigator.serviceWorker.register(swUrl, { scope: '/' }).catch(() => {
      // Ignorer les interruptions transitoires d'enregistrement SW lors des rechargements en aperçu
    });
  });
}
