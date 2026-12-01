export function formatXOF(amount: number | undefined | null): string {
  if (amount === undefined || amount === null || Number.isNaN(amount)) {
    return 'Sur devis';
  }
  return `${new Intl.NumberFormat('fr-CI', { maximumFractionDigits: 0 }).format(Math.round(amount))} FCFA`;
}

export function formatDateCI(isoString: string | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-CI', {
    timeZone: 'Africa/Abidjan',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeCI(isoString: string | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-CI', {
    timeZone: 'Africa/Abidjan',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function normalizePhoneCI(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('225') && digits.length >= 11) {
    return `+${digits}`;
  }
  if (digits.length === 10 || digits.length === 8) {
    return `+225${digits}`;
  }
  return raw.startsWith('+') ? raw : `+225${digits}`;
}

export function isValidPhoneCI(raw: string): boolean {
  const normalized = normalizePhoneCI(raw);
  return /^\+225[0-9]{8,10}$/.test(normalized);
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export const INTERVENTION_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Brouillon',
  SUBMITTED: 'Demande soumise',
  SEARCHING: 'Recherche en cours',
  OFFERED: 'Proposée au professionnel',
  ACCEPTED: 'Mission acceptée',
  EN_ROUTE: 'Professionnel en route',
  ARRIVED: 'Arrivé sur place',
  DIAGNOSIS: 'Diagnostic en cours',
  QUOTE_PENDING: 'Devis envoyé',
  QUOTE_ACCEPTED: 'Devis accepté',
  QUOTE_REJECTED: 'Devis refusé',
  IN_PROGRESS: 'Travaux en cours',
  COMPLETED_PENDING_CONFIRMATION: 'Travaux terminés',
  PAYMENT_REPORTED: 'Espèces déclarées',
  CLOSED: 'Clôturée',
  DECLINED: 'Refusée',
  EXPIRED: 'Expirée',
  CANCELLED: 'Annulée',
  DISPUTED: 'Litige ouvert',
};

export const PRO_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Brouillon',
  PENDING_REVIEW: 'En attente de validation',
  UNDER_REVIEW: 'Complément demandé',
  APPROVED: 'Validé',
  REJECTED: 'Rejeté',
  SUSPENDED: 'Suspendu',
};
