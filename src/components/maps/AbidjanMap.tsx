import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Navigation, Clock } from 'lucide-react';
import type { ProfessionalProfile } from '../../types/domain';
import { formatDateTimeCI, haversineKm } from '../../utils/format';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  isSponsored?: boolean;
  isDemoData?: boolean;
  onSelect?: () => void;
}

interface SearchMapProps {
  center: { lat: number; lng: number };
  professionals: ProfessionalProfile[];
  categoryNames: Record<string, string>;
  onSelectPro: (proId: string) => void;
  heightClass?: string;
}

const ProAdvancedMarker: React.FC<{
  pro: ProfessionalProfile;
  categoryName: string;
  onSelectPro: (id: string) => void;
}> = ({ pro, categoryName, onSelectPro }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: pro.lat, lng: pro.lng }}
        onClick={() => setOpen(true)}
        title={pro.businessName}
      >
        <Pin
          background={pro.isSponsored ? '#d97706' : '#0f766e'}
          borderColor={pro.isSponsored ? '#92400e' : '#115e59'}
          glyphColor="#ffffff"
        />
      </AdvancedMarker>

      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={260}>
          <div className="p-1 text-slate-900">
            <div className="text-xs font-semibold text-amber-700">
              {pro.isSponsored ? 'Sponsorisé · ' : ''}
              {pro.isDemoData ? 'Profil de démonstration' : 'Profil vérifié'}
            </div>
            <div className="mt-0.5 text-sm font-bold">{pro.businessName}</div>
            <div className="text-xs text-slate-600">
              {categoryName} · Note {pro.ratingAvg.toFixed(1)} ({pro.reviewsCount} avis)
            </div>
            <button
              type="button"
              onClick={() => onSelectPro(pro.id)}
              className="mt-2 w-full rounded bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Voir la fiche
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const SearchGoogleMap: React.FC<SearchMapProps> = ({
  center,
  professionals,
  categoryNames,
  onSelectPro,
  heightClass = 'h-[460px]',
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey) {
    return (
      <div className={`flex ${heightClass} w-full flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-6 text-center dark:border-slate-800 dark:bg-slate-900`}>
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          Carte Google Maps non initialisée
        </p>
        <p className="mt-1 max-w-md text-xs text-slate-500">
          Configurez VITE_GOOGLE_MAPS_API_KEY pour afficher la carte interactive d&apos;Abidjan.
        </p>
      </div>
    );
  }

  return (
    <div className={`${heightClass} w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800`}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={center}
        defaultZoom={12}
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <AdvancedMarker position={center} title="Position recherchée">
          <Pin background="#0284c7" borderColor="#0369a1" glyphColor="#ffffff" />
        </AdvancedMarker>
        {professionals.map((pro) => (
          <ProAdvancedMarker
            key={pro.id}
            pro={pro}
            categoryName={categoryNames[pro.primaryCategoryId] || 'Artisan'}
            onSelectPro={onSelectPro}
          />
        ))}
      </GoogleMap>
    </div>
  );
};

interface LocationPickerMapProps {
  lat: number;
  lng: number;
  onChange: (coords: { lat: number; lng: number }) => void;
  heightClass?: string;
}

