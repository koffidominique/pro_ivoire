import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { Heart, MapPin, ShieldCheck, Star, Briefcase, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { formatDateCI, formatXOF } from '../utils/format';
import { ResilientImage } from '../components/ui/ResilientImage';

export const ProfessionalProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const {
    professionals,
    categories,
    communes,
    services,
    posts,
    reviews,
    favoriteProIds,
    toggleFavoritePro,
  } = useAppStore();

  const pro = professionals.find((p) => p.id === id);

  if (!pro || pro.verificationStatus === 'SUSPENDED' || pro.verificationStatus === 'REJECTED') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Fiche professionnelle indisponible
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Ce profil n&apos;existe pas ou n&apos;est plus actif dans l&apos;annuaire public.
        </p>
        <Link
          to="/recherche"
          className="mt-5 inline-block rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Retour à la recherche
        </Link>
      </div>
    );
  }

  const category = categories.find((c) => c.id === pro.primaryCategoryId);
  const commune = communes.find((c) => c.id === pro.communeId);
  const proServices = services.filter((s) => s.professionalId === pro.id && s.isActive);
  const proPosts = posts.filter((p) => p.professionalId === pro.id);
  const proReviews = reviews.filter((r) => r.professionalId === pro.id && !r.isFlagged);
  const isFav = favoriteProIds.includes(pro.id);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* En-tête profil */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
          <div className="flex items-start gap-5">
            <ResilientImage
              src={pro.avatarUrl}
              alt={pro.businessName}
              className="h-20 w-20 shrink-0 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
            />
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {pro.isSponsored && (
                  <span className="font-semibold text-amber-700 dark:text-amber-400">Sponsorisé · </span>
                )}
                <span>{pro.isDemoData ? 'Profil de démonstration' : 'Professionnel vérifié'}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{category?.name}</span>
              </div>
              <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
                {pro.businessName}
              </h1>
              <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Responsable : {pro.firstName} {pro.lastName} · {pro.yearsExperience} ans d&apos;expérience
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1 font-semibold tabular-nums text-slate-900 dark:text-white">
                  <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                  {pro.ratingAvg.toFixed(1)} ({pro.reviewsCount} avis vérifiés)
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-teal-700" />
                  {pro.referenceAddress} ({commune?.name}) · Rayon {pro.serviceRadiusKm} km
                </span>
                <span className="flex items-center gap-1">
                  <Briefcase className="h-4 w-4 text-teal-700" />
                  <span className="tabular-nums">{pro.completedInterventionsCount}</span> interventions clôturées
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => toggleFavoritePro(pro.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-600 text-rose-600' : ''}`} />
              <span>{isFav ? 'En favori' : 'Ajouter aux favoris'}</span>
            </button>
            <Link
              to={`/demander?proId=${encodeURIComponent(pro.id)}`}
              className="rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Demander une intervention
            </Link>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-100 pt-6 dark:border-slate-800 md:grid-cols-3">
          <div className="md:col-span-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Présentation</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{pro.bio}</p>
            <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Spécialités : {pro.specialties.join(' · ')}
            </div>
          </div>
          <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-950">
            <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              <span>Contrôle & règlement</span>
            </div>
            <p className="text-slate-600 dark:text-slate-400">
              {pro.qualifications || 'Dossier professionnel vérifié par l’équipe IvoirePro.'}
            </p>
            <div className="flex items-center gap-1.5 text-teal-700 dark:text-teal-400 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Paiement direct en espèces après validation client</span>
            </div>
          </div>
        </div>
      </section>

      {/* Catalogue services */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Catalogue des prestations & tarifs
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {proServices.map((srv) => (
            <div
              key={srv.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  {srv.specialty} · Durée estimée {srv.estimatedDurationMinutes} min
                </div>
                <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                  {srv.title}
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{srv.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="font-display text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {srv.pricingType === 'INDICATIVE' ? 'À partir de ' : ''}
                  {formatXOF(srv.priceXof)}
                </div>
                <Link
                  to={`/demander?proId=${encodeURIComponent(pro.id)}&serviceId=${encodeURIComponent(srv.id)}`}
                  className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600"
                >
                  Choisir cette prestation
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Réalisations */}
      {proPosts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Réalisations & publications récentes
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {proPosts.map((post) => (
              <article
                key={post.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                {post.imageUrl && (
                  <ResilientImage src={post.imageUrl} alt={post.title} className="aspect-[16/9] w-full object-cover" />
                )}
                <div className="p-5">
                  <div className="text-xs text-slate-500">
                    {post.postType} · {post.communeName} · {formatDateCI(post.createdAt)}
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                    {post.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{post.content}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Avis vérifiés */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Avis clients vérifiés ({proReviews.length})
        </h2>
        <div className="space-y-3">
          {proReviews.map((rev) => (
            <div
              key={rev.id}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-white">{rev.clientName}</span>
                <span className="tabular-nums text-slate-500">{formatDateCI(rev.createdAt)}</span>
              </div>
              <div className="mt-1 flex items-center gap-1 text-xs font-bold tabular-nums text-amber-600">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                <span>{rev.rating} / 5</span>
              </div>
              <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{rev.comment}</p>
              {rev.responseText && (
                <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-white">Réponse du professionnel : </span>
                  {rev.responseText}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
