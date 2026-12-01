/**
 * Pont natif de géolocalisation en arrière-plan pour l'espace Professionnel (Android & iOS via Capacitor).
 * IMPORTANT : Une simple PWA navigateur est suspendue par iOS/Android lorsque l'écran est verrouillé ;
 * ce module encapsule @capacitor-community/background-geolocation en natif, avec repli contrôlé
 * sur navigator.geolocation.watchPosition uniquement lorsque l'onglet web est au premier plan.
 */

export interface NativePositionSample {
  lat: number;
  lng: number;
  accuracyMeters: number;
  heading: number;
  speedMps: number;
  recordedAt: string;
}

export interface LocationTrackerHandle {
  stop: () => Promise<void>;
  channel: 'CAPACITOR_NATIVE' | 'WEB_FOREGROUND_ONLY';
}

export async function startMissionLocationTracking(
  onSample: (sample: NativePositionSample) => void,
  onError: (message: string) => void
): Promise<LocationTrackerHandle> {
  const isCapacitorNative =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());

  if (isCapacitorNative) {
    // Sur appareil Android/iOS compilé via Capacitor, utiliser le plugin natif BackgroundGeolocation
    const capPlugins = (window as unknown as {
      Capacitor?: {
        Plugins?: {
          BackgroundGeolocation?: {
            addWatcher: (
              opts: Record<string, unknown>,
              cb: (loc?: { latitude: number; longitude: number; accuracy?: number; bearing?: number; speed?: number }, err?: { code?: string; message?: string }) => void
            ) => Promise<string>;
            removeWatcher: (opts: { id: string }) => Promise<void>;
          };
        };
      };
    }).Capacitor?.Plugins;

    if (capPlugins?.BackgroundGeolocation) {
      const watcherId = await capPlugins.BackgroundGeolocation.addWatcher(
        {
          backgroundMessage: 'Déplacement vers le client en cours — suivi actif.',
          backgroundTitle: 'IvoirePro Artisan',
          requestPermissions: true,
          stale: false,
          distanceFilter: 15,
        },
        (location, error) => {
          if (error) {
            onError(error.message || "Permission GPS refusée sur l'appareil.");
            return;
          }
          if (location) {
            onSample({
              lat: location.latitude,
              lng: location.longitude,
              accuracyMeters: location.accuracy ?? 10,
              heading: location.bearing ?? 0,
              speedMps: location.speed ?? 0,
              recordedAt: new Date().toISOString(),
            });
          }
        }
      );

      return {
        channel: 'CAPACITOR_NATIVE',
        stop: async () => {
          await capPlugins.BackgroundGeolocation?.removeWatcher({ id: watcherId });
        },
      };
    }
  }

  // Fallback navigateur Web / PWA au premier plan uniquement
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    throw new Error("La géolocalisation GPS n'est pas disponible sur cet appareil.");
  }

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      onSample({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracyMeters: pos.coords.accuracy,
        heading: pos.coords.heading ?? 0,
        speedMps: pos.coords.speed ?? 0,
        recordedAt: new Date(pos.timestamp).toISOString(),
      });
    },
    (err) => {
      onError(err.code === 1 ? 'Permission GPS refusée.' : 'Signal GPS momentanément indisponible.');
    },
    { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
  );

  return {
    channel: 'WEB_FOREGROUND_ONLY',
    stop: async () => {
      navigator.geolocation.clearWatch(watchId);
    },
  };
}
