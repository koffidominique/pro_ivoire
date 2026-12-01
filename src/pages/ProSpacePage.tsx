import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  MapPin,
  Navigation,
  Plus,
  Rocket,
  Trash2,
  Star,
  Clock,
  Banknote,
  FileText,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  formatDateTimeCI,
  formatXOF,
  INTERVENTION_STATUS_LABELS,
  normalizePhoneCI,
  PRO_STATUS_LABELS,
} from '../utils/format';
import { AddressAutocompleteInput } from '../components/maps/AddressAutocompleteInput';
import { LocationPickerMap } from '../components/maps/AbidjanMap';
import {
  startMissionLocationTracking,
  type LocationTrackerHandle,
} from '../../apps/professional-mobile/src/nativeLocationTracker';

type ProSection =
  | 'dashboard'
  | 'requests'
  | 'active'
  | 'calendar'
  | 'services'
  | 'posts'
  | 'availability'
  | 'revenues'
  | 'reviews'
  | 'boost'
  | 'settings';

export const ProSpacePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    users,
    currentUserId,
    setCurrentUser,
    professionals,
    categories,
    communes,
    interventions,
    services,
    posts,
    reviews,
    boostPlans,
    boostOrders,
    registerProfessional,
    acceptInterventionAtomic,
    declineIntervention,
    transitionIntervention,
    updateTrackingPosition,
    sendQuote,
    reportCashPayment,
    createService,
    toggleServiceActive,
    deleteService,
    createPost,
    updateProAvailability,
    replyToReview,
    orderBoost,
  } = useAppStore();

  const currentUser = users.find((u) => u.id === currentUserId);
  const activePro = professionals.find((p) => p.userId === currentUserId);
  const [showOnboarding, setShowOnboarding] = useState(
    searchParams.get('tab') === 'inscription' || !activePro
  );
  const [section, setSection] = useState<ProSection>('dashboard');
  const [feedback, setFeedback] = useState('');

  // Onboarding 4 étapes
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [onbFirstName, setOnbFirstName] = useState('');
  const [onbLastName, setOnbLastName] = useState('');
  const [onbBusinessName, setOnbBusinessName] = useState('');
  const [onbPhone, setOnbPhone] = useState('+22507');
  const [onbCategoryId, setOnbCategoryId] = useState('cat-elec');
  const [onbSpecialties, setOnbSpecialties] = useState('Tableau électrique, Dépannage urgent');
  const [onbYears, setOnbYears] = useState(5);
  const [onbBio, setOnbBio] = useState('');
  const [onbCommuneId, setOnbCommuneId] = useState('com-cocody');
  const [onbAddress, setOnbAddress] = useState('');
  const [onbCoords, setOnbCoords] = useState({ lat: 5.36, lng: -3.99 });
  const [onbRadius, setOnbRadius] = useState(15);
  const [onbDocRef, setOnbDocRef] = useState('CNI-CI-');

  // Tracking ref
  const trackerRef = useRef<LocationTrackerHandle | null>(null);
  const [trackingError, setTrackingError] = useState('');

  // Formulaire devis
  const [quoteTargetId, setQuoteTargetId] = useState<string | null>(null);
  const [qLabor, setQLabor] = useState(15000);
  const [qMaterials, setQMaterials] = useState(5000);
  const [qTravel, setQTravel] = useState(2000);
  const [qOther, setQOther] = useState(0);
  const [qDuration, setQDuration] = useState(60);
  const [qNotes, setQNotes] = useState('Garantie main-d’œuvre 30 jours');

  // Formulaire encaissement espèces
  const [cashAmounts, setCashAmounts] = useState<Record<string, number>>({});

  // Formulaire service
  const [srvTitle, setSrvTitle] = useState('');
  const [srvSpecialty, setSrvSpecialty] = useState('');
  const [srvDesc, setSrvDesc] = useState('');
  const [srvPrice, setSrvPrice] = useState(15000);
  const [srvPricingType, setSrvPricingType] = useState<'FIXED' | 'INDICATIVE' | 'ON_QUOTE'>('INDICATIVE');

  // Formulaire publication
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postType, setPostType] = useState<'REALISATION' | 'AVANT_APRES' | 'OFFRE_COMMERCIALE'>('REALISATION');

  // Réponse avis
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Boost cible
  const [boostPlanId, setBoostPlanId] = useState(boostPlans[0]?.id || 'plan-local');
  const [boostCommuneIds, setBoostCommuneIds] = useState<string[]>(['com-cocody']);

  useEffect(() => {
    if (searchParams.get('tab') === 'inscription') {
      setShowOnboarding(true);
    } else if (activePro) {
      setShowOnboarding(false);
    }
  }, [searchParams, activePro]);

  useEffect(() => {
    return () => {
      void trackerRef.current?.stop();
    };
  }, []);

  const proInterventions = useMemo(() => {
    if (!activePro) return [];
    return interventions.filter((i) => i.professionalId === activePro.id);
  }, [interventions, activePro]);

  const incomingRequests = useMemo(() => {
    if (!activePro) return [];
    return interventions.filter(
      (i) =>
        ['SUBMITTED', 'SEARCHING', 'OFFERED'].includes(i.status) &&
        (!i.professionalId || i.professionalId === activePro.id)
    );
  }, [interventions, activePro]);

  const activeMissions = useMemo(
    () =>
      proInterventions.filter((i) =>
        [
          'ACCEPTED',
          'EN_ROUTE',
          'ARRIVED',
          'DIAGNOSIS',
          'QUOTE_PENDING',
          'QUOTE_ACCEPTED',
          'IN_PROGRESS',
          'COMPLETED_PENDING_CONFIRMATION',
          'PAYMENT_REPORTED',
        ].includes(i.status)
      ),
    [proInterventions]
  );

  const proServices = useMemo(
    () => (activePro ? services.filter((s) => s.professionalId === activePro.id) : []),
    [services, activePro]
  );
  const proPosts = useMemo(
    () => (activePro ? posts.filter((p) => p.professionalId === activePro.id) : []),
    [posts, activePro]
  );
  const proReviews = useMemo(
    () => (activePro ? reviews.filter((r) => r.professionalId === activePro.id) : []),
    [reviews, activePro]
  );
  const proBoostOrders = useMemo(
    () => (activePro ? boostOrders.filter((b) => b.professionalId === activePro.id) : []),
    [boostOrders, activePro]
  );

  const confirmedRevenueXof = useMemo(
    () =>
      proInterventions
        .filter((i) => i.status === 'CLOSED' && i.cashPayment?.status === 'CONFIRMED_BY_CLIENT')
        .reduce((acc, i) => acc + (i.finalAmountXof || 0), 0),
    [proInterventions]
  );

  const handleCompleteOnboarding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onbBusinessName.trim() || !onbAddress.trim()) {
      setFeedback('Veuillez renseigner le nom commercial et votre adresse de référence.');
      return;
    }
    registerProfessional({
      firstName: onbFirstName.trim() || 'Artisan',
      lastName: onbLastName.trim() || 'CI',
      businessName: onbBusinessName.trim(),
      phoneE164: normalizePhoneCI(onbPhone),
      primaryCategoryId: onbCategoryId,
      specialties: onbSpecialties.split(',').map((s) => s.trim()).filter(Boolean),
      yearsExperience: onbYears,
      bio: onbBio.trim() || 'Technicien qualifié intervenant sur Abidjan.',
      documentReference: onbDocRef.trim() || 'CNI-CI-SOUMIS',
      communeId: onbCommuneId,
      referenceAddress: onbAddress.trim(),
      lat: onbCoords.lat,
      lng: onbCoords.lng,
      serviceRadiusKm: onbRadius,
      isAvailableNow: true,
      acceptsUrgent: true,
    });
    setShowOnboarding(false);
    setSearchParams({});
    setFeedback('Dossier professionnel soumis. Statut actuel : En attente de validation SuperAdmin.');
  };

  const handleStartEnRoute = async (interventionId: string) => {
    if (!activePro) return;
    const res = transitionIntervention(interventionId, 'EN_ROUTE', activePro.businessName, 'Départ vers le client');
    if (!res.ok) {
      setFeedback(res.error || '');
      return;
    }
    setTrackingError('');
    try {
      await trackerRef.current?.stop();
      trackerRef.current = await startMissionLocationTracking(
        (sample) => {
          updateTrackingPosition(interventionId, {
            lat: sample.lat,
            lng: sample.lng,
            heading: sample.heading,
            speedMps: sample.speedMps,
            accuracyMeters: sample.accuracyMeters,
            channel: trackerRef.current?.channel || 'WEB_FOREGROUND_ONLY',
          });
        },
        (errMsg) => setTrackingError(errMsg)
      );
      setFeedback('Suivi GPS activé. Le client suit votre progression en direct.');
    } catch {
      updateTrackingPosition(interventionId, {
        lat: activePro.lat,
        lng: activePro.lng,
        heading: 180,
        speedMps: 8,
        accuracyMeters: 15,
        channel: 'WEB_FOREGROUND_ONLY',
      });
      setFeedback('Statut EN_ROUTE activé (position initiale enregistrée).');
    }
  };

  const handleSimulateStep = (interventionId: string, targetLat: number, targetLng: number, curLat: number, curLng: number) => {
    updateTrackingPosition(interventionId, {
      lat: curLat + (targetLat - curLat) * 0.35,
      lng: curLng + (targetLng - curLng) * 0.35,
      heading: 190,
      speedMps: 9.5,
      accuracyMeters: 10,
      channel: 'WEB_FOREGROUND_ONLY',
    });
    setFeedback('Position GPS rapprochée du client pour test de trajet.');
  };

  if (showOnboarding || !activePro) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Inscription Professionnel — Parcours 4 étapes
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Soumettez votre profil artisan. Aucun professionnel n&apos;est visible publiquement sans validation SuperAdmin.
            </p>
          </div>
          {!activePro && (
            <button
              type="button"
              onClick={() => {
                setCurrentUser('user-pro-1');
                setShowOnboarding(false);
              }}
              className="rounded-lg border border-teal-700 px-3.5 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300"
            >
              Basculer sur Yao Boli (Pro démo)
            </button>
          )}
        </div>

        {/* Étapes */}
        <div className="grid grid-cols-4 gap-2 text-xs font-semibold">
          {['1. Identité', '2. Métier & bio', '3. Zone & GPS', '4. Justificatifs'].map((label, idx) => {
            const sNum = (idx + 1) as 1 | 2 | 3 | 4;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(sNum)}
                className={`rounded-lg border px-3 py-2 text-center ${
                  step === sNum
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={handleCompleteOnboarding}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold">Prénom</label>
                  <input value={onbFirstName} onChange={(e) => setOnbFirstName(e.target.value)} required placeholder="Jean-Marc" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Nom</label>
                  <input value={onbLastName} onChange={(e) => setOnbLastName(e.target.value)} required placeholder="Kouassi" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold">Nom commercial / Atelier</label>
                <input value={onbBusinessName} onChange={(e) => setOnbBusinessName(e.target.value)} required placeholder="Kouassi Élec & Services" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-semibold">Téléphone professionnel (+225)</label>
                <input value={onbPhone} onChange={(e) => setOnbPhone(e.target.value)} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <button type="button" onClick={() => setStep(2)} className="rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white">
                Étape suivante
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold">Catégorie principale</label>
                  <select value={onbCategoryId} onChange={(e) => setOnbCategoryId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                    {categories.filter((c) => c.isActive).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold">Années d&apos;expérience</label>
                  <input type="number" min={0} max={50} value={onbYears} onChange={(e) => setOnbYears(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold">Spécialités (séparées par des virgules)</label>
                <input value={onbSpecialties} onChange={(e) => setOnbSpecialties(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-semibold">Présentation professionnelle</label>
                <textarea rows={3} value={onbBio} onChange={(e) => setOnbBio(e.target.value)} placeholder="Décrivez votre savoir-faire, vos équipements et engagements qualité..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setStep(1)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold">Retour</button>
                <button type="button" onClick={() => setStep(3)} className="rounded-lg bg-teal-700 px-5 py-2 text-xs font-semibold text-white">Étape suivante</button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold">Commune de base</label>
                  <select value={onbCommuneId} onChange={(e) => setOnbCommuneId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                    {communes.filter((c) => c.isActive).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold">Rayon d&apos;intervention : {onbRadius} km</label>
                  <input type="range" min={3} max={50} value={onbRadius} onChange={(e) => setOnbRadius(Number(e.target.value))} className="mt-3 w-full accent-teal-700" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold">Adresse atelier / point de départ</label>
                <AddressAutocompleteInput
                  value={onbAddress}
                  onChange={setOnbAddress}
                  onPlaceSelected={(place) => {
                    setOnbAddress(place.address);
                    setOnbCoords({ lat: place.lat, lng: place.lng });
                  }}
                />
              </div>
              <LocationPickerMap lat={onbCoords.lat} lng={onbCoords.lng} onChange={setOnbCoords} heightClass="h-52" />
              <div className="flex gap-3">
                <button type="button" onClick={() => setStep(2)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold">Retour</button>
                <button type="button" onClick={() => setStep(4)} className="rounded-lg bg-teal-700 px-5 py-2 text-xs font-semibold text-white">Étape suivante</button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold">Référence CNI / Passeport / RCCM</label>
                <input value={onbDocRef} onChange={(e) => setOnbDocRef(e.target.value)} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <p className="text-xs text-slate-500">
                En soumettant votre dossier, vous acceptez le règlement en espèces uniquement entre client et professionnel ainsi que la vérification par l&apos;équipe IvoirePro avant publication.
              </p>
              <div className="flex gap-3">
                <button type="button" onClick={() => setStep(3)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold">Retour</button>
                <button type="submit" className="rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-800">
                  Soumettre mon dossier pour validation
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    );
  }

  const navItems: Array<{ id: ProSection; label: string }> = [
    { id: 'dashboard', label: 'Tableau de bord' },
    { id: 'requests', label: `Demandes (${incomingRequests.length})` },
    { id: 'active', label: `Missions actives (${activeMissions.length})` },
    { id: 'calendar', label: 'Calendrier' },
    { id: 'services', label: 'Mes services' },
    { id: 'posts', label: 'Réalisations' },
    { id: 'availability', label: 'Disponibilité & Zone' },
    { id: 'revenues', label: 'Revenus espèces' },
    { id: 'reviews', label: 'Avis clients' },
    { id: 'boost', label: 'Boost visibilité' },
    { id: 'settings', label: 'Profil & Justificatifs' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Bannière statut validation */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="text-xs text-slate-500">
            Espace Professionnel · {currentUser?.firstName} {currentUser?.lastName} · Statut :{' '}
            <strong className="text-teal-700 dark:text-teal-400">
              {PRO_STATUS_LABELS[activePro.verificationStatus]}
            </strong>
            {activePro.isSponsored && ' · Boost Sponsorisé actif'}
          </div>
          <h1 className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white">
            {activePro.businessName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => updateProAvailability(activePro.id, { isAvailableNow: !activePro.isAvailableNow })}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              activePro.isAvailableNow
                ? 'bg-teal-700 text-white'
                : 'border border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            {activePro.isAvailableNow ? 'Disponible maintenant : OUI' : 'Disponible maintenant : NON'}
          </button>
          <button
            type="button"
            onClick={() => setShowOnboarding(true)}
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            Nouveau compte Pro
          </button>
        </div>
      </div>

      {activePro.verificationStatus !== 'APPROVED' && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Votre dossier est actuellement au statut <strong>{PRO_STATUS_LABELS[activePro.verificationStatus]}</strong>. Vous pourrez recevoir et accepter des missions dès validation par un administrateur.
        </div>
      )}

      {feedback && (
        <div className="mb-6 rounded-xl border border-teal-300 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
          {feedback}
        </div>
      )}
      {trackingError && (
        <div className="mb-6 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          GPS : {trackingError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="space-y-1 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 lg:col-span-3 lg:self-start">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`block w-full rounded-lg px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                section === item.id
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </aside>

        <div className="space-y-6 lg:col-span-9">
          {section === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-xs text-slate-400">Demandes en attente</div>
                  <div className="mt-1 font-display text-2xl font-extrabold tabular-nums">{incomingRequests.length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-xs text-slate-400">Missions actives</div>
                  <div className="mt-1 font-display text-2xl font-extrabold tabular-nums">{activeMissions.length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-xs text-slate-400">Note moyenne</div>
                  <div className="mt-1 font-display text-2xl font-extrabold tabular-nums">{activePro.ratingAvg.toFixed(1)} / 5</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-xs text-slate-400">Espèces confirmées</div>
                  <div className="mt-1 font-display text-xl font-extrabold tabular-nums text-teal-700 dark:text-teal-400">
                    {formatXOF(confirmedRevenueXof)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Statistiques de visibilité</h2>
                <div className="mt-3 grid grid-cols-3 gap-4 text-xs">
                  <div><span className="text-slate-400">Vues du profil :</span> <strong className="tabular-nums">{activePro.profileViewsCount}</strong></div>
                  <div><span className="text-slate-400">Missions clôturées :</span> <strong className="tabular-nums">{activePro.completedInterventionsCount}</strong></div>
                  <div><span className="text-slate-400">Rayon actif :</span> <strong className="tabular-nums">{activePro.serviceRadiusKm} km</strong></div>
                </div>
              </div>
            </div>
          )}

          {section === 'requests' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold">Demandes clients reçues</h2>
              {incomingRequests.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                  Aucune nouvelle demande en attente.
                </div>
              ) : (
                incomingRequests.map((req) => (
                  <div key={req.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="text-xs text-slate-500">
                          {req.referenceCode} · {req.isUrgent ? 'Intervention urgente' : 'Rendez-vous'} · {req.addressText}
                        </div>
                        <h3 className="mt-1 font-display text-base font-bold">{req.title}</h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{req.description}</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const res = acceptInterventionAtomic(req.id, activePro.id);
                            setFeedback(res.ok ? `Mission ${req.referenceCode} acceptée.` : res.error || '');
                            if (res.ok) setSection('active');
                          }}
                          className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          Accepter la mission
                        </button>
                        <button
                          type="button"
                          onClick={() => declineIntervention(req.id, activePro.id)}
                          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700"
                        >
                          Décliner
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'active' && (
            <div className="space-y-5">
              <h2 className="font-display text-lg font-bold">Pilotage des interventions actives</h2>
              {activeMissions.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                  Aucune mission active pour le moment.
                </div>
              ) : (
                activeMissions.map((m) => (
                  <div key={m.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="text-xs font-mono text-slate-500">{m.referenceCode} · {m.clientName} ({m.clientPhone})</div>
                        <h3 className="mt-1 font-display text-base font-bold">{m.title}</h3>
                        <div className="text-xs text-slate-500">{m.addressText}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-bold text-teal-700 dark:text-teal-400">
                          {INTERVENTION_STATUS_LABELS[m.status] || m.status}
                        </div>
                      </div>
                    </div>

                    {/* Boutons d'étape machine à états */}
                    <div className="flex flex-wrap gap-2">
                      {m.status === 'ACCEPTED' && (
                        <button
                          type="button"
                          onClick={() => void handleStartEnRoute(m.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          <span>Je suis en route (Activer GPS)</span>
                        </button>
                      )}
                      {m.status === 'EN_ROUTE' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              void trackerRef.current?.stop();
                              transitionIntervention(m.id, 'ARRIVED', activePro.businessName, 'Arrivé chez le client');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white dark:bg-teal-600"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            <span>Je suis arrivé</span>
                          </button>
                          {m.tracking && (
                            <button
                              type="button"
                              onClick={() => handleSimulateStep(m.id, m.lat, m.lng, m.tracking!.lat, m.tracking!.lng)}
                              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                            >
                              Actualiser trajet GPS (+35%)
                            </button>
                          )}
                        </>
                      )}
                      {m.status === 'ARRIVED' && (
                        <button
                          type="button"
                          onClick={() => transitionIntervention(m.id, 'DIAGNOSIS', activePro.businessName, 'Diagnostic démarré')}
                          className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
                        >
                          Démarrer le diagnostic
                        </button>
                      )}
                      {['DIAGNOSIS', 'QUOTE_REJECTED'].includes(m.status) && (
                        <button
                          type="button"
                          onClick={() => setQuoteTargetId(quoteTargetId === m.id ? null : m.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Établir / Réviser le devis</span>
                        </button>
                      )}
                      {m.status === 'QUOTE_ACCEPTED' && (
                        <button
                          type="button"
                          onClick={() => transitionIntervention(m.id, 'IN_PROGRESS', activePro.businessName, 'Travaux démarrés')}
                          className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
                        >
                          Démarrer les travaux
                        </button>
                      )}
                      {m.status === 'IN_PROGRESS' && (
                        <button
                          type="button"
                          onClick={() => transitionIntervention(m.id, 'COMPLETED_PENDING_CONFIRMATION', activePro.businessName, 'Travaux achevés')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Travaux terminés</span>
                        </button>
                      )}
                    </div>

                    {/* Constructeur de devis */}
                    {quoteTargetId === m.id && (
                      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                        <div className="text-xs font-bold">Nouveau devis chiffré (FCFA)</div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                          <div>
                            <label className="block text-slate-500">Main-d&apos;œuvre</label>
                            <input type="number" value={qLabor} onChange={(e) => setQLabor(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
                          </div>
                          <div>
                            <label className="block text-slate-500">Matériel</label>
                            <input type="number" value={qMaterials} onChange={(e) => setQMaterials(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
                          </div>
                          <div>
                            <label className="block text-slate-500">Déplacement</label>
                            <input type="number" value={qTravel} onChange={(e) => setQTravel(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
                          </div>
                          <div>
                            <label className="block text-slate-500">Autres frais</label>
                            <input type="number" value={qOther} onChange={(e) => setQOther(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                          <input type="number" value={qDuration} onChange={(e) => setQDuration(Number(e.target.value))} placeholder="Durée (min)" className="rounded border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
                          <input type="text" value={qNotes} onChange={(e) => setQNotes(e.target.value)} placeholder="Conditions / Garantie" className="rounded border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold tabular-nums">
                            Total : {formatXOF(qLabor + qMaterials + qTravel + qOther)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              sendQuote(m.id, activePro.id, {
                                laborXof: qLabor,
                                materialsXof: qMaterials,
                                travelXof: qTravel,
                                otherFeesXof: qOther,
                                estimatedDurationMinutes: qDuration,
                                termsNotes: qNotes,
                              });
                              setQuoteTargetId(null);
                              setFeedback('Devis envoyé au client pour validation.');
                            }}
                            className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
                          >
                            Envoyer le devis au client
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Déclaration espèces après travaux */}
                    {m.status === 'COMPLETED_PENDING_CONFIRMATION' && (
                      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-950">
                        <Banknote className="h-4 w-4 text-teal-700" />
                        <span className="font-semibold">Montant reçu en espèces (FCFA) :</span>
                        <input
                          type="number"
                          value={cashAmounts[m.id] ?? m.finalAmountXof ?? 15000}
                          onChange={(e) => setCashAmounts({ ...cashAmounts, [m.id]: Number(e.target.value) })}
                          className="w-32 rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const amount = cashAmounts[m.id] ?? m.finalAmountXof ?? 15000;
                            const res = reportCashPayment(m.id, amount, false, 'Encaissement espèces remis par le client');
                            setFeedback(res.ok ? 'Encaissement espèces déclaré. En attente de confirmation client.' : res.error || '');
                          }}
                          className="rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white"
                        >
                          Déclarer encaissement espèces
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'calendar' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-lg font-bold">Calendrier & Créneaux de la semaine</h2>
              <div className="mt-4 space-y-2 text-xs">
                {activePro.availability.map((slot) => (
                  <div key={slot.dayOfWeek} className="flex items-center justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                    <span className="font-semibold">{slot.label}</span>
                    <span className="tabular-nums text-slate-600 dark:text-slate-400">
                      {slot.isActive ? `${slot.startTime} — ${slot.endTime}` : 'Repos'}
                    </span>
                  </div>
                ))}
              </div>
              <h3 className="mt-6 font-display text-sm font-bold">Rendez-vous planifiés</h3>
              <div className="mt-2 space-y-2 text-xs">
                {proInterventions.filter((i) => !i.isUrgent).map((i) => (
                  <div key={i.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                    <span>{i.title} ({i.clientName})</span>
                    <span className="font-mono">{formatDateTimeCI(i.scheduledAt || i.createdAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'services' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Ajouter une prestation au catalogue</h2>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  <input value={srvTitle} onChange={(e) => setSrvTitle(e.target.value)} placeholder="Titre (ex: Remplacement disjoncteur)" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                  <input value={srvSpecialty} onChange={(e) => setSrvSpecialty(e.target.value)} placeholder="Spécialité" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                  <select value={srvPricingType} onChange={(e) => setSrvPricingType(e.target.value as 'FIXED' | 'INDICATIVE' | 'ON_QUOTE')} className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                    <option value="FIXED">Prix fixe (FCFA)</option>
                    <option value="INDICATIVE">Prix indicatif (FCFA)</option>
                    <option value="ON_QUOTE">Sur devis uniquement</option>
                  </select>
                  <input type="number" value={srvPrice} onChange={(e) => setSrvPrice(Number(e.target.value))} placeholder="Montant FCFA" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                </div>
                <textarea rows={2} value={srvDesc} onChange={(e) => setSrvDesc(e.target.value)} placeholder="Description de ce qui est inclus..." className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
                <button
                  type="button"
                  onClick={() => {
                    if (!srvTitle.trim()) return;
                    createService({
                      professionalId: activePro.id,
                      categoryId: activePro.primaryCategoryId,
                      specialty: srvSpecialty || activePro.specialties[0] || 'Général',
                      title: srvTitle.trim(),
                      description: srvDesc.trim() || 'Prestation professionnelle à domicile.',
                      pricingType: srvPricingType,
                      priceXof: srvPricingType === 'ON_QUOTE' ? undefined : srvPrice,
                      estimatedDurationMinutes: 60,
                      coveredAreaSummary: communes.find((c) => c.id === activePro.communeId)?.name || 'Abidjan',
                      isActive: true,
                    });
                    setSrvTitle('');
                    setSrvDesc('');
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Publier le service</span>
                </button>
              </div>

              <div className="space-y-3">
                {proServices.map((srv) => (
                  <div key={srv.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div>
                      <div className="font-display text-sm font-bold">{srv.title}</div>
                      <div className="text-xs text-slate-500">{srv.specialty} · {formatXOF(srv.priceXof)} · {srv.isActive ? 'Actif' : 'Masqué'}</div>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => toggleServiceActive(srv.id)} className="rounded border border-slate-300 px-2.5 py-1 text-xs dark:border-slate-700">
                        {srv.isActive ? 'Désactiver' : 'Activer'}
                      </button>
                      <button type="button" onClick={() => deleteService(srv.id)} className="rounded border border-rose-300 p-1.5 text-rose-600" aria-label="Supprimer">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'posts' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Publier une réalisation ou offre</h2>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  <input value={postTitle} onChange={(e) => setPostTitle(e.target.value)} placeholder="Titre du chantier ou de l'offre" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                  <select value={postType} onChange={(e) => setPostType(e.target.value as 'REALISATION' | 'AVANT_APRES' | 'OFFRE_COMMERCIALE')} className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                    <option value="REALISATION">Réalisation récente</option>
                    <option value="AVANT_APRES">Chantier Avant / Après</option>
                    <option value="OFFRE_COMMERCIALE">Offre commerciale</option>
                  </select>
                </div>
                <textarea rows={2} value={postContent} onChange={(e) => setPostContent(e.target.value)} placeholder="Détails des travaux réalisés..." className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
                <button
                  type="button"
                  onClick={() => {
                    if (!postTitle.trim()) return;
                    createPost({
                      professionalId: activePro.id,
                      postType,
                      title: postTitle.trim(),
                      content: postContent.trim() || 'Travail soigné garanti.',
                      communeName: communes.find((c) => c.id === activePro.communeId)?.name || 'Abidjan',
                    });
                    setPostTitle('');
                    setPostContent('');
                  }}
                  className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  Publier sur ma fiche
                </button>
              </div>
              {proPosts.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-xs text-slate-500">{p.postType} · {p.communeName}</div>
                  <div className="font-display text-sm font-bold">{p.title}</div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{p.content}</p>
                </div>
              ))}
            </div>
          )}

          {section === 'availability' && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-lg font-bold">Zone d&apos;intervention & disponibilité</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                <div>
                  <label className="block font-semibold">Rayon d&apos;intervention : {activePro.serviceRadiusKm} km</label>
                  <input
                    type="range"
                    min={3}
                    max={50}
                    value={activePro.serviceRadiusKm}
                    onChange={(e) => updateProAvailability(activePro.id, { serviceRadiusKm: Number(e.target.value) })}
                    className="mt-2 w-full accent-teal-700"
                  />
                </div>
                <div className="space-y-2 pt-2">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={activePro.acceptsUrgent} onChange={(e) => updateProAvailability(activePro.id, { acceptsUrgent: e.target.checked })} />
                    <span>Accepter les dépannages urgents</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={activePro.acceptsAppointments} onChange={(e) => updateProAvailability(activePro.id, { acceptsAppointments: e.target.checked })} />
                    <span>Accepter les rendez-vous planifiés</span>
                  </label>
                </div>
              </div>
              <LocationPickerMap
                lat={activePro.lat}
                lng={activePro.lng}
                onChange={(coords) => updateProAvailability(activePro.id, coords)}
                heightClass="h-60"
              />
            </div>
          )}

          {section === 'revenues' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-lg font-bold">Journal des encaissements espèces (Client → Pro)</h2>
              <p className="mt-1 text-xs text-slate-500">
                Tous les montants sont réglés directement en espèces (FCFA) lors des interventions. Total confirmé : <strong className="tabular-nums text-teal-700">{formatXOF(confirmedRevenueXof)}</strong>.
              </p>
              <div className="mt-4 space-y-2 text-xs">
                {proInterventions.filter((i) => i.cashPayment).map((i) => (
                  <div key={i.id} className="flex items-center justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                    <div>
                      <div className="font-semibold">{i.referenceCode} · {i.title}</div>
                      <div className="text-slate-500">Statut : {i.cashPayment?.status}</div>
                    </div>
                    <div className="font-display text-sm font-bold tabular-nums">{formatXOF(i.cashPayment?.reportedAmountXof)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'reviews' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold">Avis clients reçus</h2>
              {proReviews.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">{r.clientName}</span>
                    <span className="flex items-center gap-1 font-bold text-amber-600"><Star className="h-3.5 w-3.5 fill-amber-500" /> {r.rating}/5</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{r.comment}</p>
                  {r.responseText ? (
                    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-950">Votre réponse : {r.responseText}</div>
                  ) : (
                    <div className="mt-3 flex gap-2">
                      <input
                        value={replyDrafts[r.id] || ''}
                        onChange={(e) => setReplyDrafts({ ...replyDrafts, [r.id]: e.target.value })}
                        placeholder="Répondre professionnellement au client..."
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (replyDrafts[r.id]?.trim()) replyToReview(r.id, replyDrafts[r.id].trim());
                        }}
                        className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Répondre
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {section === 'boost' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <Rocket className="h-5 w-5 text-amber-600" />
                  <h2 className="font-display text-lg font-bold">Booster ma visibilité locale (Espèces uniquement)</h2>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Commandez une formule ci-dessous puis réglez le montant en espèces auprès d&apos;un agent IvoirePro. Le SuperAdmin active votre mise en avant dès confirmation caisse.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                  {boostPlans.filter((p) => p.isActive).map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setBoostPlanId(plan.id)}
                      className={`rounded-xl border p-4 text-left ${
                        boostPlanId === plan.id
                          ? 'border-teal-700 bg-teal-50 dark:border-teal-500 dark:bg-teal-950/50'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="font-display text-sm font-bold">{plan.name}</div>
                      <div className="mt-1 font-display text-lg font-extrabold tabular-nums text-teal-700 dark:text-teal-400">
                        {formatXOF(plan.priceXof)}
                      </div>
                      <div className="text-xs text-slate-500">{plan.durationDays} jours · max {plan.maxZones} zone(s)</div>
                    </button>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2 text-xs">
                    {communes.slice(0, 5).map((c) => (
                      <label key={c.id} className="inline-flex items-center gap-1.5 rounded border border-slate-200 px-2.5 py-1 dark:border-slate-700">
                        <input
                          type="checkbox"
                          checked={boostCommuneIds.includes(c.id)}
                          onChange={(e) => {
                            setBoostCommuneIds((prev) =>
                              e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                            );
                          }}
                        />
                        <span>{c.name}</span>
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const res = orderBoost(activePro.id, boostPlanId, boostCommuneIds);
                      setFeedback(
                        res.ok && res.order
                          ? `Commande ${res.order.orderReference} enregistrée. Remettez ${formatXOF(res.order.priceXofSnapshot)} en espèces à un agent caisse IvoirePro pour activation.`
                          : res.error || ''
                      );
                    }}
                    className="rounded-lg bg-amber-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-amber-700"
                  >
                    Commander ce Boost (Paiement espèces)
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="font-display text-sm font-bold">Mes commandes de Boost</h3>
                <div className="mt-3 space-y-2 text-xs">
                  {proBoostOrders.map((o) => (
                    <div key={o.id} className="flex items-center justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                      <div>
                        <span className="font-mono font-semibold">{o.orderReference}</span> · {o.planName} ({formatXOF(o.priceXofSnapshot)})
                      </div>
                      <span className="font-semibold text-teal-700 dark:text-teal-400">{o.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'settings' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-3 text-xs">
              <h2 className="font-display text-lg font-bold">Informations & justificatifs</h2>
              <div><span className="text-slate-400">Référence pièce identité :</span> <strong>{activePro.documentReference || 'Non renseignée'}</strong></div>
              <div><span className="text-slate-400">Qualifications :</span> <strong>{activePro.qualifications || '—'}</strong></div>
              <div><span className="text-slate-400">Téléphone vérifié :</span> <strong>{activePro.phoneE164}</strong></div>
              <div className="flex items-center gap-2 pt-2 text-slate-500">
                <Clock className="h-4 w-4" />
                <span>Fuseau horaire : Africa/Abidjan · Monnaie : XOF (FCFA)</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
