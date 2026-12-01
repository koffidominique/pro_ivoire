import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, Moon, Sun, Home, Search, ClipboardList, Briefcase, Info } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { isSupabaseConfigured } from '../../lib/supabase';
import { isGoBackendConfigured } from '../../services/api';
import { PWAInstallButton } from '../PWAInstallButton';
import { OfflineIndicator } from '../OfflineIndicator';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const { users, currentUserId, notifications, darkMode, toggleDarkMode, markNotificationsRead } = useAppStore();
  const currentUser = users.find((u) => u.id === currentUserId) || null;
  const unreadCount = currentUser
    ? notifications.filter((n) => n.userId === currentUser.id && !n.isRead).length
    : 0;

  const isStaff = currentUser?.roles.some((r) => ['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'CASHIER'].includes(r));
  const isPro = currentUser?.roles.includes('PROFESSIONAL');

  // Barre de navigation publique : accès SuperAdmin strictement exclu (réservé à la console webmaster)
  const navLinks = [
    { to: '/', label: 'Accueil' },
    { to: '/recherche', label: 'Rechercher' },
    { to: '/mes-interventions', label: 'Interventions' },
    { to: '/pro', label: 'Espace Pro' },
    { to: '/a-propos', label: 'À propos' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract : 3 zones strictes (Wordmark — 5 liens — 1 action primaire) */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-teal-800 dark:text-teal-300 whitespace-nowrap shrink-0"
          >
            IvoirePro
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {navLinks.map((item) => {
              const active =
                item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-slate-900 dark:hover:text-white ${
                    active
                      ? 'border-b-2 border-teal-700 font-semibold text-teal-800 dark:border-teal-400 dark:text-teal-300'
                      : ''
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/connexion"
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0"
            >
              {currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'Connexion'}
            </Link>
          </div>
        </div>
      </header>

      {/* Barre utilitaire secondaire */}
      <div className="border-b border-slate-200/80 bg-slate-100/70 dark:border-slate-800/80 dark:bg-slate-900/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs text-slate-600 dark:text-slate-300 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <span>
              {isGoBackendConfigured
                ? 'Connecté à Supabase Cloud & API Go'
                : isSupabaseConfigured
                  ? 'Connecté à Supabase Auth (API Go en attente)'
                  : 'Mode Aperçu Local (Données de démonstration · Abidjan, CI · XOF)'}
            </span>
            {currentUser && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {isStaff ? 'Session Webmaster' : isPro ? 'Espace Professionnel' : 'Espace Client'}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            {currentUser && (
              <button
                type="button"
                onClick={() => markNotificationsRead(currentUser.id)}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                title="Marquer les notifications comme lues"
              >
                <Bell className="h-3.5 w-3.5" />
                <span className="tabular-nums">{unreadCount} notification{unreadCount > 1 ? 's' : ''}</span>
              </button>
            )}
            <PWAInstallButton />
            <button
              type="button"
              onClick={toggleDarkMode}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              aria-label={darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'}
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? 'Clair' : 'Sombre'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Contenu principal */}
      <main className="flex-1 pb-20 md:pb-8">{children}</main>

      {/* Pied de page sobre */}
      <footer className="hidden border-t border-slate-200 bg-white py-8 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 md:block">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <span className="font-display font-semibold text-slate-800 dark:text-slate-200">IvoirePro Services</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Abidjan & Côte d&apos;Ivoire (+225) · Règlement en espèces uniquement (FCFA)</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/a-propos" className="hover:text-slate-900 dark:hover:text-slate-200">À propos</Link>
            <Link to="/legal/cgu" className="hover:text-slate-900 dark:hover:text-slate-200">Conditions générales</Link>
            <Link to="/legal/confidentialite" className="hover:text-slate-900 dark:hover:text-slate-200">Confidentialité (CI)</Link>
            <Link to="/legal/gps" className="hover:text-slate-900 dark:hover:text-slate-200">Consentement GPS & Google Maps</Link>
          </div>
        </div>
      </footer>

      {/* Barre de navigation mobile (sans accès SuperAdmin) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 md:hidden">
        <Link to="/" className="flex flex-col items-center justify-center text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <Home className="h-5 w-5" />
          <span className="mt-0.5">Accueil</span>
        </Link>
        <Link to="/recherche" className="flex flex-col items-center justify-center text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <Search className="h-5 w-5" />
          <span className="mt-0.5">Chercher</span>
        </Link>
        <Link to="/mes-interventions" className="flex flex-col items-center justify-center text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <ClipboardList className="h-5 w-5" />
          <span className="mt-0.5">Missions</span>
        </Link>
        <Link to="/pro" className="flex flex-col items-center justify-center text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <Briefcase className="h-5 w-5" />
          <span className="mt-0.5">Pro</span>
        </Link>
        <Link to="/a-propos" className="flex flex-col items-center justify-center text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <Info className="h-5 w-5" />
          <span className="mt-0.5">À propos</span>
        </Link>
      </nav>

      <OfflineIndicator />
    </div>
  );
};
