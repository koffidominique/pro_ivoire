import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Banknote, Camera, Navigation } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { AddressAutocompleteInput } from '../components/maps/AddressAutocompleteInput';
import { LocationPickerMap } from '../components/maps/AbidjanMap';

const schema = z.object({
  categoryId: z.string().min(1, 'Choisissez un corps de métier'),
  title: z.string().min(6, 'Précisez votre besoin (min. 6 caractères)'),
  description: z.string().min(15, 'Décrivez la panne ou les travaux souhaités'),
  isUrgent: z.boolean(),
  scheduledAt: z.string().optional(),
  communeId: z.string().min(1, 'Sélectionnez une commune'),
  neighborhoodId: z.string().optional(),
  addressText: z.string().min(5, 'Indiquez votre adresse ou repère de quartier'),
  gpsConsentGranted: z.boolean().refine((v) => v === true, {
    message: 'Le consentement GPS explicite est requis pour guider le technicien.',
  }),
});

type FormValues = z.infer<typeof schema>;

export const RequestInterventionPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const proIdParam = searchParams.get('proId') || undefined;
  const serviceIdParam = searchParams.get('serviceId') || undefined;

  const {
    categories,
    communes,
    neighborhoods,
    professionals,
    services,
    createIntervention,
  } = useAppStore();

  const targetPro = professionals.find((p) => p.id === proIdParam);
  const targetService = services.find((s) => s.id === serviceIdParam);
  const defaultCommune = communes.find((c) => c.id === (targetPro?.communeId || 'com-cocody')) || communes[0];

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: defaultCommune?.lat ?? 5.36,
    lng: defaultCommune?.lng ?? -4.0083,
  });
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      categoryId: targetService?.categoryId || targetPro?.primaryCategoryId || 'cat-froid',
      title: targetService ? targetService.title : '',
      description: '',
      isUrgent: true,
      communeId: defaultCommune?.id || 'com-cocody',
      neighborhoodId: '',
      addressText: '',
      gpsConsentGranted: true,
    },
  });

  const watchedCommuneId = watch('communeId');
  const watchedAddress = watch('addressText');
  const watchedIsUrgent = watch('isUrgent');

  const availableNeighborhoods = useMemo(
    () => neighborhoods.filter((n) => n.communeId === watchedCommuneId && n.isActive),
    [neighborhoods, watchedCommuneId]
  );

  const handleUseCurrentGps = () => {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotoUrls((prev) => [...prev.slice(0, 2), reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError('');
    const res = await createIntervention({
      categoryId: values.categoryId,
      serviceId: targetService?.id,
      professionalId: targetPro?.id,
      title: values.title,
      description: values.description,
      isUrgent: values.isUrgent,
      scheduledAt: values.isUrgent ? undefined : values.scheduledAt,
      communeId: values.communeId,
      neighborhoodId: values.neighborhoodId || undefined,
      addressText: values.addressText,
      lat: coords.lat,
      lng: coords.lng,
      photoUrls,
      gpsConsentGranted: values.gpsConsentGranted,
    });
    if (!res.ok || !res.intervention) {
      setSubmitError(res.error || 'Impossible de créer la demande.');
      return;
    }
    navigate(`/interventions/${res.intervention.id}`);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Demander une intervention à domicile
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {targetPro
            ? `Demande adressée à ${targetPro.businessName}.`
            : 'Votre demande sera proposée aux professionnels validés de votre commune.'}
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900"
      >
        {submitError && (
          <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
            {submitError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Corps de métier</label>
            <select
              {...register('categoryId')}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {categories
                .filter((c) => c.isActive)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            {errors.categoryId && <p className="mt-1 text-xs text-rose-600">{errors.categoryId.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Type d&apos;intervention</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setValue('isUrgent', true)}
                className={`rounded-lg border px-3 py-2.5 text-xs font-semibold ${
                  watchedIsUrgent
                    ? 'border-teal-700 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                Dépannage urgent
              </button>
              <button
                type="button"
                onClick={() => setValue('isUrgent', false)}
                className={`rounded-lg border px-3 py-2.5 text-xs font-semibold ${
                  !watchedIsUrgent
                    ? 'border-teal-700 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                Rendez-vous planifié
              </button>
            </div>
          </div>
        </div>

        {!watchedIsUrgent && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Date et heure souhaitées</label>
            <input
              type="datetime-local"
              {...register('scheduledAt')}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Objet de la demande</label>
          <input
            type="text"
            {...register('title')}
            placeholder="Ex : Disjoncteur principal saute dès mise en marche du climatiseur"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Description détaillée</label>
          <textarea
            rows={3}
            {...register('description')}
            placeholder="Précisez la marque de l'équipement, l'accès (étage, résidence) et les symptômes observés..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {errors.description && <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Commune</label>
            <select
              {...register('communeId')}
              onChange={(e) => {
                setValue('communeId', e.target.value);
                const com = communes.find((c) => c.id === e.target.value);
                if (com) setCoords({ lat: com.lat, lng: com.lng });
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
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

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Quartier</label>
            <select
              {...register('neighborhoodId')}
              onChange={(e) => {
                setValue('neighborhoodId', e.target.value);
                const nb = neighborhoods.find((n) => n.id === e.target.value);
                if (nb) setCoords({ lat: nb.lat, lng: nb.lng });
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Sélectionner un quartier (optionnel)</option>
              {availableNeighborhoods.map((nb) => (
                <option key={nb.id} value={nb.id}>
                  {nb.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Adresse ou repère Google Places
            </label>
            <button
              type="button"
              onClick={handleUseCurrentGps}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Centrer sur mon GPS</span>
            </button>
          </div>
          <AddressAutocompleteInput
            value={watchedAddress}
            onChange={(val) => setValue('addressText', val, { shouldValidate: true })}
            onPlaceSelected={(place) => {
              setValue('addressText', place.address, { shouldValidate: true });
              setCoords({ lat: place.lat, lng: place.lng });
            }}
          />
          {errors.addressText && <p className="text-xs text-rose-600">{errors.addressText.message}</p>}

          <LocationPickerMap lat={coords.lat} lng={coords.lng} onChange={setCoords} heightClass="h-56" />
          <div className="font-mono text-[11px] tabular-nums text-slate-500">
            Coordonnées pointées : {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)} (cliquez ou déplacez le marqueur pour ajuster)
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Photos de la panne (facultatif, max 3)
          </label>
          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
              <Camera className="h-4 w-4 text-teal-700" />
              <span>Joindre des photos</span>
              <input type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="hidden" />
            </label>
            {photoUrls.map((url, idx) => (
              <img key={idx} src={url} alt={`Pièce jointe ${idx + 1}`} className="h-14 w-14 rounded-lg object-cover border border-slate-200" />
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-950">
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <Banknote className="h-4 w-4 text-teal-700" />
            <span>Mode de règlement : Espèces uniquement (FCFA)</span>
          </div>
          <p className="text-slate-600 dark:text-slate-400">
            Aucun paiement en ligne n&apos;est demandé. Vous validez d&apos;abord le devis puis réglez directement en espèces après la fin des travaux.
          </p>
          <label className="flex items-start gap-2 pt-1 text-slate-700 dark:text-slate-300">
            <input type="checkbox" {...register('gpsConsentGranted')} className="mt-0.5 rounded border-slate-300 text-teal-700" />
            <span>
              J&apos;autorise le partage de ma position d&apos;intervention avec le professionnel assigné pour son trajet et le suivi en direct (révocable à tout moment).
            </span>
          </label>
          {errors.gpsConsentGranted && <p className="text-xs text-rose-600">{errors.gpsConsentGranted.message}</p>}
        </div>

        <button
          type="submit"
          className="w-full rounded-lg bg-teal-700 px-6 py-3 text-sm font-bold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
        >
          Envoyer la demande d&apos;intervention
        </button>
      </form>
    </div>
  );
};
