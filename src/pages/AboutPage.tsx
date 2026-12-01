import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  MapPin,
  Banknote,
  Navigation,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Building2,
  PhoneCall,
  Search,
} from 'lucide-react';
import { HERO_IMAGE, IMG_ARTISAN_PORTRAIT } from '../data/seedData';
import { ResilientImage } from '../components/ui/ResilientImage';
import { useAppStore } from '../store/useAppStore';

type FaqCategory = 'TOUTES' | 'PAIEMENT' | 'ARTISANS' | 'GPS' | 'COUVERTURE';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'TOUTES'>;
  categoryLabel: string;
  q: string;
  a: string;
}

const FAQ_CATEGORIES: { id: FaqCategory; label: string }[] = [
  { id: 'TOUTES', label: 'Toutes les questions' },
  { id: 'PAIEMENT', label: 'Paiement & Devis' },
  { id: 'ARTISANS', label: 'Artisans & Vérification' },
  { id: 'GPS', label: 'GPS & Confidentialité' },
  { id: 'COUVERTURE', label: 'Couverture & Mobile' },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-cash-only',
    category: 'PAIEMENT',
    categoryLabel: 'Paiement & Devis',
    q: 'Pourquoi les interventions sont-elles réglées uniquement en espèces (FCFA) ?',
    a: 'En Côte d’Ivoire, le paiement direct en main propre après constat des travaux évite les litiges bancaires, protège le client contre les avances non justifiées et garantit que 100 % de la main-d’œuvre revient à l’artisan. La plateforme trace le montant convenu sur devis et enregistre la confirmation client.',
  },
  {
    id: 'faq-quote-dispute',
    category: 'PAIEMENT',
    categoryLabel: 'Paiement & Devis',
    q: 'Que se passe-t-il si le montant réclamé diffère du devis accepté ?',
    a: 'Tous les devis sont versionnés et horodatés dans votre dossier (main-d’œuvre, matériel, déplacement). Avant de confirmer le règlement en espèces, vous pouvez signaler un écart directement depuis la fiche d’intervention pour déclencher une médiation avec notre équipe support.',
  },
  {
    id: 'faq-zero-commission',
    category: 'PAIEMENT',
    categoryLabel: 'Paiement & Devis',
    q: 'IvoirePro prélève-t-il une commission sur les travaux réalisés ?',
    a: 'Non. 0 % de commission est prélevé sur la prestation de l’artisan. La plateforme est financée uniquement par des options de mise en avant locale (« Boosts ») réglées en espèces auprès des agents agréés.',
  },
  {
    id: 'faq-pro-verification',
    category: 'ARTISANS',
    categoryLabel: 'Artisans & Vérification',
    q: 'Comment vérifiez-vous les artisans et techniciens inscrits ?',
    a: 'Chaque dossier passe par un contrôle documentaire obligatoire avant toute apparition dans l’annuaire public : pièce d’identité nationale ou passeport, justificatifs métier (CAP/BT, RCCM le cas échéant) et commune d’implantation.',
  },
  {
    id: 'faq-verified-reviews',
    category: 'ARTISANS',
    categoryLabel: 'Artisans & Vérification',
    q: 'Qui peut laisser une note et un avis sur la plateforme ?',
    a: 'Seul le client ayant réellement clôturé une intervention et confirmé son règlement en espèces peut publier une seule évaluation chiffrée et commentée sur la fiche du professionnel.',
  },
  {
    id: 'faq-gps-privacy',
    category: 'GPS',
    categoryLabel: 'GPS & Confidentialité',
    q: 'Le suivi GPS fonctionne-t-il en permanence ?',
    a: 'Non. Conformément au consentement révocable et à la loi ivoirienne n° 2013-450 sur la protection des données personnelles, la position en direct du technicien n’est partagée que lorsqu’il active « Je suis en route » et s’arrête automatiquement à son arrivée sur site.',
  },
  {
    id: 'faq-cities-coverage',
    category: 'COUVERTURE',
    categoryLabel: 'Couverture & Mobile',
    q: 'Dans quelles villes de Côte d’Ivoire le service est-il déployé ?',
    a: 'Le service couvre les 13 communes du District Autonome d’Abidjan (Cocody, Plateau, Marcory, Yopougon, Treichville, Koumassi, Port-Bouët, Adjamé, Abobo, Attécoubé, Bingerville, Anyama, Songon) ainsi que Yamoussoukro et Bouaké, avec extension progressive vers San-Pédro, Daloa et Korhogo.',
  },
  {
    id: 'faq-offline-pwa',
    category: 'COUVERTURE',
    categoryLabel: 'Couverture & Mobile',
    q: 'Puis-je consulter mes interventions en zone de faible connexion internet ?',
    a: 'Oui. IvoirePro fonctionne comme une application web installable (PWA) avec cache hors-ligne afin de garder accessibles vos devis acceptés, adresses et références même lors d’une coupure réseau passagère.',
  },
];

