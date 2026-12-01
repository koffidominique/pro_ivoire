import { describe, expect, it, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { formatXOF, haversineKm, isValidPhoneCI, normalizePhoneCI } from '../utils/format';
import { useAppStore } from '../store/useAppStore';
import { SearchPage } from '../pages/SearchPage';
import { AppShell } from '../components/layout/AppShell';
import { AuthPage } from '../pages/AuthPage';
import { AboutPage } from '../pages/AboutPage';
import { HomePage } from '../pages/HomePage';
import { AdminSpacePage } from '../pages/AdminSpacePage';

describe('IvoirePro CI utilities & business rules', () => {
  beforeEach(() => {
    useAppStore.getState().resetDemoWorkspace();
  });

  it('formats XOF amounts and normalizes +225 Ivory Coast phone numbers', () => {
    expect(formatXOF(15000)).toContain('FCFA');
    expect(formatXOF(undefined)).toBe('Sur devis');
    expect(normalizePhoneCI('0708123456')).toBe('+2250708123456');
    expect(isValidPhoneCI('+2250708123456')).toBe(true);
    expect(isValidPhoneCI('1234')).toBe(false);
    expect(haversineKm(5.36, -4.0083, 5.3881, -3.9885)).toBeGreaterThan(2);
  });

  it('enforces CASH_ONLY workflow: quote -> cash report -> client confirm -> CLOSED -> single review', () => {
    const store = useAppStore.getState();
    store.setCurrentUser('user-client-demo');

    const created = store.createIntervention({
      categoryId: 'cat-elec',
      title: 'Panne disjoncteur principal',
      description: 'Le disjoncteur saute après 5 minutes de fonctionnement',
      isUrgent: true,
      communeId: 'com-cocody',
      addressText: 'Angré 8e Tranche, Abidjan',
      lat: 5.3881,
      lng: -3.9885,
      photoUrls: [],
      gpsConsentGranted: true,
    });
    expect(created.ok).toBe(true);
    const id = created.intervention!.id;

    // Pending pro cannot accept
    const failAccept = useAppStore.getState().acceptInterventionAtomic(id, 'pro-pending');
    expect(failAccept.ok).toBe(false);

    // Approved pro accepts atomically
    const okAccept = useAppStore.getState().acceptInterventionAtomic(id, 'pro-1');
    expect(okAccept.ok).toBe(true);

    // Second pro cannot steal already-accepted mission
    const conflictAccept = useAppStore.getState().acceptInterventionAtomic(id, 'pro-2');
    expect(conflictAccept.ok).toBe(false);

    useAppStore.getState().transitionIntervention(id, 'DIAGNOSIS', 'Yao Boli');
    useAppStore.getState().sendQuote(id, 'pro-1', {
      laborXof: 12000,
      materialsXof: 8000,
      travelXof: 2000,
      otherFeesXof: 0,
      estimatedDurationMinutes: 45,
      termsNotes: 'Garantie 30 jours',
    });

    const quoteId = useAppStore.getState().interventions.find((i) => i.id === id)!.quotes[0].id;
    useAppStore.getState().respondQuote(id, quoteId, true, 'Awa Koné');
    useAppStore.getState().transitionIntervention(id, 'IN_PROGRESS', 'Yao Boli');
    useAppStore.getState().transitionIntervention(id, 'COMPLETED_PENDING_CONFIRMATION', 'Yao Boli');

    const cashReport = useAppStore.getState().reportCashPayment(id, 22000, false, 'Espèces remises');
    expect(cashReport.ok).toBe(true);

    const cashConfirm = useAppStore.getState().confirmCashPayment(id, 'Awa Koné');
    expect(cashConfirm.ok).toBe(true);

    const closed = useAppStore.getState().interventions.find((i) => i.id === id)!;
    expect(closed.status).toBe('CLOSED');
    expect(closed.cashPayment?.paymentMethod).toBe('CASH_ONLY');

    const rev1 = useAppStore.getState().submitReview(id, 5, 'Intervention rapide et propre.');
    expect(rev1.ok).toBe(true);
    const revDuplicate = useAppStore.getState().submitReview(id, 4, 'Doublon interdit');
    expect(revDuplicate.ok).toBe(false);
  });

  it('hides suspended professionals from public search and disables their boost immediately', () => {
    useAppStore.getState().verifyProfessionalByAdmin('pro-1', 'SUSPEND', 'Contrôle dossier', 'Mariam Diabaté');
    const pro1 = useAppStore.getState().professionals.find((p) => p.id === 'pro-1')!;
    expect(pro1.verificationStatus).toBe('SUSPENDED');
    expect(pro1.isSponsored).toBe(false);

    render(
      <MemoryRouter>
        <SearchPage />
      </MemoryRouter>
    );
    expect(screen.queryByText('Boli Froid & Électricité')).not.toBeInTheDocument();
  });

  it('supports dynamic geographic expansion across Côte d’Ivoire and independent platform boost cash ledger', () => {
    useAppStore.getState().addCityWithCommune({
      cityName: 'San-Pédro',
      communeName: 'Bardot',
      neighborhoodName: 'Cité Balmer',
      lat: 4.7485,
      lng: -6.6363,
    });
    expect(useAppStore.getState().cities.some((c) => c.name === 'San-Pédro')).toBe(true);

    const orderRes = useAppStore.getState().orderBoost('pro-2', 'plan-local', ['com-cocody']);
    expect(orderRes.ok).toBe(true);
    const orderId = orderRes.order!.id;

    useAppStore.getState().recordBoostCashByAgent(orderId, 'Agent Caisse');
    const actRes = useAppStore.getState().activateBoostByAdmin(orderId, 'Mariam Diabaté');
    expect(actRes.ok).toBe(true);

    const pro2 = useAppStore.getState().professionals.find((p) => p.id === 'pro-2')!;
    expect(pro2.isSponsored).toBe(true);
    expect(
      useAppStore.getState().platformCashRecords.some((r) => r.sourceId === orderId && r.paymentMethod === 'CASH_ONLY')
    ).toBe(true);
  });

  it('keeps SuperAdmin strictly out of public navbar and public demo switcher', () => {
    const { container } = render(
      <MemoryRouter>
        <AppShell>
          <div>Contenu</div>
        </AppShell>
      </MemoryRouter>
    );
    expect(screen.queryByText('Administration')).not.toBeInTheDocument();
    expect(container.querySelector('a[href="/admin"]')).toBeNull();
    expect(container.querySelector('a[href="/console"]')).toBeNull();
    expect(screen.getAllByText('À propos').length).toBeGreaterThanOrEqual(1);

    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );
    expect(screen.queryByText(/Mariam Diabaté/i)).not.toBeInTheDocument();

    act(() => {
      useAppStore.getState().setCurrentUser('user-client-demo');
    });
    render(
      <MemoryRouter>
        <AdminSpacePage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Console Webmaster · Zone privée/i)).toBeInTheDocument();
    expect(screen.queryByText(/Basculer sur Mariam Diabaté/i)).not.toBeInTheDocument();
  });

  it('renders enriched marketplace sections (category slides, feature tabs, TestimonialsSlider, newsletter) and dynamic AboutPage FAQ', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Corps de métiers couverts/i)).toBeInTheDocument();
    expect(screen.getByText(/Fonctionnalités de la plateforme/i)).toBeInTheDocument();
    expect(screen.getByText(/Retours d'expérience en Côte d'Ivoire/i)).toBeInTheDocument();

    // Star rating display & slider navigation in TestimonialsSlider
    expect(screen.getAllByRole('img', { name: /Note : 5 sur 5 étoiles/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Nadia Kouamé')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Témoignage suivant/i }));
    expect(screen.getByText(/Koffi Désiré Yao/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Parcours Client/i }));
    expect(screen.getByText(/Demande photo en 60 secondes/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Paroles d'Artisans/i }));
    expect(screen.getByText(/Serge N’Guessan/i)).toBeInTheDocument();

    act(() => {
      const subOk = useAppStore.getState().subscribeNewsletter({
        email: 'client@abidjan.ci',
        audience: 'CLIENT',
        communeName: 'Cocody',
      });
      expect(subOk.ok).toBe(true);
      const subDup = useAppStore.getState().subscribeNewsletter({
        email: 'client@abidjan.ci',
        audience: 'CLIENT',
        communeName: 'Cocody',
      });
      expect(subDup.ok).toBe(false);
    });

    render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Nos 4 engagements opérationnels/i)).toBeInTheDocument();
    expect(screen.getByText(/Questions fréquentes/i)).toBeInTheDocument();

    // Dynamic FAQ filtering and collapsible toggle
    const gpsTab = screen.getByRole('tab', { name: /GPS & Confidentialité/i });
    fireEvent.click(gpsTab);
    const gpsQuestionBtn = screen.getByRole('button', {
      name: /Le suivi GPS fonctionne-t-il en permanence/i,
    });
    expect(gpsQuestionBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(gpsQuestionBtn);
    expect(gpsQuestionBtn).toHaveAttribute('aria-expanded', 'true');
  });
});