export const LocationPickerMap: React.FC<LocationPickerMapProps> = ({
  lat,
  lng,
  onChange,
  heightClass = 'h-64',
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  if (!apiKey) return null;

  return (
    <div className={`${heightClass} w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800`}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        center={{ lat, lng }}
        defaultZoom={14}
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        onClick={(e) => {
          if (e.detail.latLng) {
            onChange({ lat: e.detail.latLng.lat, lng: e.detail.latLng.lng });
          }
        }}
        style={{ width: '100%', height: '100%' }}
      >
        <AdvancedMarker
          position={{ lat, lng }}
          draggable
          onDragEnd={(e) => {
            if (e.latLng) {
              onChange({ lat: e.latLng.lat(), lng: e.latLng.lng() });
            }
          }}
          title="Lieu d'intervention"
        >
          <Pin background="#0f766e" borderColor="#115e59" glyphColor="#ffffff" />
        </AdvancedMarker>
      </GoogleMap>
    </div>
  );
};

interface RouteOverlayProps {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  onRouteMetrics: (metrics: { distanceKm: number; durationMin: number; source: 'ROUTES_API' | 'ESTIMATE' }) => void;
}

const LiveRouteOverlay: React.FC<RouteOverlayProps> = ({ origin, destination, onRouteMetrics }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!map) return;

    const cleanup = () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };

    const directKm = haversineKm(origin.lat, origin.lng, destination.lat, destination.lng);

    if (!routesLib || !(routesLib as unknown as { Route?: { computeRoutes?: unknown } }).Route?.computeRoutes) {
      cleanup();
      const line = new google.maps.Polyline({
        path: [origin, destination],
        geodesic: true,
        strokeColor: '#0f766e',
        strokeOpacity: 0.85,
        strokeWeight: 4,
        map,
      });
      polylinesRef.current = [line];
      onRouteMetrics({ distanceKm: directKm, durationMin: Math.max(3, Math.round(directKm * 3)), source: 'ESTIMATE' });
      return cleanup;
    }

    let cancelled = false;
    (routesLib.Route as unknown as {
      computeRoutes: (req: Record<string, unknown>) => Promise<{ routes: Array<{
        distanceMeters?: number;
        durationMillis?: number;
        viewport?: google.maps.LatLngBounds;
        createPolylines: () => google.maps.Polyline[];
      }> }>;
    })
      .computeRoutes({
        origin,
        destination,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      })
      .then(({ routes }) => {
        if (cancelled) return;
        cleanup();
        if (routes && routes.length > 0) {
          const primary = routes[0];
          const created = primary.createPolylines();
          created.forEach((poly) => {
            poly.setOptions({ strokeColor: '#0f766e', strokeWeight: 5, strokeOpacity: 0.92 });
            poly.setMap(map);
          });
          polylinesRef.current = created;
          if (primary.viewport) {
            map.fitBounds(primary.viewport);
          }
          const km = Math.round(((primary.distanceMeters ?? directKm * 1000) / 1000) * 10) / 10;
          const mins = Math.max(1, Math.round((primary.durationMillis ?? km * 180000) / 60000));
          onRouteMetrics({ distanceKm: km, durationMin: mins, source: 'ROUTES_API' });
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        cleanup();
        const fallbackLine = new google.maps.Polyline({
          path: [origin, destination],
          geodesic: true,
          strokeColor: '#0f766e',
          strokeOpacity: 0.85,
          strokeWeight: 4,
          map,
        });
        polylinesRef.current = [fallbackLine];
        onRouteMetrics({ distanceKm: directKm, durationMin: Math.max(3, Math.round(directKm * 3)), source: 'ESTIMATE' });
      });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [map, routesLib, origin.lat, origin.lng, destination.lat, destination.lng, onRouteMetrics]);

  return null;
};

interface LiveTrackingMapProps {
  proName: string;
  proLocation: { lat: number; lng: number };
  clientLocation: { lat: number; lng: number };
  lastRecordedAt: string;
  isTrackingActive: boolean;
}

export const LiveTrackingGoogleMap: React.FC<LiveTrackingMapProps> = ({
  proName,
  proLocation,
  clientLocation,
  lastRecordedAt,
  isTrackingActive,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [metrics, setMetrics] = useState<{ distanceKm: number; durationMin: number; source: 'ROUTES_API' | 'ESTIMATE' } | null>(null);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Distance restante</div>
          <div className="mt-1 flex items-center gap-1.5 font-display text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
            <Navigation className="h-4 w-4 text-teal-600" />
            {metrics ? `${metrics.distanceKm} km` : `${haversineKm(proLocation.lat, proLocation.lng, clientLocation.lat, clientLocation.lng)} km`}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Temps estimé (ETA)</div>
          <div className="mt-1 flex items-center gap-1.5 font-display text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
            <Clock className="h-4 w-4 text-amber-600" />
            {metrics ? `${metrics.durationMin} min` : 'Calcul…'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Dernière actualisation GPS</div>
          <div className="mt-1 font-mono text-xs font-medium tabular-nums text-slate-700 dark:text-slate-300">
            {formatDateTimeCI(lastRecordedAt)}
          </div>
        </div>
      </div>

      {apiKey ? (
        <div className="h-[360px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={clientLocation}
            defaultZoom={13}
            gestureHandling="greedy"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <AdvancedMarker position={clientLocation} title="Votre lieu d'intervention">
              <Pin background="#0284c7" borderColor="#0369a1" glyphColor="#ffffff" />
            </AdvancedMarker>
            <AdvancedMarker position={proLocation} title={proName}>
              <Pin background={isTrackingActive ? '#0f766e' : '#64748b'} borderColor="#115e59" glyphColor="#ffffff" />
            </AdvancedMarker>
            <LiveRouteOverlay
              origin={proLocation}
              destination={clientLocation}
              onRouteMetrics={setMetrics}
            />
          </GoogleMap>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-100 p-6 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Position GPS enregistrée ({proLocation.lat.toFixed(4)}, {proLocation.lng.toFixed(4)}). Clé Google Maps requise pour la carte.
        </div>
      )}
    </div>
  );
};
