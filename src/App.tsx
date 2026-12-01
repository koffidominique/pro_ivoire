import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AlertTriangle, X } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { ProfessionalProfilePage } from './pages/ProfessionalProfilePage';
import { RequestInterventionPage } from './pages/RequestInterventionPage';
import { ClientInterventionsPage } from './pages/ClientInterventionsPage';
import { InterventionDetailPage } from './pages/InterventionDetailPage';
import { AuthPage } from './pages/AuthPage';
import { ProSpacePage } from './pages/ProSpacePage';
import { AdminSpacePage } from './pages/AdminSpacePage';
import { AboutPage } from './pages/AboutPage';
import { LegalPage } from './pages/LegalPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

export default function App() {
  const googleMapsKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
  const [quotaHit, setQuotaHit] = useState(false);

  useEffect(() => {
    const onQuota = () => setQuotaHit(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const routerContent = (
    <BrowserRouter>
      {quotaHit && (
        <div
          role="alert"
          className="sticky top-0 z-50 flex items-center justify-between gap-4 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 shadow-sm md:text-sm"
        >
          <div className="flex flex-1 items-center justify-center gap-2 text-center">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-amber-950 underline hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setQuotaHit(false)}
            aria-label="Fermer l'alerte quota"
            className="rounded p-1 hover:bg-amber-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <AppShell>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/recherche" element={<SearchPage />} />
          <Route path="/professionnel/:id" element={<ProfessionalProfilePage />} />
          <Route path="/demander" element={<RequestInterventionPage />} />
          <Route path="/mes-interventions" element={<ClientInterventionsPage />} />
          <Route path="/interventions/:id" element={<InterventionDetailPage />} />
          <Route path="/connexion" element={<AuthPage />} />
          <Route path="/pro" element={<ProSpacePage />} />
          <Route path="/a-propos" element={<AboutPage />} />
          <Route path="/console" element={<AdminSpacePage />} />
          <Route path="/admin" element={<AdminSpacePage />} />
          <Route path="/legal/:doc" element={<LegalPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );

  return (
    <QueryClientProvider client={queryClient}>
      {googleMapsKey ? (
        <APIProvider
          apiKey={googleMapsKey}
          language="fr"
          region="CI"
          libraries={['places', 'marker', 'routes']}
        >
          {routerContent}
        </APIProvider>
      ) : (
        routerContent
      )}
    </QueryClientProvider>
  );
}
