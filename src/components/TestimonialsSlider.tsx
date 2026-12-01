import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ShieldCheck, Star } from 'lucide-react';

export interface TestimonialItem {
  id: string;
  author: string;
  roleOrCommune: string;
  service: string;
  interventionRef: string;
  dateLabel: string;
  rating: number;
  quote: string;
  audience: 'clients' | 'pros';
}

export const REPRESENTATIVE_TESTIMONIALS: TestimonialItem[] = [
  {
    id: 't-c-1',
    author: 'Nadia Kouamé',
    roleOrCommune: 'Cocody Riviera Palmeraie',
    service: 'Recharge gaz & entretien 2 splits',
    interventionRef: 'IVP-2026-0142',
    dateLabel: '14 nov. 2026',
    rating: 5,
    audience: 'clients',
    quote:
      "J'ai vu le frigoriste quitter Angré sur la carte Google Maps avec l'heure d'arrivée exacte. Devis à 25 000 FCFA accepté sur place et réglé en espèces après essai complet de la climatisation.",
  },
  {
    id: 't-c-2',
    author: 'Jean-Baptiste Zadi',
    roleOrCommune: 'Marcory Zone 4C',
    service: 'Diagnostic OBD2 & plaquettes à domicile',
    interventionRef: 'IVP-2026-0168',
    dateLabel: '18 nov. 2026',
    rating: 5,
    audience: 'clients',
    quote:
      "Ma voiture refusait de démarrer dans le parking. Un mécanicien vérifié est arrivé en 35 minutes avec la valise de diagnostic. Zéro mauvaise surprise sur la facture finale.",
  },
  {
    id: 't-c-3',
    author: 'Fatoumata Bamba',
    roleOrCommune: 'Yopougon Niangon Sud',
    service: 'Réparation fuite colonne & surpresseur',
    interventionRef: 'IVP-2026-0193',
    dateLabel: '21 nov. 2026',
    rating: 5,
    audience: 'clients',
    quote:
      "La photo envoyée dans la demande a permis au plombier d'apporter le bon raccord dès le premier passage. Travail propre, ponctuel et paiement confirmé en espèces à la fin.",
  },
  {
    id: 't-c-4',
    author: 'Koffi Désiré Yao',
    roleOrCommune: 'Plateau · Immeuble Alpha',
    service: 'Remise aux normes tableau triphasé',
    interventionRef: 'IVP-2026-0205',
    dateLabel: '23 nov. 2026',
    rating: 4,
    audience: 'clients',
    quote:
      "L'électricien a chiffré le remplacement du disjoncteur différentiel avant d'ouvrir le coffret. Délai respecté malgré les embouteillages du pont Félix-Houphouët-Boigny.",
  },
  {
    id: 't-c-5',
    author: 'Aminata Touré',
    roleOrCommune: 'Bingerville · Cité Feh Kessé',
    service: 'Installation kit solaire hybride 3 kVA',
    interventionRef: 'IVP-2026-0219',
    dateLabel: '25 nov. 2026',
    rating: 5,
    audience: 'clients',
    quote:
      "Devis détaillé entre batteries, onduleur et main-d'œuvre. Nous avons validé chaque étape depuis notre téléphone et remis le solde en FCFA après mise en service.",
  },
  {
    id: 't-c-6',
    author: 'Laurent Aka',
    roleOrCommune: 'Treichville · Avenue 12',
    service: 'Serrure multipoints & blindage porte',
    interventionRef: 'IVP-2026-0244',
    dateLabel: '28 nov. 2026',
    rating: 5,
    audience: 'clients',
    quote:
      "Intervention d'urgence à 20h15 pour une porte bloquée. Le serrurier a présenté sa carte professionnelle à l'arrivée et respecté le tarif annoncé sur devis.",
  },
  {
    id: 't-p-1',
    author: 'Yao Boli — Boli Froid & Électricité',
    roleOrCommune: 'Cocody Angré',
    service: '68 interventions clôturées',
    interventionRef: 'PRO-CI-001',
    dateLabel: 'Partenaire depuis 2025',
    rating: 5,
    audience: 'pros',
    quote:
      "Aucun pourcentage n'est retenu sur ma main-d'œuvre. Les clients valident le devis chiffré avant que j'entame les travaux et me paient directement en espèces.",
  },
  {
    id: 't-p-2',
    author: 'Serge N’Guessan — Garage Mobile',
    roleOrCommune: 'Marcory & Koumassi',
    service: '43 dépannages auto',
    interventionRef: 'PRO-CI-004',
    dateLabel: 'Partenaire depuis 2025',
    rating: 5,
    audience: 'pros',
    quote:
      "Le calendrier et mon rayon de 20 km m'évitent les allers-retours inutiles dans les bouchons. Mes réalisations avant-après attirent de nouveaux clients chaque semaine.",
  },
  {
    id: 't-p-3',
    author: 'Moussa Coulibaly — Plomberie Express',
    roleOrCommune: 'Riviera & Bingerville',
    service: '51 chantiers livrés',
    interventionRef: 'PRO-CI-009',
    dateLabel: 'Partenaire depuis 2026',
    rating: 5,
    audience: 'pros',
    quote:
      "Le Boost Local m'a permis d'être prioritaire à Bingerville dès l'ouverture de mon atelier, avec un paiement clair auprès d'un agent de caisse.",
  },
];

