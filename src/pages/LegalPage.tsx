import React from 'react';
import { Link, useParams } from 'react-router-dom';

export const LegalPage: React.FC = () => {
  const { doc } = useParams<{ doc: string }>();

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap gap-4 border-b border-slate-200 pb-4 text-xs font-semibold dark:border-slate-800">
        <Link to="/legal/cgu" className={doc === 'cgu' ? 'text-teal-700 underline' : 'text-slate-500'}>
          Conditions générales (CGU)
        </Link>
        <Link to="/legal/confidentialite" className={doc === 'confidentialite' ? 'text-teal-700 underline' : 'text-slate-500'}>
          Politique de confidentialité (CI)
        </Link>
        <Link to="/legal/gps" className={doc === 'gps' ? 'text-teal-700 underline' : 'text-slate-500'}>
          Consentement GPS & Google Maps
        </Link>
      </div>

      {doc === 'confidentialite' ? (
        <article className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Politique de confidentialité — République de Côte d&apos;Ivoire
          </h1>
          <p>
            Conformément à la loi ivoirienne n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel, IvoirePro Services collecte uniquement les données strictement nécessaires à la mise en relation artisan-client (identité, téléphone +225, adresse d&apos;intervention, justificatifs professionnels).
          </p>
          <p>
            Vous disposez d&apos;un droit d&apos;accès, de rectification, d&apos;opposition et de suppression de vos données personnelles depuis les paramètres de votre compte ou auprès du support.
          </p>
        </article>
      ) : doc === 'gps' ? (
        <article className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Consentement de géolocalisation & Google Maps Platform
          </h1>
          <p>
            Le suivi GPS en direct n&apos;est activé qu&apos;après accord explicite du client lors de la demande d&apos;intervention et uniquement pendant la phase où le professionnel est en route (« EN_ROUTE »). Il s&apos;arrête automatiquement à l&apos;arrivée ou à la clôture du dossier.
          </p>
          <p>
            Les cartes, suggestions d&apos;adresses et calculs d&apos;itinéraire utilisent Google Maps Platform. Leur utilisation est soumise aux{' '}
            <a
              href="https://maps.google.com/help/terms_maps/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-teal-700 underline dark:text-teal-400"
            >
              Google Maps / Google Earth Additional Terms of Service
            </a>
            .
          </p>
        </article>
      ) : (
        <article className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Conditions Générales d&apos;Utilisation — IvoirePro Services
          </h1>
          <p>
            IvoirePro Services met en relation des clients particuliers ou entreprises en Côte d&apos;Ivoire avec des professionnels indépendants vérifiés. Tout professionnel affiché publiquement doit avoir fait l&apos;objet d&apos;une validation préalable par l&apos;équipe d&apos;administration.
          </p>
          <p>
            <strong>Règlement en espèces uniquement (CASH_ONLY) :</strong> La plateforme ne collecte aucun paiement électronique pour les interventions. Le client valide d&apos;abord un devis chiffré en FCFA (XOF), règle directement le professionnel en espèces à la fin des travaux, puis confirme le montant reçu dans son dossier afin de clôturer la prestation.
          </p>
        </article>
      )}
    </div>
  );
};