export const AboutPage: React.FC = () => {
  const { cities, communes, categories } = useAppStore();
  const [faqCategory, setFaqCategory] = useState<FaqCategory>('TOUTES');
  const [faqSearch, setFaqSearch] = useState('');
  const [openFaqIds, setOpenFaqIds] = useState<string[]>(['faq-cash-only']);

  const filteredFaqs = useMemo(() => {
    const q = faqSearch.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const catMatch = faqCategory === 'TOUTES' || item.category === faqCategory;
      const textMatch =
        !q ||
        item.q.toLowerCase().includes(q) ||
        item.a.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [faqCategory, faqSearch]);

  const toggleFaqItem = (id: string) => {
    setOpenFaqIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allFilteredOpen =
    filteredFaqs.length > 0 && filteredFaqs.every((item) => openFaqIds.includes(item.id));

  const handleToggleAllFaqs = () => {
    if (allFilteredOpen) {
      const filteredSet = new Set(filteredFaqs.map((f) => f.id));
      setOpenFaqIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      setOpenFaqIds((prev) => Array.from(new Set([...prev, ...filteredFaqs.map((f) => f.id)])));
    }
  };

  return (
    <div className="space-y-16 pb-14">
      {/* En-tête éditorial À propos */}
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-5 lg:col-span-7">
            <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              À propos d&apos;IvoirePro Services
            </div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Structurer la confiance entre ménages, entreprises et artisans qualifiés en Côte d&apos;Ivoire.
            </h1>
            <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Trouver un frigoriste fiable à Cocody, un électricien certifié à Yopougon ou un mécanicien de garde à Marcory ne devrait plus reposer sur le hasard. IvoirePro réunit dans un même outil la vérification documentaire, le suivi GPS en temps réel sur Google Maps et des devis chiffrés en FCFA.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/recherche"
                className="rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Parcourir les artisans
              </Link>
              <Link
                to="/pro?tab=inscription"
                className="rounded-lg border border-slate-300 px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Rejoindre en tant que professionnel
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
              <ResilientImage
                src={HERO_IMAGE}
                alt="Intervention technique IvoirePro à Abidjan"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Chiffres clés territoriaux */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="font-display text-3xl font-extrabold tabular-nums text-teal-700 dark:text-teal-400">
              {categories.filter((c) => c.isActive).length}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">Corps de métiers</div>
            <p className="mt-1 text-xs text-slate-500">Bâtiment, froid, auto, solaire, informatique et entretien.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="font-display text-3xl font-extrabold tabular-nums text-teal-700 dark:text-teal-400">
              {communes.filter((c) => c.isActive).length}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">Communes couvertes</div>
            <p className="mt-1 text-xs text-slate-500">Maillage complet sur {cities.length} villes ivoiriennes.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="font-display text-3xl font-extrabold tabular-nums text-teal-700 dark:text-teal-400">
              0 %
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">Commission sur devis</div>
            <p className="mt-1 text-xs text-slate-500">Règlement direct client → artisan en espèces (FCFA).</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="font-display text-3xl font-extrabold tabular-nums text-teal-700 dark:text-teal-400">
              100 %
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">Profils contrôlés</div>
            <p className="mt-1 text-xs text-slate-500">Validation humaine requise avant toute mise en ligne.</p>
          </div>
        </div>
      </section>

      {/* Piliers de valeur */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Nos 4 engagements opérationnels
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Chaque règle technique de la plateforme est pensée pour les réalités du terrain à Abidjan et en région.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <ShieldCheck className="h-6 w-6 text-teal-700 dark:text-teal-400" />
            <h3 className="mt-3 font-display text-lg font-bold">Vérification d&apos;identité stricte</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Aucun artisan ne peut accepter une demande ni figurer dans la recherche sans validation préalable de sa pièce d&apos;identité et de son activité. Tout compte suspendu disparaît instantanément de l&apos;annuaire.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <Navigation className="h-6 w-6 text-teal-700 dark:text-teal-400" />
            <h3 className="mt-3 font-display text-lg font-bold">Trajet transparent & ponctualité</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Le client suit l&apos;itinéraire et le délai d&apos;arrivée estimé (ETA) sur Google Maps uniquement lorsque le technicien est en route. Plus besoin d&apos;appeler dix fois pour connaître sa position.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <Banknote className="h-6 w-6 text-teal-700 dark:text-teal-400" />
            <h3 className="mt-3 font-display text-lg font-bold">Devis chiffrés & paiement en espèces</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Main-d&apos;œuvre, matériel et déplacement sont détaillés en FCFA dans un devis immuable avant travaux. À la fin du chantier, l&apos;artisan déclare les espèces reçues et le client confirme pour clôturer.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <MapPin className="h-6 w-6 text-teal-700 dark:text-teal-400" />
            <h3 className="mt-3 font-display text-lg font-bold">Proximité par commune et quartier</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Notre moteur géographique associe votre quartier (Angré, Zone 4C, Niangon, Riviera…) aux artisans les plus proches pour réduire les frais et délais de déplacement dans le trafic abidjanais.
            </p>
          </div>
        </div>
      </section>

      {/* Gouvernance & Éthique */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-8 rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <ResilientImage
              src={IMG_ARTISAN_PORTRAIT}
              alt="Artisan partenaire IvoirePro Côte d'Ivoire"
              className="aspect-square w-full rounded-xl object-cover border border-slate-200 dark:border-slate-800"
            />
          </div>
          <div className="space-y-4 lg:col-span-8">
            <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Valoriser les métiers techniques
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Un modèle économique pensé pour le secteur informel et formel ivoirien
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              IvoirePro ne prélève pas de commission sur la main-d&apos;œuvre des artisans. Le développement de la plateforme repose exclusivement sur des options de mise en avant locale (« Boosts » clairement signalés comme *Sponsorisés*) réglées en espèces auprès des agents agréés.
            </p>
            <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-700" />
                <span>Avis clients publiés uniquement après clôture réelle et paiement confirmé.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-700" />
                <span>Protection des données conforme à la loi ivoirienne n° 2013-450.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-700" />
                <span>Application mobile dédiée pour le suivi de mission et le catalogue artisan.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ dynamique en liste repliable */}
      <section aria-labelledby="about-faq-heading" className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Centre d&apos;aide IvoirePro
            </div>
            <h2 id="about-faq-heading" className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
              Questions fréquentes
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold tabular-nums">{filteredFaqs.length}</span>{' '}
              réponse{filteredFaqs.length > 1 ? 's' : ''} affichée{filteredFaqs.length > 1 ? 's' : ''} sur{' '}
              <span className="tabular-nums">{FAQ_ITEMS.length}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleAllFaqs}
            disabled={filteredFaqs.length === 0}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {allFilteredOpen ? 'Tout replier' : 'Tout déplier'}
          </button>
        </div>

        {/* Barre de recherche et filtres par thème */}
        <div className="mt-5 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={faqSearch}
              onChange={(e) => setFaqSearch(e.target.value)}
              placeholder="Rechercher une question (espèces, devis, GPS, Abidjan...)"
              aria-label="Rechercher dans les questions fréquentes"
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Thèmes FAQ">
            {FAQ_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={faqCategory === cat.id}
                onClick={() => setFaqCategory(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  faqCategory === cat.id
                    ? 'bg-teal-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Liste repliable */}
        <div className="mt-5 space-y-3">
          {filteredFaqs.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Aucune question ne correspond à votre recherche.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFaqSearch('');
                  setFaqCategory('TOUTES');
                }}
                className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            filteredFaqs.map((item) => {
              const isOpen = openFaqIds.includes(item.id);
              const panelId = `${item.id}-panel`;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleFaqItem(item.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <div>
                      <div className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                        {item.categoryLabel}
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                        {item.q}
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
                    )}
                  </button>
                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300"
                    >
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Bloc contact Abidjan */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 rounded-2xl bg-slate-900 p-8 text-white md:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-400">
              <Building2 className="h-4 w-4" />
              <span>Siège opérationnel — Abidjan</span>
            </div>
            <h3 className="font-display text-xl font-bold">Besoin d&apos;assistance ou d&apos;un partenariat entreprise ?</h3>
            <p className="text-xs leading-relaxed text-slate-300">
              Plateau & Cocody Deux Plateaux, Abidjan, Côte d&apos;Ivoire · Du lundi au samedi de 08h00 à 19h00 (GMT / Africa/Abidjan).
            </p>
          </div>
          <div className="flex flex-col justify-center gap-3 md:items-end">
            <div className="flex items-center gap-2 text-sm font-semibold text-teal-300">
              <PhoneCall className="h-4 w-4" />
              <span>Support Côte d&apos;Ivoire : +225 27 22 00 00 00</span>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/demander" className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500">
                Demander une intervention
              </Link>
              <Link to="/legal/cgu" className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800">
                Consulter les CGU
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
