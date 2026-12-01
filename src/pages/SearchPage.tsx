import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Filter, Heart, List, Map as MapIcon, Star } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { SearchGoogleMap } from '../components/maps/AbidjanMap';
import { haversineKm } from '../utils/format';
import { ResilientImage } from '../components/ui/ResilientImage';

export const SearchPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    cities,
    communes,
    categories,
    professionals,
    services,
    favoriteProIds,
    toggleFavoritePro,
  } = useAppStore();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('cat') || '');
  const [cityId, setCityId] = useState('');
  const [communeId, setCommuneId] = useState(searchParams.get('commune') || '');
  const [maxDistanceKm, setMaxDistanceKm] = useState(30);
  const [minRating, setMinRating] = useState(0);
  const [availableNowOnly, setAvailableNowOnly] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>(
    searchParams.get('vue') === 'carte' ? 'map' : 'list'
  );

  const filteredCommunes = useMemo(
    () => communes.filter((c) => c.isActive && (!cityId || c.cityId === cityId)),
    [communes, cityId]
  );

  const centerCoords = useMemo(() => {
    const paramLat = Number(searchParams.get('lat'));
    const paramLng = Number(searchParams.get('lng'));
    if (Number.isFinite(paramLat) && Number.isFinite(paramLng) && paramLat !== 0) {
      return { lat: paramLat, lng: paramLng };
    }
    const com = communes.find((c) => c.id === communeId);
    if (com) return { lat: com.lat, lng: com.lng };
    const city = cities.find((ci) => ci.id === cityId);
    if (city) return { lat: city.lat, lng: city.lng };
    return { lat: 5.36, lng: -4.0083 };
  }, [cities, communes, communeId, cityId, searchParams]);

  const categoryNames = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories]
  );
  const communeNames = useMemo(
    () => Object.fromEntries(communes.map((c) => [c.id, c.name])),
    [communes]
  );

  const results = useMemo(() => {
    const qLower = query.trim().toLowerCase();
    return professionals
      // Règle métier critique : un professionnel suspendu, rejeté ou non approuvé disparaît immédiatement de la recherche
      .filter((pro) => pro.verificationStatus === 'APPROVED')
      .map((pro) => {
        const distanceKm = haversineKm(centerCoords.lat, centerCoords.lng, pro.lat, pro.lng);
        return { pro, distanceKm };
      })
      .filter(({ pro, distanceKm }) => {
        if (categoryId && pro.primaryCategoryId !== categoryId) return false;
        if (communeId && pro.communeId !== communeId && !pro.coveredCommuneIds.includes(communeId)) {
          return false;
        }
        if (cityId) {
          const proCommune = communes.find((c) => c.id === pro.communeId);
          if (proCommune && proCommune.cityId !== cityId) return false;
        }
        if (distanceKm > maxDistanceKm) return false;
        if (pro.ratingAvg < minRating) return false;
        if (availableNowOnly && !pro.isAvailableNow) return false;
        if (favoritesOnly && !favoriteProIds.includes(pro.id)) return false;

        if (qLower) {
          const catName = (categoryNames[pro.primaryCategoryId] || '').toLowerCase();
          const proServices = services.filter((s) => s.professionalId === pro.id);
          const haystack = [
            pro.businessName,
            pro.firstName,
            pro.lastName,
            pro.bio,
            catName,
            ...pro.specialties,
            ...proServices.map((s) => `${s.title} ${s.specialty}`),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(qLower)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pro.isSponsored !== b.pro.isSponsored) return a.pro.isSponsored ? -1 : 1;
        if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
        return b.pro.ratingAvg - a.pro.ratingAvg;
      });
  }, [
    professionals,
    centerCoords.lat,
    centerCoords.lng,
    categoryId,
    communeId,
    cityId,
    communes,
    maxDistanceKm,
    minRating,
    availableNowOnly,
    favoritesOnly,
    favoriteProIds,
    query,
    categoryNames,
    services,
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Rechercher un professionnel
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            <span className="tabular-nums font-semibold text-slate-900 dark:text-white">{results.length}</span> professionnel(s) vérifié(s) correspondant à vos critères.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
              viewMode === 'list'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>Liste</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
              viewMode === 'map'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>Carte Google Maps</span>
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Filtres latéraux */}
        <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-3 lg:self-start">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Filter className="h-4 w-4 text-teal-700" />
            <span>Filtres de recherche</span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Mot-clé</label>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Plomberie, split, valise..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Corps de métier</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Tous les métiers</option>
              {categories
                .filter((c) => c.isActive)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Ville</label>
            <select
              value={cityId}
              onChange={(e) => {
                setCityId(e.target.value);
                setCommuneId('');
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Toutes les villes</option>
              {cities
                .filter((ci) => ci.isActive)
                .map((ci) => (
                  <option key={ci.id} value={ci.id}>
                    {ci.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Commune</label>
            <select
              value={communeId}
              onChange={(e) => setCommuneId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Toutes les communes</option>
              {filteredCommunes.map((com) => (
                <option key={com.id} value={com.id}>
                  {com.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
              <span>Distance maximale</span>
              <span className="tabular-nums font-semibold text-slate-900 dark:text-white">{maxDistanceKm} km</span>
            </div>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
              className="mt-1 w-full accent-teal-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Note minimale</label>
            <select
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value={0}>Toutes notes</option>
              <option value={4}>4,0 et plus</option>
              <option value={4.5}>4,5 et plus</option>
            </select>
          </div>

          <div className="space-y-2 pt-1 text-xs">
            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={availableNowOnly}
                onChange={(e) => setAvailableNowOnly(e.target.checked)}
                className="rounded border-slate-300 text-teal-700"
              />
              <span>Disponible immédiatement</span>
            </label>
            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={favoritesOnly}
                onChange={(e) => setFavoritesOnly(e.target.checked)}
                className="rounded border-slate-300 text-teal-700"
              />
              <span>Mes favoris uniquement</span>
            </label>
          </div>
        </aside>

        {/* Résultats Liste ou Carte */}
        <div className="lg:col-span-9">
          {viewMode === 'map' ? (
            <SearchGoogleMap
              center={centerCoords}
              professionals={results.map((r) => r.pro)}
              categoryNames={categoryNames}
              onSelectPro={(proId) => navigate(`/professionnel/${proId}`)}
              heightClass="h-[560px]"
            />
          ) : results.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                Aucun professionnel trouvé pour ces filtres
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Élargissez le rayon de recherche ou créez une demande ouverte pour être mis en relation.
              </p>
              <Link
                to="/demander"
                className="mt-4 inline-block rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Soumettre une demande ouverte
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {results.map(({ pro, distanceKm }) => {
                const isFav = favoriteProIds.includes(pro.id);
                return (
                  <article
                    key={pro.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start gap-4">
                      <ResilientImage
                        src={pro.avatarUrl}
                        alt={pro.businessName}
                        className="h-16 w-16 shrink-0 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                      />
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {pro.isSponsored && (
                            <span className="font-semibold text-amber-700 dark:text-amber-400">Sponsorisé · </span>
                          )}
                          <span>{pro.isDemoData ? 'Profil de démonstration' : 'Profil vérifié'}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{categoryNames[pro.primaryCategoryId]}</span>
                        </div>
                        <Link
                          to={`/professionnel/${pro.id}`}
                          className="mt-0.5 block font-display text-lg font-bold text-slate-900 hover:text-teal-700 dark:text-white dark:hover:text-teal-300"
                        >
                          {pro.businessName}
                        </Link>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                          {pro.bio}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1 font-semibold tabular-nums text-slate-900 dark:text-white">
                            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                            {pro.ratingAvg.toFixed(1)} ({pro.reviewsCount} avis)
                          </span>
                          <span className="tabular-nums">{distanceKm} km · {communeNames[pro.communeId]}</span>
                          <span>{pro.isAvailableNow ? 'Disponible maintenant' : 'Sur rendez-vous'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                      <button
                        type="button"
                        onClick={() => toggleFavoritePro(pro.id)}
                        className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-rose-600 dark:border-slate-700"
                        aria-label="Favori"
                      >
                        <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-600 text-rose-600' : ''}`} />
                      </button>
                      <Link
                        to={`/professionnel/${pro.id}`}
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        Fiche pro
                      </Link>
                      <Link
                        to={`/demander?proId=${encodeURIComponent(pro.id)}`}
                        className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        Demander
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
