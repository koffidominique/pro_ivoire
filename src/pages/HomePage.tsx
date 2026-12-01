import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Search,
  Star,
  Navigation,
  ShieldCheck,
  Clock,
  Banknote,
  ArrowRight,
  Heart,
  Wrench,
  Zap,
  Droplets,
  Snowflake,
  Car,
  Bike,
  Hammer,
  KeyRound,
  BrickWall,
  Paintbrush,
  Grid2x2,
  Tv,
  Laptop,
  Smartphone,
  Cctv,
  Sun,
  Sparkles,
  Trees,
  Truck,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Mail,
  FileText,
  Smartphone as MobileIcon,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { HERO_IMAGE } from '../data/seedData';
import { formatXOF, haversineKm } from '../utils/format';
import { ResilientImage } from '../components/ui/ResilientImage';
import { TestimonialsSlider } from '../components/TestimonialsSlider';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Zap,
  Droplets,
  Snowflake,
  Car,
  Bike,
  Hammer,
  KeyRound,
  BrickWall,
  Paintbrush,
  Grid2x2,
  Tv,
  Laptop,
  Smartphone,
  Cctv,
  Sun,
  Sparkles,
  Trees,
  Truck,
  Wrench,
};

type CategoryGroup = 'ALL' | 'BATIMENT' | 'AUTO' | 'TECH' | 'MAISON';

const CATEGORY_GROUPS: Record<CategoryGroup, { label: string; slugs: string[] }> = {
  ALL: { label: 'Tous les métiers (18)', slugs: [] },
  BATIMENT: {
    label: 'Bâtiment & Énergie',
    slugs: ['electricite', 'plomberie', 'froid-climatisation', 'menuiserie', 'serrurerie', 'maconnerie', 'peinture', 'carrelage', 'installation-solaire'],
  },
  AUTO: {
    label: 'Auto & Mobilité',
    slugs: ['mecanique-auto', 'mecanique-moto', 'demenagement'],
  },
  TECH: {
    label: 'Numérique & Sécurité',
    slugs: ['informatique', 'telephonie', 'installation-cameras', 'reparation-electromenager'],
  },
  MAISON: {
    label: 'Entretien & Extérieur',
    slugs: ['nettoyage', 'jardinage'],
  },
};

