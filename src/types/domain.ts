export type AppRole = 'CLIENT' | 'PROFESSIONAL' | 'SUPER_ADMIN' | 'ADMIN' | 'MODERATOR' | 'CASHIER';

export type ProfessionalStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

export type InterventionStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'SEARCHING'
  | 'OFFERED'
  | 'ACCEPTED'
  | 'EN_ROUTE'
  | 'ARRIVED'
  | 'DIAGNOSIS'
  | 'QUOTE_PENDING'
  | 'QUOTE_ACCEPTED'
  | 'IN_PROGRESS'
  | 'COMPLETED_PENDING_CONFIRMATION'
  | 'PAYMENT_REPORTED'
  | 'CLOSED'
  | 'DECLINED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'QUOTE_REJECTED'
  | 'DISPUTED';

export type CashPaymentStatus =
  | 'NOT_REPORTED'
  | 'REPORTED_BY_PROFESSIONAL'
  | 'CONFIRMED_BY_CLIENT'
  | 'DISPUTED';

export type BoostOrderStatus =
  | 'PENDING_PAYMENT'
  | 'CASH_RECORDED'
  | 'VERIFIED'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'REJECTED';

export type PricingType = 'FIXED' | 'INDICATIVE' | 'ON_QUOTE';

export interface City {
  id: string;
  name: string;
  slug: string;
  lat: number;
  lng: number;
  isActive: boolean;
}

export interface Commune {
  id: string;
  cityId: string;
  name: string;
  slug: string;
  lat: number;
  lng: number;
  isActive: boolean;
}

export interface Neighborhood {
  id: string;
  communeId: string;
  name: string;
  slug: string;
  lat: number;
  lng: number;
  isActive: boolean;
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  iconName: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  subcategories: string[];
}

export interface UserProfile {
  id: string;
  phoneE164: string;
  email?: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  roles: AppRole[];
  isActive: boolean;
  isSuspended: boolean;
  suspensionReason?: string;
  createdAt: string;
}

export interface ProfessionalService {
  id: string;
  professionalId: string;
  categoryId: string;
  specialty: string;
  title: string;
  description: string;
  pricingType: PricingType;
  priceXof?: number;
  estimatedDurationMinutes: number;
  coveredAreaSummary: string;
  coverImageUrl?: string;
  isActive: boolean;
}

export interface ProfessionalPost {
  id: string;
  professionalId: string;
  postType: 'REALISATION' | 'AVANT_APRES' | 'CHANTIER' | 'OFFRE_COMMERCIALE' | 'SPECIALITE';
  title: string;
  content: string;
  communeName: string;
  imageUrl?: string;
  beforeImageUrl?: string;
  inquiriesCount: number;
  createdAt: string;
}

export interface ProfessionalAvailabilitySlot {
  dayOfWeek: number; // 0 = Dimanche ... 6 = Samedi
  label: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface ProfessionalProfile {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  businessName: string;
  phoneE164: string;
  email?: string;
  avatarUrl?: string;
  primaryCategoryId: string;
  specialties: string[];
  yearsExperience: number;
  bio: string;
  qualifications?: string;
  documentReference?: string;
  communeId: string;
  neighborhoodId?: string;
  referenceAddress: string;
  lat: number;
  lng: number;
  serviceRadiusKm: number;
  coveredCommuneIds: string[];
  verificationStatus: ProfessionalStatus;
  isAvailableNow: boolean;
  acceptsAppointments: boolean;
  acceptsUrgent: boolean;
  temporaryUnavailableUntil?: string;
  availability: ProfessionalAvailabilitySlot[];
  ratingAvg: number;
  reviewsCount: number;
  completedInterventionsCount: number;
  profileViewsCount: number;
  isSponsored: boolean;
  sponsoredUntil?: string;
  isDemoData: boolean;
  createdAt: string;
}

export interface QuoteItem {
  id: string;
  itemType: 'LABOR' | 'MATERIALS' | 'TRAVEL' | 'OTHER';
  label: string;
  quantity: number;
  unitPriceXof: number;
  lineTotalXof: number;
}

export interface InterventionQuote {
  id: string;
  interventionId: string;
  professionalId: string;
  versionNumber: number;
  laborXof: number;
  materialsXof: number;
  travelXof: number;
  otherFeesXof: number;
  totalXof: number;
  estimatedDurationMinutes: number;
  termsNotes: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'SUPERSEDED';
  items: QuoteItem[];
  createdAt: string;
  respondedAt?: string;
}

export interface CashPaymentRecord {
  id: string;
  interventionId: string;
  paymentMethod: 'CASH_ONLY';
  expectedAmountXof: number;
  reportedAmountXof: number;
  isPartial: boolean;
  status: CashPaymentStatus;
  reportedAt?: string;
  confirmedAt?: string;
  notes?: string;
}

export interface LocationSnapshot {
  lat: number;
  lng: number;
  heading: number;
  speedMps: number;
  accuracyMeters: number;
  recordedAt: string;
  isActive: boolean;
  channel: 'CAPACITOR_NATIVE' | 'WEB_FOREGROUND_ONLY';
}

export interface Intervention {
  id: string;
  referenceCode: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  professionalId?: string;
  categoryId: string;
  serviceId?: string;
  title: string;
  description: string;
  isUrgent: boolean;
  scheduledAt?: string;
  communeId: string;
  neighborhoodId?: string;
  addressText: string;
  lat: number;
  lng: number;
  photoUrls: string[];
  status: InterventionStatus;
  gpsConsentGranted: boolean;
  tracking?: LocationSnapshot;
  quotes: InterventionQuote[];
  cashPayment?: CashPaymentRecord;
  finalAmountXof?: number;
  statusHistory: Array<{
    fromStatus?: InterventionStatus;
    toStatus: InterventionStatus;
    changedBy: string;
    note?: string;
    createdAt: string;
  }>;
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  interventionId: string;
  clientId: string;
  clientName: string;
  professionalId: string;
  rating: number;
  comment: string;
  responseText?: string;
  isFlagged: boolean;
  createdAt: string;
}

export interface BoostPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  priceXof: number;
  durationDays: number;
  maxZones: number;
  visibilityRank: number;
  features: string[];
  isActive: boolean;
}

export interface BoostOrder {
  id: string;
  orderReference: string;
  professionalId: string;
  planId: string;
  planName: string;
  priceXofSnapshot: number;
  durationDaysSnapshot: number;
  targetCommuneIds: string[];
  status: BoostOrderStatus;
  collectedByAgentName?: string;
  verifiedByAdminName?: string;
  startsAt?: string;
  endsAt?: string;
  createdAt: string;
}

export interface PlatformCashRecord {
  id: string;
  referenceNumber: string;
  sourceType: 'BOOST_ORDER' | 'SUBSCRIPTION' | 'ADJUSTMENT';
  sourceId: string;
  professionalId: string;
  professionalName: string;
  amountXof: number;
  paymentMethod: 'CASH_ONLY';
  collectedByAgentName: string;
  collectedAt: string;
  verifiedByAdminName?: string;
  verifiedAt?: string;
}

export interface Complaint {
  id: string;
  referenceCode: string;
  interventionId?: string;
  openedByName: string;
  subject: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  eventType: string;
  title: string;
  body: string;
  entityId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminAuditLog {
  id: string;
  actorName: string;
  actorRole: AppRole;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}