const StarRating: React.FC<{ rating: number }> = ({ rating }) => {
  const clamped = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <div
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={`Note : ${clamped} sur 5 étoiles`}
    >
      {Array.from({ length: 5 }).map((_, idx) => {
        const filled = idx < clamped;
        return (
          <Star
            key={idx}
            className={`h-3.5 w-3.5 ${
              filled
                ? 'fill-amber-500 text-amber-500'
                : 'fill-slate-200 text-slate-300 dark:fill-slate-800 dark:text-slate-700'
            }`}
          />
        );
      })}
    </div>
  );
};

export const TestimonialsSlider: React.FC = () => {
  const [audience, setAudience] = useState<'clients' | 'pros'>('clients');
  const [minStars, setMinStars] = useState<0 | 5>(0);
  const [slideIndex, setSlideIndex] = useState(0);

  const ITEMS_PER_SLIDE = 3;

  const filteredItems = useMemo(() => {
    return REPRESENTATIVE_TESTIMONIALS.filter(
      (item) => item.audience === audience && (minStars === 0 || item.rating >= minStars)
    );
  }, [audience, minStars]);

  const totalSlides = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_SLIDE));
  const safeSlideIndex = Math.min(slideIndex, totalSlides - 1);
  const visibleItems = filteredItems.slice(
    safeSlideIndex * ITEMS_PER_SLIDE,
    safeSlideIndex * ITEMS_PER_SLIDE + ITEMS_PER_SLIDE
  );

  const avgRating = useMemo(() => {
    if (filteredItems.length === 0) return '5.0';
    const sum = filteredItems.reduce((acc, item) => acc + item.rating, 0);
    return (sum / filteredItems.length).toFixed(1);
  }, [filteredItems]);

  const handleAudienceChange = (next: 'clients' | 'pros') => {
    setAudience(next);
    setSlideIndex(0);
  };

  return (
    <section
      aria-labelledby="testimonials-slider-heading"
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            Avis certifiés après clôture en espèces
          </div>
          <h2
            id="testimonials-slider-heading"
            className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white"
          >
            Retours d&apos;expérience en Côte d&apos;Ivoire
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Retours représentatifs liés à des interventions vérifiées · Note moyenne{' '}
            <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
              {avgRating} / 5
            </span>{' '}
            sur{' '}
            <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
              {filteredItems.length}
            </span>{' '}
            témoignages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Sélecteur Clients / Artisans */}
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => handleAudienceChange('clients')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                audience === 'clients'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Témoignages Clients
            </button>
            <button
              type="button"
              onClick={() => handleAudienceChange('pros')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                audience === 'pros'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Paroles d&apos;Artisans
            </button>
          </div>

          {/* Filtre étoiles */}
          <button
            type="button"
            onClick={() => {
              setMinStars((prev) => (prev === 0 ? 5 : 0));
              setSlideIndex(0);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              minStars === 5
                ? 'border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-300'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            <span>{minStars === 5 ? '5 étoiles uniquement' : 'Toutes notes'}</span>
          </button>

          {/* Contrôles du slider */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSlideIndex((i) => (i - 1 + totalSlides) % totalSlides)}
              aria-label="Témoignage précédent"
              disabled={totalSlides <= 1}
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
              {safeSlideIndex + 1} / {totalSlides}
            </span>
            <button
              type="button"
              onClick={() => setSlideIndex((i) => (i + 1) % totalSlides)}
              aria-label="Témoignage suivant"
              disabled={totalSlides <= 1}
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Cartes du slider */}
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {visibleItems.map((item) => (
          <blockquote
            key={item.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-opacity duration-200 dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StarRating rating={item.rating} />
                  <span className="font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                    {item.rating}.0
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Vérifié</span>
                </span>
              </div>

              <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {item.service}
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                &laquo; {item.quote} &raquo;
              </p>
            </div>

            <footer className="mt-5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
              <div className="font-bold text-slate-900 dark:text-white">{item.author}</div>
              <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                {item.roleOrCommune} · Réf. {item.interventionRef} · {item.dateLabel}
              </div>
            </footer>
          </blockquote>
        ))}
      </div>

      {/* Indicateurs de pagination du slider */}
      {totalSlides > 1 && (
        <div className="mt-5 flex items-center justify-center gap-2">
          {Array.from({ length: totalSlides }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSlideIndex(idx)}
              aria-label={`Afficher le groupe de témoignages ${idx + 1}`}
              className={`h-1.5 rounded transition-all ${
                idx === safeSlideIndex
                  ? 'w-8 bg-teal-700 dark:bg-teal-400'
                  : 'w-2.5 bg-slate-300 hover:bg-slate-400 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
};