type FeatureTab = 'features' | 'client' | 'pro' | 'security';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    categories,
    communes,
    professionals,
    services,
    favoriteProIds,
    toggleFavoritePro,
    subscribeNewsletter,
  } = useAppStore();

  const [query, setQuery] = useState('');
  const [selectedCommuneId, setSelectedCommuneId] = useState('com-cocody');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>('');

  // Catégories en slides
  const [catGroup, setCatGroup] = useState<CategoryGroup>('ALL');
  const [slideIndex, setSlideIndex] = useState(0);

  // Onglets Features
  const [featureTab, setFeatureTab] = useState<FeatureTab>('features');

  // Newsletter
  const [nlEmail, setNlEmail] = useState('');
  const [nlAudience, setNlAudience] = useState<'CLIENT' | 'PROFESSIONAL'>('CLIENT');
  const [nlCommune, setNlCommune] = useState('Cocody');
  const [nlStatus, setNlStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const activeCategories = useMemo(() => {
    const base = categories.filter((c) => c.isActive).sort((a, b) => a.displayOrder - b.displayOrder);
    if (catGroup === 'ALL') return base;
    const allowed = CATEGORY_GROUPS[catGroup].slugs;
    return base.filter((c) => allowed.includes(c.slug));
  }, [categories, catGroup]);

  const SLIDE_SIZE = 6;
  const totalSlides = Math.max(1, Math.ceil(activeCategories.length / SLIDE_SIZE));
  const safeSlideIndex = Math.min(slideIndex, totalSlides - 1);
  const visibleSlideCategories = activeCategories.slice(
    safeSlideIndex * SLIDE_SIZE,
    safeSlideIndex * SLIDE_SIZE + SLIDE_SIZE
  );

  const selectedCommune = useMemo(
    () => communes.find((c) => c.id === selectedCommuneId) || communes[0],
    [communes, selectedCommuneId]
  );

  const referencePoint = userCoords || (selectedCommune ? { lat: selectedCommune.lat, lng: selectedCommune.lng } : { lat: 5.36, lng: -4.0083 });

  const approvedPros = useMemo(() => {
    return professionals
      .filter((p) => p.verificationStatus === 'APPROVED')
      .map((p) => ({
        pro: p,
        distanceKm: haversineKm(referencePoint.lat, referencePoint.lng, p.lat, p.lng),
      }))
      .sort((a, b) => {
        if (a.pro.isSponsored !== b.pro.isSponsored) return a.pro.isSponsored ? -1 : 1;
        return a.distanceKm - b.distanceKm;
      });
  }, [professionals, referencePoint.lat, referencePoint.lng]);

  const categoryById = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );
  const communeById = useMemo(
    () => Object.fromEntries(communes.map((c) => [c.id, c])),
    [communes]
  );

  const handleUseGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('Géolocalisation non prise en charge sur ce navigateur.');
      return;
    }
    setGpsStatus('Localisation en cours…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGpsStatus('Position détectée');
      },
      () => {
        setGpsStatus('Autorisation GPS refusée. Sélectionnez votre commune.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (selectedCommuneId) params.set('commune', selectedCommuneId);
    if (userCoords) {
      params.set('lat', String(userCoords.lat));
      params.set('lng', String(userCoords.lng));
    }
    navigate(`/recherche?${params.toString()}`);
  };

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = subscribeNewsletter({
      email: nlEmail,
      audience: nlAudience,
      communeName: nlCommune,
    });
    if (res.ok) {
      setNlStatus({
        ok: true,
        msg: 'Inscription enregistrée dans cet espace. Vous recevrez nos alertes ouverture zones et guides d’entretien.',
      });
      setNlEmail('');
    } else {
      setNlStatus({ ok: false, msg: res.error || 'Inscription impossible.' });
    }
  };

  return (
    <div className="space-y-16 pb-12">
      {/* Hero éditorial asymétrique */}
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:py-14 lg:px-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Abidjan & Côte d&apos;Ivoire · Artisans vérifiés
            </div>

            <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl lg:leading-[1.12]">
              Trouvez un technicien fiable près de chez vous, suivez son arrivée en direct.
            </h1>

            <p className="max-w-2xl text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Électriciens, plombiers, frigoristes, mécaniciens et dépanneurs qualifiés à Cocody, Marcory, Yopougon, Plateau et dans toute la Côte d&apos;Ivoire. Devis clair avant intervention, règlement direct en espèces (FCFA).
            </p>

            {/* Formulaire de recherche rapide */}
            <form
              onSubmit={handleSearchSubmit}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 shadow-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="relative sm:col-span-5">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ex : Clim, fuite eau, disjoncteur..."
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="relative sm:col-span-4">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    value={selectedCommuneId}
                    onChange={(e) => setSelectedCommuneId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    aria-label="Commune à Abidjan"
                  >
                    {communes
                      .filter((c) => c.isActive)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors"
                  >
                    <span>Rechercher</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={handleUseGps}
                  className="inline-flex items-center gap-1.5 font-medium text-teal-700 hover:underline dark:text-teal-400"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>Utiliser ma position GPS</span>
                </button>
                {gpsStatus && <span>{gpsStatus}</span>}
                <span>Devis détaillé · Espèces uniquement (FCFA)</span>
              </div>
            </form>

            {/* Points de confiance */}
            <div className="grid grid-cols-1 gap-4 pt-2 text-xs text-slate-600 dark:text-slate-300 sm:grid-cols-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">Dossiers vérifiés</div>
                  <div>Identité et justificatifs contrôlés avant mise en ligne.</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Navigation className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">Suivi GPS en direct</div>
                  <div>Itinéraire et délai d&apos;arrivée visibles sur Google Maps.</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">Espèces à la fin</div>
                  <div>Aucun paiement en ligne ; vous confirmez le reçu après travaux.</div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-md dark:border-slate-800 dark:bg-slate-800">
              <ResilientImage
                src={HERO_IMAGE}
                alt="Technicien professionnel en intervention à Abidjan"
                className="aspect-[16/10] w-full object-cover"
              />
              <div className="border-t border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Intervention directe à domicile ou en entreprise</span>
                  <span className="font-semibold text-teal-700 dark:text-teal-400">Abidjan 7j/7</span>
                </div>
                <div className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                  Besoin d&apos;un dépannage rapide maintenant ?
                </div>
                <div className="mt-3 flex flex-wrap gap-3">
                  <Link
                    to="/demander"
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                  >
                    Créer une demande
                  </Link>
                  <Link
                    to="/pro?tab=inscription"
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Devenir professionnel
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Catégories en slides (carrousel interactif par pôles métiers) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Corps de métiers couverts
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Parcourez nos spécialités par pôle ou faites défiler les slides métiers.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSlideIndex((i) => (i - 1 + totalSlides) % totalSlides)}
              aria-label="Slide précédent"
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
              {safeSlideIndex + 1} / {totalSlides}
            </span>
            <button
              type="button"
              onClick={() => setSlideIndex((i) => (i + 1) % totalSlides)}
              aria-label="Slide suivant"
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Onglets de filtre pôle métier */}
        <div className="mt-4 flex flex-wrap gap-2">
          {(Object.keys(CATEGORY_GROUPS) as CategoryGroup[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setCatGroup(key);
                setSlideIndex(0);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                catGroup === key
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {CATEGORY_GROUPS[key].label}
            </button>
          ))}
        </div>

        {/* Track du carrousel */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
          {visibleSlideCategories.map((cat) => {
            const Icon = ICON_MAP[cat.iconName] || Wrench;
            return (
              <Link
                key={cat.id}
                to={`/recherche?cat=${encodeURIComponent(cat.id)}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-teal-600 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-600" />
                </div>
                <div className="mt-3">
                  <div className="text-sm font-semibold text-slate-900 group-hover:text-teal-800 dark:text-slate-100 dark:group-hover:text-teal-300">
                    {cat.name}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {cat.subcategories.slice(0, 2).join(' · ')}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Indicateurs de slides */}
        <div className="mt-4 flex items-center justify-between">
          <div className="flex gap-1.5">
            {Array.from({ length: totalSlides }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSlideIndex(idx)}
                aria-label={`Aller au slide ${idx + 1}`}
                className={`h-1.5 rounded transition-all ${
                  idx === safeSlideIndex
                    ? 'w-7 bg-teal-700 dark:bg-teal-400'
                    : 'w-2.5 bg-slate-300 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
          <Link
            to="/recherche"
            className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            Explorer tout l&apos;annuaire
          </Link>
        </div>
      </section>

      {/* Onglets Fonctionnalités & Garanties (Features) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Fonctionnalités de la plateforme
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                Tout ce qu&apos;il faut pour intervenir sereinement à Abidjan
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: 'features', label: 'Features & Technologie' },
                { id: 'client', label: 'Parcours Client' },
                { id: 'pro', label: 'Avantages Artisans' },
                { id: 'security', label: 'Sécurité & Espèces' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFeatureTab(t.id as FeatureTab)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    featureTab === t.id
                      ? 'bg-slate-900 text-white dark:bg-teal-600'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {featureTab === 'features' && (
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="space-y-2">
                <Navigation className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-bold">Suivi Google Maps & ETA</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Visualisez le trajet réel du technicien en route et le temps estimé d&apos;arrivée dans votre commune grâce au calcul d&apos;itinéraire Google Maps.
                </p>
              </div>
              <div className="space-y-2">
                <FileText className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-bold">Devis versionnés en FCFA</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Main-d&apos;œuvre, pièces et déplacement détaillés ligne par ligne. Vous acceptez ou refusez le devis avant tout démarrage des travaux.
                </p>
              </div>
              <div className="space-y-2">
                <MobileIcon className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-bold">Application Web & Mobile installable</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Installable sur Android et iPhone comme PWA et dotée d&apos;un mode hors-ligne pour consulter vos dossiers même en zone de faible couverture.
                </p>
              </div>
            </div>
          )}

          {featureTab === 'client' && (
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="space-y-2">
                <div className="font-mono text-xs font-bold text-teal-700">ÉTAPE 01</div>
                <h3 className="font-display text-base font-bold">Demande photo en 60 secondes</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Choisissez un artisan ou publiez une demande ouverte avec repère Google Places, photos de la panne et urgence immédiate ou rendez-vous.
                </p>
              </div>
              <div className="space-y-2">
                <div className="font-mono text-xs font-bold text-teal-700">ÉTAPE 02</div>
                <h3 className="font-display text-base font-bold">Arrivée suivie & diagnostic</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Recevez une alerte au départ du technicien, suivez son approche puis examinez le devis chiffré après diagnostic sur place.
                </p>
              </div>
              <div className="space-y-2">
                <div className="font-mono text-xs font-bold text-teal-700">ÉTAPE 03</div>
                <h3 className="font-display text-base font-bold">Paiement espèces & avis vérifié</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Réglez en espèces une fois les travaux vérifiés, confirmez le montant reçu et publiez votre évaluation certifiée.
                </p>
              </div>
            </div>
          )}

          {featureTab === 'pro' && (
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="space-y-2">
                <CheckCircle2 className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-bold">0 % de commission sur vos chantiers</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Vous encaissez directement votre prestation en espèces auprès du client. Aucun prélèvement sur votre main-d&apos;œuvre.
                </p>
              </div>
              <div className="space-y-2">
                <CheckCircle2 className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-bold">Catalogue & chantiers avant-après</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Affichez vos tarifs indicatifs en FCFA, vos photos de réalisations et votre disponibilité immédiate dans votre rayon d&apos;action.
                </p>
              </div>
              <div className="space-y-2">
                <CheckCircle2 className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-bold">Boosts locaux transparents</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Développez votre visibilité dans 1 à 10 communes grâce à des formules Boost optionnelles réglables en espèces auprès d&apos;un agent agréé.
                </p>
              </div>
            </div>
          )}

          {featureTab === 'security' && (
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="space-y-2">
                <ShieldCheck className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-bold">Validation humaine obligatoire</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Chaque profil professionnel est vérifié (CNI/RCCM) avant publication. Tout compte signalé ou suspendu est retiré instantanément de la recherche.
                </p>
              </div>
              <div className="space-y-2">
                <Banknote className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-bold">Double confirmation espèces</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Le professionnel déclare la somme perçue et le client la valide pour clôturer le dossier. Un écart ouvre immédiatement un dossier de médiation.
                </p>
              </div>
              <div className="space-y-2">
                <MapPin className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-bold">Confidentialité & GPS révocable</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Conforme à la loi ivoirienne n° 2013-450 : la géolocalisation est soumise à votre consentement explicite et cesse dès l&apos;arrivée sur site.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Professionnels disponibles et proches */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Professionnels actifs autour de {selectedCommune?.name || 'Abidjan'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Profils validés, classés par priorité sponsorisée puis proximité géographique.
            </p>
          </div>
          <Link
            to="/recherche?vue=carte"
            className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            Ouvrir la carte Google Maps
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {approvedPros.map(({ pro, distanceKm }) => {
            const cat = categoryById[pro.primaryCategoryId];
            const commune = communeById[pro.communeId];
            const isFav = favoriteProIds.includes(pro.id);

            return (
              <article
                key={pro.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <ResilientImage
                        src={pro.avatarUrl}
                        alt={pro.businessName}
                        className="h-12 w-12 shrink-0 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                      />
                      <div>
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {pro.isSponsored && (
                            <span className="font-semibold text-amber-700 dark:text-amber-400">Sponsorisé · </span>
                          )}
                          <span>{pro.isDemoData ? 'Profil de démonstration' : 'Profil vérifié'}</span>
                        </div>
                        <Link
                          to={`/professionnel/${pro.id}`}
                          className="font-display text-base font-bold text-slate-900 hover:text-teal-700 dark:text-white dark:hover:text-teal-300"
                        >
                          {pro.businessName}
                        </Link>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {cat?.name} · {commune?.name}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFavoritePro(pro.id)}
                      aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                    >
                      <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-600 text-rose-600' : ''}`} />
                    </button>
                  </div>

                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                    {pro.bio}
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <div>
                      <div className="text-slate-400">Note</div>
                      <div className="mt-0.5 flex items-center gap-1 font-semibold tabular-nums text-slate-900 dark:text-white">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        {pro.ratingAvg.toFixed(1)} ({pro.reviewsCount})
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Distance</div>
                      <div className="mt-0.5 font-semibold tabular-nums text-slate-900 dark:text-white">
                        {distanceKm} km
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Disponibilité</div>
                      <div className="mt-0.5 font-semibold text-teal-700 dark:text-teal-400">
                        {pro.isAvailableNow ? 'Immédiate' : 'Sur RDV'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 pt-2">
                  <Link
                    to={`/professionnel/${pro.id}`}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Voir la fiche
                  </Link>
                  <Link
                    to={`/demander?proId=${encodeURIComponent(pro.id)}`}
                    className="flex-1 rounded-lg bg-teal-700 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                  >
                    Demander
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Prestations populaires */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Prestations demandées à Abidjan
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          {services.slice(0, 3).map((srv) => {
            const pro = professionals.find((p) => p.id === srv.professionalId);
            return (
              <div
                key={srv.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <ResilientImage
                  src={srv.coverImageUrl}
                  alt={srv.title}
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-5">
                  <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                    {srv.specialty} · {srv.coveredAreaSummary}
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                    {srv.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {srv.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div>
                      <div className="text-[11px] text-slate-400">
                        {srv.pricingType === 'FIXED' ? 'Tarif fixe' : srv.pricingType === 'INDICATIVE' ? 'À partir de' : 'Sur devis'}
                      </div>
                      <div className="font-display text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatXOF(srv.priceXof)}
                      </div>
                    </div>
                    <Link
                      to={`/demander?proId=${encodeURIComponent(srv.professionalId)}&serviceId=${encodeURIComponent(srv.id)}`}
                      className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                    >
                      Réserver
                    </Link>
                  </div>
                  {pro && (
                    <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                      Proposé par {pro.businessName}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Slider Témoignages Clients & Artisans */}
      <TestimonialsSlider />

      {/* Newsletter + CTA Pro & À propos */}
      <section className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                <Mail className="h-4 w-4" />
                <span>Newsletter IvoirePro</span>
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                Recevez l&apos;ouverture des nouvelles communes et nos guides entretien
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Tarifs indicatifs saisonniers, conseils sécurité électrique/froid et déploiement vers San-Pédro, Korhogo et Daloa.
              </p>
            </div>

            <form onSubmit={handleNewsletterSubmit} className="space-y-3 lg:col-span-7">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <input
                  type="email"
                  required
                  value={nlEmail}
                  onChange={(e) => setNlEmail(e.target.value)}
                  placeholder="votre.email@exemple.ci"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 sm:col-span-5"
                />
                <select
                  value={nlAudience}
                  onChange={(e) => setNlAudience(e.target.value as 'CLIENT' | 'PROFESSIONAL')}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950 sm:col-span-3"
                  aria-label="Profil newsletter"
                >
                  <option value="CLIENT">Client / Entreprise</option>
                  <option value="PROFESSIONAL">Artisan / Technicien</option>
                </select>
                <select
                  value={nlCommune}
                  onChange={(e) => setNlCommune(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950 sm:col-span-2"
                  aria-label="Commune newsletter"
                >
                  {communes.filter((c) => c.isActive).map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800 sm:col-span-2"
                >
                  S&apos;inscrire
                </button>
              </div>
              {nlStatus && (
                <div className={`text-xs font-medium ${nlStatus.ok ? 'text-teal-700 dark:text-teal-400' : 'text-rose-600'}`}>
                  {nlStatus.msg}
                </div>
              )}
            </form>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Une plateforme pensée pour la transparence locale
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Découvrez notre mission, le contrôle des dossiers artisans et le fonctionnement du paiement en espèces sur notre page dédiée.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/a-propos"
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                Lire À propos d&apos;IvoirePro
              </Link>
              <Link
                to="/demander"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600"
              >
                Soumettre une demande
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl bg-teal-900 p-6 text-white lg:col-span-5">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                Artisans & entreprises techniques
              </div>
              <h3 className="mt-2 font-display text-xl font-bold">
                Recevez des chantiers qualifiés dans votre commune
              </h3>
              <p className="mt-2 text-xs text-teal-100 leading-relaxed">
                Déposez votre dossier de validation, publiez vos tarifs indicatifs et gérez vos interventions depuis la Web App ou l&apos;application mobile.
              </p>
            </div>
            <div className="mt-5 flex items-center gap-3">
              <Link
                to="/pro?tab=inscription"
                className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-bold text-teal-900 hover:bg-teal-50"
              >
                <Clock className="h-4 w-4" />
                <span>Inscrire mon activité</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
