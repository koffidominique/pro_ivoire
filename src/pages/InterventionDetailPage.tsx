import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Banknote, CheckCircle2, FileText, Star } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { LiveTrackingGoogleMap } from '../components/maps/AbidjanMap';
import { formatDateTimeCI, formatXOF, INTERVENTION_STATUS_LABELS } from '../utils/format';
import { openTrackingWebSocket } from '../services/api';

export const InterventionDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const {
    interventions,
    professionals,
    categories,
    communes,
    reviews,
    users,
    currentUserId,
    respondQuote,
    confirmCashPayment,
    disputeCashPayment,
    submitReview,
    createComplaint,
    updateTrackingPosition,
  } = useAppStore();

  const item = interventions.find((i) => i.id === id);
  const currentUser = users.find((u) => u.id === currentUserId);
  const [wsConnected, setWsConnected] = useState(false);

  const [disputeReason, setDisputeReason] = useState('');
  const [showDispute, setShowDispute] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!item || item.status !== 'EN_ROUTE') return;
    let activeWs: WebSocket | null = null;
    void openTrackingWebSocket(
      item.id,
      (loc) => {
        updateTrackingPosition(item.id, {
          lat: loc.lat,
          lng: loc.lng,
          heading: loc.heading,
          speedMps: loc.speed_mps,
          accuracyMeters: loc.accuracy_meters,
          channel: 'WEB_FOREGROUND_ONLY',
        });
      },
      setWsConnected
    ).then((ws) => {
      activeWs = ws;
    });

    return () => {
      activeWs?.close();
    };
  }, [item?.id, item?.status, updateTrackingPosition]);

  if (!item) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Intervention introuvable</h1>
        <Link to="/mes-interventions" className="mt-4 inline-block text-sm font-semibold text-teal-700">
          Retour à mes interventions
        </Link>
      </div>
    );
  }

  const pro = professionals.find((p) => p.id === item.professionalId);
  const category = categories.find((c) => c.id === item.categoryId);
  const commune = communes.find((c) => c.id === item.communeId);
  const existingReview = reviews.find((r) => r.interventionId === item.id);

  const handleConfirmCash = () => {
    const res = confirmCashPayment(item.id, currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : item.clientName);
    setFeedback(res.ok ? 'Paiement en espèces confirmé. Le dossier est maintenant clôturé.' : res.error || '');
  };

  const handleDisputeCash = (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeReason.trim()) return;
    disputeCashPayment(item.id, disputeReason.trim());
    setShowDispute(false);
    setFeedback('Litige enregistré. L’équipe support IvoirePro va examiner le dossier.');
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 8) {
      setFeedback('Veuillez rédiger un commentaire d’au moins 8 caractères.');
      return;
    }
    const res = submitReview(item.id, rating, comment.trim());
    setFeedback(res.ok ? 'Votre avis vérifié a été publié.' : res.error || '');
  };

  const handleComplaintSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintSubject.trim() || !complaintDesc.trim()) return;
    createComplaint({
      interventionId: item.id,
      subject: complaintSubject.trim(),
      description: complaintDesc.trim(),
    });
    setComplaintSubject('');
    setComplaintDesc('');
    setFeedback('Votre réclamation a été transmise au support.');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* En-tête dossier */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{item.referenceCode}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{category?.name}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{commune?.name}</span>
              {item.isDemoData && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>Dossier de démonstration</span>
                </>
              )}
            </div>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
              {item.title}
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{item.description}</p>
            <div className="mt-2 text-xs text-slate-500">
              Adresse : {item.addressText} · Demandé le {formatDateTimeCI(item.createdAt)}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 px-4 py-3 text-right dark:bg-slate-950">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Statut actuel</div>
            <div className="mt-0.5 font-display text-base font-bold text-teal-700 dark:text-teal-400">
              {INTERVENTION_STATUS_LABELS[item.status] || item.status}
            </div>
            {pro && (
              <Link to={`/professionnel/${pro.id}`} className="mt-1 block text-xs font-medium text-slate-700 hover:underline dark:text-slate-300">
                Artisan : {pro.businessName}
              </Link>
            )}
          </div>
        </div>

        {feedback && (
          <div className="mt-4 rounded-lg border border-teal-300 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
            {feedback}
          </div>
        )}
      </section>

      {/* Suivi GPS en direct */}
      {(item.status === 'EN_ROUTE' || item.tracking?.isActive) && item.tracking && pro && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Suivi GPS en direct — {pro.businessName}
              </h2>
              <p className="text-xs text-slate-500">
                Canal : {item.tracking.channel === 'CAPACITOR_NATIVE' ? 'Application mobile native' : 'Navigateur premier plan'}
                {wsConnected ? ' · Flux WebSocket connecté' : ''}
              </p>
            </div>
          </div>
          <LiveTrackingGoogleMap
            proName={pro.businessName}
            proLocation={{ lat: item.tracking.lat, lng: item.tracking.lng }}
            clientLocation={{ lat: item.lat, lng: item.lng }}
            lastRecordedAt={item.tracking.recordedAt}
            isTrackingActive={item.tracking.isActive}
          />
        </section>
      )}

      {/* Devis versionnés */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-teal-700" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Devis détaillés ({item.quotes.length})
          </h2>
        </div>

        {item.quotes.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            Aucun devis émis pour l&apos;instant. Le professionnel établira un devis chiffré après diagnostic sur place.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {item.quotes.map((q) => (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Devis version {q.versionNumber} · Statut : {q.status}
                  </div>
                  <div className="font-display text-lg font-extrabold tabular-nums text-teal-700 dark:text-teal-400">
                    {formatXOF(q.totalXof)}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400 sm:grid-cols-4">
                  <div>Main-d&apos;œuvre : <strong className="tabular-nums text-slate-900 dark:text-white">{formatXOF(q.laborXof)}</strong></div>
                  <div>Matériel : <strong className="tabular-nums text-slate-900 dark:text-white">{formatXOF(q.materialsXof)}</strong></div>
                  <div>Déplacement : <strong className="tabular-nums text-slate-900 dark:text-white">{formatXOF(q.travelXof)}</strong></div>
                  <div>Autres frais : <strong className="tabular-nums text-slate-900 dark:text-white">{formatXOF(q.otherFeesXof)}</strong></div>
                </div>
                {q.termsNotes && <p className="mt-2 text-xs text-slate-500">Conditions : {q.termsNotes}</p>}

                {q.status === 'PENDING' && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        respondQuote(item.id, q.id, true, currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : item.clientName)
                      }
                      className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      Accepter ce devis ({formatXOF(q.totalXof)})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        respondQuote(item.id, q.id, false, currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : item.clientName)
                      }
                      className="rounded-lg border border-rose-300 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                    >
                      Refuser le devis
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Paiement direct en espèces */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Banknote className="h-5 w-5 text-teal-700" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Règlement en espèces uniquement (CASH_ONLY)
          </h2>
        </div>

        {!item.cashPayment ? (
          <p className="mt-3 text-sm text-slate-500">
            Une fois les travaux terminés, le professionnel déclare l&apos;encaissement en espèces reçu puis vous confirmez le montant exact sur cet écran.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-950 sm:grid-cols-3">
              <div>
                <div className="text-slate-400">Montant attendu</div>
                <div className="mt-1 font-display text-base font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatXOF(item.cashPayment.expectedAmountXof)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Espèces déclarées par l&apos;artisan</div>
                <div className="mt-1 font-display text-base font-bold tabular-nums text-teal-700 dark:text-teal-400">
                  {formatXOF(item.cashPayment.reportedAmountXof)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Statut paiement</div>
                <div className="mt-1 font-semibold text-slate-900 dark:text-white">
                  {item.cashPayment.status === 'CONFIRMED_BY_CLIENT'
                    ? 'Confirmé par le client'
                    : item.cashPayment.status === 'DISPUTED'
                      ? 'Contesté / Litige'
                      : 'En attente de confirmation client'}
                </div>
              </div>
            </div>

            {item.cashPayment.status === 'REPORTED_BY_PROFESSIONAL' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleConfirmCash}
                    className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Confirmer le paiement de {formatXOF(item.cashPayment.reportedAmountXof)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDispute(!showDispute)}
                    className="inline-flex items-center gap-2 rounded-lg border border-rose-300 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    <span>Signaler un écart de montant</span>
                  </button>
                </div>

                {showDispute && (
                  <form onSubmit={handleDisputeCash} className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      placeholder="Expliquez l'écart constaté sur le règlement en espèces..."
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Ouvrir un litige
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Avis vérifié sur intervention clôturée */}
      {item.status === 'CLOSED' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Évaluation de l&apos;intervention
          </h2>
          {existingReview ? (
            <div className="mt-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-950">
              <div className="font-bold text-amber-600">Note déposée : {existingReview.rating} / 5</div>
              <p className="mt-1 text-slate-700 dark:text-slate-300">{existingReview.comment}</p>
            </div>
          ) : (
            <form onSubmit={handleReviewSubmit} className="mt-4 space-y-4">
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1"
                    aria-label={`${star} étoiles`}
                  >
                    <Star className={`h-6 w-6 ${star <= rating ? 'fill-amber-500 text-amber-500' : 'text-slate-300'}`} />
                  </button>
                ))}
                <span className="ml-2 text-xs font-semibold tabular-nums">{rating} / 5</span>
              </div>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Qualité du travail, ponctualité et respect du devis..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600"
              >
                Publier mon avis vérifié
              </button>
            </form>
          )}
        </section>
      )}

      {/* Chronologie & Réclamation */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Historique du dossier
          </h2>
          <ul className="mt-4 space-y-3 text-xs">
            {item.statusHistory.map((h, idx) => (
              <li key={idx} className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {INTERVENTION_STATUS_LABELS[h.toStatus] || h.toStatus}
                  </div>
                  <div className="text-slate-500">Par {h.changedBy}{h.note ? ` · ${h.note}` : ''}</div>
                </div>
                <span className="shrink-0 font-mono tabular-nums text-slate-400">{formatDateTimeCI(h.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Déclarer une réclamation au support
          </h2>
          <form onSubmit={handleComplaintSubmit} className="mt-4 space-y-3">
            <input
              type="text"
              value={complaintSubject}
              onChange={(e) => setComplaintSubject(e.target.value)}
              placeholder="Objet de la réclamation"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              rows={2}
              value={complaintDesc}
              onChange={(e) => setComplaintDesc(e.target.value)}
              placeholder="Détaillez le problème rencontré..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              Envoyer au support
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
