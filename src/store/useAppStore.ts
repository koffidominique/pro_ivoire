import { create } from 'zustand';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_BOOST_PLANS,
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  INITIAL_COMMUNES,
  INITIAL_COMPLAINTS,
  INITIAL_INTERVENTIONS,
  INITIAL_NEIGHBORHOODS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PLATFORM_CASH,
  INITIAL_POSTS,
  INITIAL_PROFESSIONALS,
  INITIAL_REVIEWS,
  INITIAL_SERVICES,
  INITIAL_USERS,
  INITIAL_BOOST_ORDERS,
} from '../data/seedData';
import type {
  AdminAuditLog,
  AppNotification,
  AppRole,
  BoostOrder,
  BoostPlan,
  City,
  Commune,
  Complaint,
  Intervention,
  InterventionQuote,
  InterventionStatus,
  Neighborhood,
  PlatformCashRecord,
  ProfessionalPost,
  ProfessionalProfile,
  ProfessionalService,
  Review,
  ServiceCategory,
  UserProfile,
} from '../types/domain';
import { isGoBackendConfigured, apiRequest } from '../services/api';

const STORAGE_KEY = 'ivoirepro_workspace_v1';

interface PersistedSlice {
  cities: City[];
  communes: Commune[];
  neighborhoods: Neighborhood[];
  categories: ServiceCategory[];
  boostPlans: BoostPlan[];
  users: UserProfile[];
  professionals: ProfessionalProfile[];
  services: ProfessionalService[];
  posts: ProfessionalPost[];
  interventions: Intervention[];
  reviews: Review[];
  boostOrders: BoostOrder[];
  platformCashRecords: PlatformCashRecord[];
  complaints: Complaint[];
  notifications: AppNotification[];
  auditLogs: AdminAuditLog[];
  favoriteProIds: string[];
  currentUserId: string | null;
  darkMode: boolean;
  claimedAdminPasswordHash?: string;
  newsletterSubscribers: Array<{
    id: string;
    email: string;
    audience: 'CLIENT' | 'PROFESSIONAL';
    communeName: string;
    createdAt: string;
  }>;
}

function loadPersisted(): Partial<PersistedSlice> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<PersistedSlice>) : {};
  } catch {
    return {};
  }
}

function savePersisted(state: PersistedSlice) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota error
  }
}

export interface AppState extends PersistedSlice {
  toggleDarkMode: () => void;
  setCurrentUser: (userId: string | null) => void;
  registerClient: (input: { firstName: string; lastName: string; phoneE164: string; email?: string }) => UserProfile;
  registerProfessional: (input: {
    firstName: string;
    lastName: string;
    businessName: string;
    phoneE164: string;
    email?: string;
    primaryCategoryId: string;
    specialties: string[];
    yearsExperience: number;
    bio: string;
    qualifications?: string;
    documentReference: string;
    communeId: string;
    neighborhoodId?: string;
    referenceAddress: string;
    lat: number;
    lng: number;
    serviceRadiusKm: number;
    isAvailableNow: boolean;
    acceptsUrgent: boolean;
  }) => ProfessionalProfile;
  toggleFavoritePro: (proId: string) => void;
  createIntervention: (input: {
    categoryId: string;
    serviceId?: string;
    professionalId?: string;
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
    gpsConsentGranted: boolean;
  }) => { ok: boolean; intervention?: Intervention; error?: string };
  acceptInterventionAtomic: (interventionId: string, proId: string) => { ok: boolean; error?: string };
  declineIntervention: (interventionId: string, proId: string) => void;
  transitionIntervention: (interventionId: string, nextStatus: InterventionStatus, actorName: string, note?: string) => { ok: boolean; error?: string };
  updateTrackingPosition: (interventionId: string, pos: { lat: number; lng: number; heading: number; speedMps: number; accuracyMeters: number; channel: 'CAPACITOR_NATIVE' | 'WEB_FOREGROUND_ONLY' }) => void;
  sendQuote: (interventionId: string, proId: string, quote: { laborXof: number; materialsXof: number; travelXof: number; otherFeesXof: number; estimatedDurationMinutes: number; termsNotes: string }) => void;
  respondQuote: (interventionId: string, quoteId: string, accept: boolean, actorName: string) => void;
  reportCashPayment: (interventionId: string, amountXof: number, isPartial: boolean, notes: string) => { ok: boolean; error?: string };
  confirmCashPayment: (interventionId: string, clientName: string) => { ok: boolean; error?: string };
  disputeCashPayment: (interventionId: string, reason: string) => void;
  submitReview: (interventionId: string, rating: number, comment: string) => { ok: boolean; error?: string };
  replyToReview: (reviewId: string, responseText: string) => void;
  flagReview: (reviewId: string, moderateAction?: 'HIDDEN' | 'PUBLISHED') => void;
  createService: (service: Omit<ProfessionalService, 'id'>) => void;
  toggleServiceActive: (serviceId: string) => void;
  deleteService: (serviceId: string) => void;
  createPost: (post: Omit<ProfessionalPost, 'id' | 'inquiriesCount' | 'createdAt'>) => void;
  updateProAvailability: (proId: string, patch: Partial<Pick<ProfessionalProfile, 'isAvailableNow' | 'acceptsAppointments' | 'acceptsUrgent' | 'serviceRadiusKm' | 'communeId' | 'referenceAddress' | 'lat' | 'lng'>>) => void;
  orderBoost: (proId: string, planId: string, targetCommuneIds: string[]) => { ok: boolean; error?: string; order?: BoostOrder };
  recordBoostCashByAgent: (orderId: string, agentName: string) => void;
  activateBoostByAdmin: (orderId: string, adminName: string) => { ok: boolean; error?: string };
  verifyProfessionalByAdmin: (proId: string, action: 'APPROVE' | 'REJECT' | 'REQUEST_INFO' | 'SUSPEND' | 'REACTIVATE', reason: string, adminName: string) => void;
  toggleClientSuspension: (userId: string, suspend: boolean, reason: string, adminName: string) => void;
  addCategory: (cat: { name: string; description: string; iconName: string; subcategories: string[] }) => void;
  toggleCategoryActive: (catId: string) => void;
  addCityWithCommune: (input: { cityName: string; lat: number; lng: number; communeName: string; neighborhoodName?: string }) => void;
  updateBoostPlan: (planId: string, patch: Partial<Pick<BoostPlan, 'priceXof' | 'durationDays' | 'isActive'>>) => void;
  createComplaint: (input: { interventionId?: string; subject: string; description: string }) => void;
  resolveComplaint: (complaintId: string) => void;
  assignUserRole: (userId: string, role: AppRole, adminName: string) => void;
  markNotificationsRead: (userId: string) => void;
  claimFirstRunAdmin: (email: string) => void;
  subscribeNewsletter: (input: { email: string; audience: 'CLIENT' | 'PROFESSIONAL'; communeName: string }) => { ok: boolean; error?: string };
  resetDemoWorkspace: () => void;
}

const persisted = loadPersisted();

const baseSlice: PersistedSlice = {
  cities: persisted.cities ?? INITIAL_CITIES,
  communes: persisted.communes ?? INITIAL_COMMUNES,
  neighborhoods: persisted.neighborhoods ?? INITIAL_NEIGHBORHOODS,
  categories: persisted.categories ?? INITIAL_CATEGORIES,
  boostPlans: persisted.boostPlans ?? INITIAL_BOOST_PLANS,
  users: persisted.users ?? INITIAL_USERS,
  professionals: persisted.professionals ?? INITIAL_PROFESSIONALS,
  services: persisted.services ?? INITIAL_SERVICES,
  posts: persisted.posts ?? INITIAL_POSTS,
  interventions: persisted.interventions ?? INITIAL_INTERVENTIONS,
  reviews: persisted.reviews ?? INITIAL_REVIEWS,
  boostOrders: persisted.boostOrders ?? INITIAL_BOOST_ORDERS,
  platformCashRecords: persisted.platformCashRecords ?? INITIAL_PLATFORM_CASH,
  complaints: persisted.complaints ?? INITIAL_COMPLAINTS,
  notifications: persisted.notifications ?? INITIAL_NOTIFICATIONS,
  auditLogs: persisted.auditLogs ?? INITIAL_AUDIT_LOGS,
  favoriteProIds: persisted.favoriteProIds ?? ['pro-1'],
  currentUserId: persisted.currentUserId !== undefined ? persisted.currentUserId : 'user-client-demo',
  darkMode: persisted.darkMode ?? false,
  claimedAdminPasswordHash: persisted.claimedAdminPasswordHash,
  newsletterSubscribers: persisted.newsletterSubscribers ?? [],
};

function persistFrom(get: () => AppState) {
  const s = get();
  savePersisted({
    cities: s.cities,
    communes: s.communes,
    neighborhoods: s.neighborhoods,
    categories: s.categories,
    boostPlans: s.boostPlans,
    users: s.users,
    professionals: s.professionals,
    services: s.services,
    posts: s.posts,
    interventions: s.interventions,
    reviews: s.reviews,
    boostOrders: s.boostOrders,
    platformCashRecords: s.platformCashRecords,
    complaints: s.complaints,
    notifications: s.notifications,
    auditLogs: s.auditLogs,
    favoriteProIds: s.favoriteProIds,
    currentUserId: s.currentUserId,
    darkMode: s.darkMode,
    claimedAdminPasswordHash: s.claimedAdminPasswordHash,
    newsletterSubscribers: s.newsletterSubscribers,
  });
}

export const useAppStore = create<AppState>((set, get) => ({
  ...baseSlice,

  toggleDarkMode: () => {
    set((s) => {
      const next = !s.darkMode;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next);
      }
      return { darkMode: next };
    });
    persistFrom(get);
  },

  setCurrentUser: (userId) => {
    set({ currentUserId: userId });
    persistFrom(get);
  },

  registerClient: (input) => {
    const user: UserProfile = {
      id: `user-${Date.now()}`,
      phoneE164: input.phoneE164,
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      roles: ['CLIENT'],
      isActive: true,
      isSuspended: false,
      createdAt: new Date().toISOString(),
    };
    set((s) => ({
      users: [user, ...s.users],
      currentUserId: user.id,
      notifications: [
        {
          id: `notif-${Date.now()}`,
          userId: user.id,
          eventType: 'INSCRIPTION',
          title: 'Bienvenue sur IvoirePro',
          body: 'Votre compte client a été créé avec succès.',
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        ...s.notifications,
      ],
    }));
    persistFrom(get);
    return user;
  },

  registerProfessional: (input) => {
    const userId = `user-pro-${Date.now()}`;
    const proId = `pro-${Date.now()}`;
    const user: UserProfile = {
      id: userId,
      phoneE164: input.phoneE164,
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      roles: ['PROFESSIONAL'],
      isActive: true,
      isSuspended: false,
      createdAt: new Date().toISOString(),
    };
    const defaultSlots = [1, 2, 3, 4, 5, 6].map((d, idx) => ({
      dayOfWeek: d,
      label: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'][idx],
      startTime: '08:00',
      endTime: '18:00',
      isActive: true,
    }));
    const pro: ProfessionalProfile = {
      id: proId,
      userId,
      firstName: input.firstName,
      lastName: input.lastName,
      businessName: input.businessName,
      phoneE164: input.phoneE164,
      email: input.email,
      primaryCategoryId: input.primaryCategoryId,
      specialties: input.specialties,
      yearsExperience: input.yearsExperience,
      bio: input.bio,
      qualifications: input.qualifications,
      documentReference: input.documentReference,
      communeId: input.communeId,
      neighborhoodId: input.neighborhoodId,
      referenceAddress: input.referenceAddress,
      lat: input.lat,
      lng: input.lng,
      serviceRadiusKm: input.serviceRadiusKm,
      coveredCommuneIds: [input.communeId],
      verificationStatus: 'PENDING_REVIEW',
      isAvailableNow: input.isAvailableNow,
      acceptsAppointments: true,
      acceptsUrgent: input.acceptsUrgent,
      availability: defaultSlots,
      ratingAvg: 0,
      reviewsCount: 0,
      completedInterventionsCount: 0,
      profileViewsCount: 0,
      isSponsored: false,
      isDemoData: false,
      createdAt: new Date().toISOString(),
    };

    set((s) => ({
      users: [user, ...s.users],
      professionals: [pro, ...s.professionals],
      currentUserId: userId,
      notifications: [
        {
          id: `notif-${Date.now()}`,
          userId: 'user-admin-demo',
          eventType: 'PRO_INSCRIPTION',
          title: 'Nouveau dossier professionnel à valider',
          body: `${input.businessName} (${input.phoneE164}) a soumis ses justificatifs.`,
          entityId: proId,
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        ...s.notifications,
      ],
    }));
    persistFrom(get);
    return pro;
  },

  toggleFavoritePro: (proId) => {
    set((s) => ({
      favoriteProIds: s.favoriteProIds.includes(proId)
        ? s.favoriteProIds.filter((id) => id !== proId)
        : [...s.favoriteProIds, proId],
    }));
    persistFrom(get);
  },

  createIntervention: (input) => {
    const s = get();
    const user = s.users.find((u) => u.id === s.currentUserId);
    if (!user) return { ok: false, error: 'Veuillez vous connecter pour soumettre une demande.' };
    if (user.isSuspended) return { ok: false, error: 'Votre compte est suspendu.' };

    if (isGoBackendConfigured) {
      void apiRequest('/interventions', {
        method: 'POST',
        body: JSON.stringify({
          category_id: input.categoryId,
          service_id: input.serviceId,
          professional_id: input.professionalId,
          title: input.title,
          description: input.description,
          is_urgent: input.isUrgent,
          commune_id: input.communeId,
          neighborhood_id: input.neighborhoodId,
          address_text: input.addressText,
          lat: input.lat,
          lng: input.lng,
        }),
      }).catch(() => undefined);
    }

    const now = new Date().toISOString();
    const ref = `INT-2026-${String(Math.floor(1000 + Math.random() * 8999))}`;
    const newInt: Intervention = {
      id: `int-${Date.now()}`,
      referenceCode: ref,
      clientId: user.id,
      clientName: `${user.firstName} ${user.lastName}`,
      clientPhone: user.phoneE164,
      professionalId: input.professionalId,
      categoryId: input.categoryId,
      serviceId: input.serviceId,
      title: input.title,
      description: input.description,
      isUrgent: input.isUrgent,
      scheduledAt: input.scheduledAt,
      communeId: input.communeId,
      neighborhoodId: input.neighborhoodId,
      addressText: input.addressText,
      lat: input.lat,
      lng: input.lng,
      photoUrls: input.photoUrls,
      status: input.professionalId ? 'OFFERED' : 'SUBMITTED',
      gpsConsentGranted: input.gpsConsentGranted,
      quotes: [],
      statusHistory: [
        {
          toStatus: input.professionalId ? 'OFFERED' : 'SUBMITTED',
          changedBy: `${user.firstName} ${user.lastName}`,
          note: 'Demande soumise par le client',
          createdAt: now,
        },
      ],
      isDemoData: false,
      createdAt: now,
      updatedAt: now,
    };

    const targetPro = input.professionalId ? s.professionals.find((p) => p.id === input.professionalId) : undefined;
    const newNotifications = [...s.notifications];
    if (targetPro) {
      newNotifications.unshift({
        id: `notif-${Date.now()}`,
        userId: targetPro.userId,
        eventType: 'NOUVELLE_DEMANDE',
        title: 'Nouvelle demande reçue',
        body: `${newInt.title} (${newInt.addressText})`,
        entityId: newInt.id,
        isRead: false,
        createdAt: now,
      });
    }

    set({
      interventions: [newInt, ...s.interventions],
      notifications: newNotifications,
    });
    persistFrom(get);
    return { ok: true, intervention: newInt };
  },

  acceptInterventionAtomic: (interventionId, proId) => {
    const s = get();
    const pro = s.professionals.find((p) => p.id === proId);
    if (!pro || pro.verificationStatus !== 'APPROVED') {
      return { ok: false, error: 'Seul un professionnel validé et actif peut accepter une mission.' };
    }
    const target = s.interventions.find((i) => i.id === interventionId);
    if (!target) return { ok: false, error: 'Intervention introuvable.' };
    if (target.professionalId && target.professionalId !== proId && target.status !== 'SUBMITTED' && target.status !== 'OFFERED') {
      return { ok: false, error: 'Cette mission a déjà été attribuée à un autre professionnel.' };
    }
    if (!['SUBMITTED', 'SEARCHING', 'OFFERED'].includes(target.status)) {
      return { ok: false, error: `Impossible d'accepter au statut ${target.status}.` };
    }

    const now = new Date().toISOString();
    set((state) => ({
      interventions: state.interventions.map((i) =>
        i.id === interventionId
          ? {
              ...i,
              professionalId: proId,
              status: 'ACCEPTED',
              updatedAt: now,
              statusHistory: [
                ...i.statusHistory,
                { fromStatus: i.status, toStatus: 'ACCEPTED', changedBy: pro.businessName, note: 'Mission acceptée', createdAt: now },
              ],
            }
          : i
      ),
      notifications: [
        {
          id: `notif-${Date.now()}`,
          userId: target.clientId,
          eventType: 'MISSION_ACCEPTEE',
          title: 'Mission acceptée',
          body: `${pro.businessName} a accepté votre demande ${target.referenceCode}.`,
          entityId: target.id,
          isRead: false,
          createdAt: now,
        },
        ...state.notifications,
      ],
    }));
    persistFrom(get);
    return { ok: true };
  },

  declineIntervention: (interventionId, proId) => {
    const s = get();
    const pro = s.professionals.find((p) => p.id === proId);
    const now = new Date().toISOString();
    set((state) => ({
      interventions: state.interventions.map((i) =>
        i.id === interventionId
          ? {
              ...i,
              status: 'DECLINED',
              updatedAt: now,
              statusHistory: [
                ...i.statusHistory,
                { fromStatus: i.status, toStatus: 'DECLINED', changedBy: pro?.businessName || 'Professionnel', createdAt: now },
              ],
            }
          : i
      ),
    }));
    persistFrom(get);
  },

  transitionIntervention: (interventionId, nextStatus, actorName, note) => {
    const s = get();
    const item = s.interventions.find((i) => i.id === interventionId);
    if (!item) return { ok: false, error: 'Dossier introuvable.' };

    const now = new Date().toISOString();
    const stopTracking = ['COMPLETED_PENDING_CONFIRMATION', 'CANCELLED', 'CLOSED'].includes(nextStatus);

    set((state) => ({
      interventions: state.interventions.map((i) =>
        i.id === interventionId
          ? {
              ...i,
              status: nextStatus,
              updatedAt: now,
              tracking: stopTracking && i.tracking ? { ...i.tracking, isActive: false } : i.tracking,
              statusHistory: [
                ...i.statusHistory,
                { fromStatus: i.status, toStatus: nextStatus, changedBy: actorName, note, createdAt: now },
              ],
            }
          : i
      ),
      notifications: [
        {
          id: `notif-${Date.now()}`,
          userId: item.clientId,
          eventType: nextStatus,
          title: `Mise à jour ${item.referenceCode}`,
          body: note || `Statut passé à ${nextStatus}`,
          entityId: item.id,
          isRead: false,
          createdAt: now,
        },
        ...state.notifications,
      ],
    }));
    persistFrom(get);
    return { ok: true };
  },

  updateTrackingPosition: (interventionId, pos) => {
    set((state) => ({
      interventions: state.interventions.map((i) =>
        i.id === interventionId
          ? {
              ...i,
              tracking: {
                lat: pos.lat,
                lng: pos.lng,
                heading: pos.heading,
                speedMps: pos.speedMps,
                accuracyMeters: pos.accuracyMeters,
                recordedAt: new Date().toISOString(),
                isActive: true,
                channel: pos.channel,
              },
            }
          : i
      ),
    }));
    persistFrom(get);
  },

  sendQuote: (interventionId, proId, input) => {
    const now = new Date().toISOString();
    const total = input.laborXof + input.materialsXof + input.travelXof + input.otherFeesXof;
    set((state) => ({
      interventions: state.interventions.map((i) => {
        if (i.id !== interventionId) return i;
        const versionNumber = i.quotes.length + 1;
        const newQuote: InterventionQuote = {
          id: `quote-${Date.now()}`,
          interventionId,
          professionalId: proId,
          versionNumber,
          laborXof: input.laborXof,
          materialsXof: input.materialsXof,
          travelXof: input.travelXof,
          otherFeesXof: input.otherFeesXof,
          totalXof: total,
          estimatedDurationMinutes: input.estimatedDurationMinutes,
          termsNotes: input.termsNotes,
          status: 'PENDING',
          items: [
            { id: `qi-${Date.now()}-1`, itemType: 'LABOR', label: "Main-d'œuvre", quantity: 1, unitPriceXof: input.laborXof, lineTotalXof: input.laborXof },
            { id: `qi-${Date.now()}-2`, itemType: 'MATERIALS', label: 'Matériel & pièces', quantity: 1, unitPriceXof: input.materialsXof, lineTotalXof: input.materialsXof },
            { id: `qi-${Date.now()}-3`, itemType: 'TRAVEL', label: 'Déplacement', quantity: 1, unitPriceXof: input.travelXof, lineTotalXof: input.travelXof },
          ],
          createdAt: now,
        };
        return {
          ...i,
          status: 'QUOTE_PENDING',
          updatedAt: now,
          quotes: [...i.quotes.map((q) => (q.status === 'PENDING' ? { ...q, status: 'SUPERSEDED' as const } : q)), newQuote],
          statusHistory: [
            ...i.statusHistory,
            { fromStatus: i.status, toStatus: 'QUOTE_PENDING', changedBy: 'Professionnel', note: `Devis v${versionNumber} envoyé (${total} FCFA)`, createdAt: now },
          ],
        };
      }),
    }));
    persistFrom(get);
  },

  respondQuote: (interventionId, quoteId, accept, actorName) => {
    const now = new Date().toISOString();
    set((state) => ({
      interventions: state.interventions.map((i) => {
        if (i.id !== interventionId) return i;
        const targetQuote = i.quotes.find((q) => q.id === quoteId);
        const nextStatus: InterventionStatus = accept ? 'QUOTE_ACCEPTED' : 'QUOTE_REJECTED';
        return {
          ...i,
          status: nextStatus,
          finalAmountXof: accept && targetQuote ? targetQuote.totalXof : i.finalAmountXof,
          updatedAt: now,
          quotes: i.quotes.map((q) =>
            q.id === quoteId ? { ...q, status: accept ? 'ACCEPTED' : 'REJECTED', respondedAt: now } : q
          ),
          statusHistory: [
            ...i.statusHistory,
            {
              fromStatus: i.status,
              toStatus: nextStatus,
              changedBy: actorName,
              note: accept ? 'Devis accepté (version immuable enregistrée)' : 'Devis refusé par le client',
              createdAt: now,
            },
          ],
        };
      }),
    }));
    persistFrom(get);
  },

  reportCashPayment: (interventionId, amountXof, isPartial, notes) => {
    if (amountXof <= 0) return { ok: false, error: 'Le montant en espèces doit être supérieur à 0 FCFA.' };
    const now = new Date().toISOString();
    set((state) => ({
      interventions: state.interventions.map((i) => {
        if (i.id !== interventionId) return i;
        const expected = i.finalAmountXof ?? i.quotes.find((q) => q.status === 'ACCEPTED')?.totalXof ?? amountXof;
        return {
          ...i,
          status: 'PAYMENT_REPORTED',
          updatedAt: now,
          cashPayment: {
            id: `cp-${Date.now()}`,
            interventionId,
            paymentMethod: 'CASH_ONLY',
            expectedAmountXof: expected,
            reportedAmountXof: amountXof,
            isPartial,
            status: 'REPORTED_BY_PROFESSIONAL',
            reportedAt: now,
            notes,
          },
          statusHistory: [
            ...i.statusHistory,
            {
              fromStatus: i.status,
              toStatus: 'PAYMENT_REPORTED',
              changedBy: 'Professionnel',
              note: `Encaissement espèces déclaré : ${amountXof} FCFA`,
              createdAt: now,
            },
          ],
        };
      }),
    }));
    persistFrom(get);
    return { ok: true };
  },

  confirmCashPayment: (interventionId, clientName) => {
    const s = get();
    const item = s.interventions.find((i) => i.id === interventionId);
    if (!item?.cashPayment || item.cashPayment.status !== 'REPORTED_BY_PROFESSIONAL') {
      return { ok: false, error: 'Aucun encaissement en espèces déclaré par le professionnel à confirmer.' };
    }
    const now = new Date().toISOString();
    set((state) => ({
      interventions: state.interventions.map((i) => {
        if (i.id !== interventionId || !i.cashPayment) return i;
        return {
          ...i,
          status: 'CLOSED',
          finalAmountXof: i.cashPayment.reportedAmountXof,
          updatedAt: now,
          cashPayment: {
            ...i.cashPayment,
            status: 'CONFIRMED_BY_CLIENT',
            confirmedAt: now,
          },
          statusHistory: [
            ...i.statusHistory,
            {
              fromStatus: i.status,
              toStatus: 'CLOSED',
              changedBy: clientName,
              note: 'Règlement espèces confirmé par le client',
              createdAt: now,
            },
          ],
        };
      }),
      professionals: state.professionals.map((p) =>
        p.id === item.professionalId ? { ...p, completedInterventionsCount: p.completedInterventionsCount + 1 } : p
      ),
    }));
    persistFrom(get);
    return { ok: true };
  },

  disputeCashPayment: (interventionId, reason) => {
    const now = new Date().toISOString();
    set((state) => ({
      interventions: state.interventions.map((i) => {
        if (i.id !== interventionId || !i.cashPayment) return i;
        return {
          ...i,
          status: 'DISPUTED',
          updatedAt: now,
          cashPayment: { ...i.cashPayment, status: 'DISPUTED', notes: reason },
          statusHistory: [
            ...i.statusHistory,
            { fromStatus: i.status, toStatus: 'DISPUTED', changedBy: 'Client', note: reason, createdAt: now },
          ],
        };
      }),
    }));
    persistFrom(get);
  },

  submitReview: (interventionId, rating, comment) => {
    const s = get();
    const item = s.interventions.find((i) => i.id === interventionId);
    if (!item || item.status !== 'CLOSED' || !item.professionalId) {
      return { ok: false, error: 'Un avis ne peut être déposé que sur une intervention clôturée.' };
    }
    if (s.reviews.some((r) => r.interventionId === interventionId)) {
      return { ok: false, error: 'Vous avez déjà déposé un avis pour cette intervention.' };
    }
    const newRev: Review = {
      id: `rev-${Date.now()}`,
      interventionId,
      clientId: item.clientId,
      clientName: item.clientName,
      professionalId: item.professionalId,
      rating,
      comment,
      isFlagged: false,
      createdAt: new Date().toISOString(),
    };
    const nextReviews = [newRev, ...s.reviews];
    const proReviews = nextReviews.filter((r) => r.professionalId === item.professionalId);
    const avg = Math.round((proReviews.reduce((acc, r) => acc + r.rating, 0) / proReviews.length) * 10) / 10;

    set({
      reviews: nextReviews,
      professionals: s.professionals.map((p) =>
        p.id === item.professionalId ? { ...p, ratingAvg: avg, reviewsCount: proReviews.length } : p
      ),
    });
    persistFrom(get);
    return { ok: true };
  },

  replyToReview: (reviewId, responseText) => {
    set((s) => ({
      reviews: s.reviews.map((r) => (r.id === reviewId ? { ...r, responseText } : r)),
    }));
    persistFrom(get);
  },

  flagReview: (reviewId) => {
    set((s) => ({
      reviews: s.reviews.map((r) => (r.id === reviewId ? { ...r, isFlagged: true } : r)),
    }));
    persistFrom(get);
  },

  createService: (service) => {
    set((s) => ({
      services: [{ ...service, id: `srv-${Date.now()}` }, ...s.services],
    }));
    persistFrom(get);
  },

  toggleServiceActive: (serviceId) => {
    set((s) => ({
      services: s.services.map((srv) => (srv.id === serviceId ? { ...srv, isActive: !srv.isActive } : srv)),
    }));
    persistFrom(get);
  },

  deleteService: (serviceId) => {
    set((s) => ({
      services: s.services.filter((srv) => srv.id !== serviceId),
    }));
    persistFrom(get);
  },

  createPost: (post) => {
    set((s) => ({
      posts: [
        { ...post, id: `post-${Date.now()}`, inquiriesCount: 0, createdAt: new Date().toISOString() },
        ...s.posts,
      ],
    }));
    persistFrom(get);
  },

  updateProAvailability: (proId, patch) => {
    set((s) => ({
      professionals: s.professionals.map((p) => (p.id === proId ? { ...p, ...patch } : p)),
    }));
    persistFrom(get);
  },

  orderBoost: (proId, planId, targetCommuneIds) => {
    const s = get();
    const pro = s.professionals.find((p) => p.id === proId);
    const plan = s.boostPlans.find((pl) => pl.id === planId && pl.isActive);
    if (!pro || pro.verificationStatus !== 'APPROVED') {
      return { ok: false, error: 'Seuls les professionnels validés et actifs peuvent commander un boost.' };
    }
    if (!plan) return { ok: false, error: 'Formule introuvable.' };

    const order: BoostOrder = {
      id: `bo-${Date.now()}`,
      orderReference: `BST-2026-${String(Math.floor(100 + Math.random() * 899))}`,
      professionalId: proId,
      planId,
      planName: plan.name,
      priceXofSnapshot: plan.priceXof,
      durationDaysSnapshot: plan.durationDays,
      targetCommuneIds,
      status: 'PENDING_PAYMENT',
      createdAt: new Date().toISOString(),
    };
    set({ boostOrders: [order, ...s.boostOrders] });
    persistFrom(get);
    return { ok: true, order };
  },

  recordBoostCashByAgent: (orderId, agentName) => {
    const s = get();
    const order = s.boostOrders.find((o) => o.id === orderId);
    if (!order) return;
    const pro = s.professionals.find((p) => p.id === order.professionalId);
    const now = new Date().toISOString();

    const cashRec: PlatformCashRecord = {
      id: `pcr-${Date.now()}`,
      referenceNumber: `REC-PLT-${String(Math.floor(1000 + Math.random() * 8999))}`,
      sourceType: 'BOOST_ORDER',
      sourceId: order.id,
      professionalId: order.professionalId,
      professionalName: pro?.businessName || 'Professionnel',
      amountXof: order.priceXofSnapshot,
      paymentMethod: 'CASH_ONLY',
      collectedByAgentName: agentName,
      collectedAt: now,
    };

    set({
      boostOrders: s.boostOrders.map((o) =>
        o.id === orderId ? { ...o, status: 'CASH_RECORDED', collectedByAgentName: agentName } : o
      ),
      platformCashRecords: [cashRec, ...s.platformCashRecords],
    });
    persistFrom(get);
  },

  activateBoostByAdmin: (orderId, adminName) => {
    const s = get();
    const order = s.boostOrders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: 'Commande introuvable.' };
    if (order.status !== 'CASH_RECORDED' && order.status !== 'VERIFIED') {
      return { ok: false, error: 'Encaissement espèces requis avant activation du boost.' };
    }
    const pro = s.professionals.find((p) => p.id === order.professionalId);
    if (!pro || pro.verificationStatus !== 'APPROVED') {
      return { ok: false, error: 'Le professionnel doit être approuvé et actif.' };
    }

    const now = new Date();
    const ends = new Date(now.getTime() + order.durationDaysSnapshot * 86400000).toISOString();

    set({
      boostOrders: s.boostOrders.map((o) =>
        o.id === orderId
          ? { ...o, status: 'ACTIVE', verifiedByAdminName: adminName, startsAt: now.toISOString(), endsAt: ends }
          : o
      ),
      professionals: s.professionals.map((p) =>
        p.id === order.professionalId ? { ...p, isSponsored: true, sponsoredUntil: ends } : p
      ),
      platformCashRecords: s.platformCashRecords.map((r) =>
        r.sourceId === orderId ? { ...r, verifiedByAdminName: adminName, verifiedAt: now.toISOString() } : r
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actorName: adminName,
          actorRole: 'SUPER_ADMIN',
          action: 'BOOST_ACTIVATED',
          entityType: 'boost_orders',
          entityId: order.orderReference,
          details: `Activation ${order.planName} (${order.priceXofSnapshot} FCFA) jusqu'au ${ends.slice(0, 10)}`,
          createdAt: now.toISOString(),
        },
        ...s.auditLogs,
      ],
    });
    persistFrom(get);
    return { ok: true };
  },

  verifyProfessionalByAdmin: (proId, action, reason, adminName) => {
    const s = get();
    const pro = s.professionals.find((p) => p.id === proId);
    if (!pro) return;
    const statusMap = {
      APPROVE: 'APPROVED',
      REACTIVATE: 'APPROVED',
      REJECT: 'REJECTED',
      REQUEST_INFO: 'UNDER_REVIEW',
      SUSPEND: 'SUSPENDED',
    } as const;
    const nextStatus = statusMap[action];
    const now = new Date().toISOString();

    set({
      professionals: s.professionals.map((p) =>
        p.id === proId
          ? {
              ...p,
              verificationStatus: nextStatus,
              isSponsored: nextStatus === 'SUSPENDED' ? false : p.isSponsored,
              isAvailableNow: nextStatus === 'SUSPENDED' ? false : p.isAvailableNow,
            }
          : p
      ),
      users: s.users.map((u) =>
        u.id === pro.userId
          ? { ...u, isSuspended: nextStatus === 'SUSPENDED', suspensionReason: nextStatus === 'SUSPENDED' ? reason : undefined }
          : u
      ),
      notifications: [
        {
          id: `notif-${Date.now()}`,
          userId: pro.userId,
          eventType: `PRO_${action}`,
          title: `Statut dossier : ${nextStatus}`,
          body: reason || `Votre dossier professionnel a été mis à jour (${nextStatus}).`,
          entityId: proId,
          isRead: false,
          createdAt: now,
        },
        ...s.notifications,
      ],
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actorName: adminName,
          actorRole: 'SUPER_ADMIN',
          action: `PRO_${action}`,
          entityType: 'professional_profiles',
          entityId: pro.businessName,
          details: reason || `Statut passé à ${nextStatus}`,
          createdAt: now,
        },
        ...s.auditLogs,
      ],
    });
    persistFrom(get);
  },

  toggleClientSuspension: (userId, suspend, reason, adminName) => {
    const now = new Date().toISOString();
    set((s) => ({
      users: s.users.map((u) =>
        u.id === userId ? { ...u, isSuspended: suspend, suspensionReason: suspend ? reason : undefined } : u
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actorName: adminName,
          actorRole: 'SUPER_ADMIN',
          action: suspend ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
          entityType: 'profiles',
          entityId: userId,
          details: reason || (suspend ? 'Compte suspendu' : 'Compte réactivé'),
          createdAt: now,
        },
        ...s.auditLogs,
      ],
    }));
    persistFrom(get);
  },

  addCategory: (cat) => {
    set((s) => ({
      categories: [
        ...s.categories,
        {
          id: `cat-${Date.now()}`,
          name: cat.name,
          slug: cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description: cat.description,
          iconName: cat.iconName || 'Wrench',
          displayOrder: s.categories.length + 1,
          isActive: true,
          subcategories: cat.subcategories,
        },
      ],
    }));
    persistFrom(get);
  },

  toggleCategoryActive: (catId) => {
    set((s) => ({
      categories: s.categories.map((c) => (c.id === catId ? { ...c, isActive: !c.isActive } : c)),
    }));
    persistFrom(get);
  },

  addCityWithCommune: ({ cityName, lat, lng, communeName, neighborhoodName }) => {
    const cityId = `city-${Date.now()}`;
    const communeId = `com-${Date.now()}`;
    const citySlug = cityName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const comSlug = communeName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    set((s) => ({
      cities: [...s.cities, { id: cityId, name: cityName, slug: citySlug, lat, lng, isActive: true }],
      communes: [...s.communes, { id: communeId, cityId, name: communeName, slug: comSlug, lat, lng, isActive: true }],
      neighborhoods: neighborhoodName
        ? [
            ...s.neighborhoods,
            {
              id: `nb-${Date.now()}`,
              communeId,
              name: neighborhoodName,
              slug: neighborhoodName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
              lat,
              lng,
              isActive: true,
            },
          ]
        : s.neighborhoods,
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actorName: 'SuperAdmin',
          actorRole: 'SUPER_ADMIN',
          action: 'GEO_EXPANSION',
          entityType: 'cities',
          entityId: cityName,
          details: `Ajout ville ${cityName} et commune ${communeName}`,
          createdAt: new Date().toISOString(),
        },
        ...s.auditLogs,
      ],
    }));
    persistFrom(get);
  },

  updateBoostPlan: (planId, patch) => {
    set((s) => ({
      boostPlans: s.boostPlans.map((pl) => (pl.id === planId ? { ...pl, ...patch } : pl)),
    }));
    persistFrom(get);
  },

  createComplaint: ({ interventionId, subject, description }) => {
    const s = get();
    const user = s.users.find((u) => u.id === s.currentUserId);
    set({
      complaints: [
        {
          id: `cmp-${Date.now()}`,
          referenceCode: `REC-2026-${String(Math.floor(100 + Math.random() * 899))}`,
          interventionId,
          openedByName: user ? `${user.firstName} ${user.lastName}` : 'Utilisateur',
          subject,
          description,
          status: 'OPEN',
          createdAt: new Date().toISOString(),
        },
        ...s.complaints,
      ],
    });
    persistFrom(get);
  },

  resolveComplaint: (complaintId) => {
    set((s) => ({
      complaints: s.complaints.map((c) => (c.id === complaintId ? { ...c, status: 'RESOLVED' } : c)),
    }));
    persistFrom(get);
  },

  assignUserRole: (userId, role, adminName) => {
    set((s) => ({
      users: s.users.map((u) =>
        u.id === userId ? { ...u, roles: u.roles.includes(role) ? u.roles : [...u.roles, role] } : u
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actorName: adminName,
          actorRole: 'SUPER_ADMIN',
          action: 'ROLE_ASSIGNED',
          entityType: 'user_roles',
          entityId: userId,
          details: `Attribution rôle ${role}`,
          createdAt: new Date().toISOString(),
        },
        ...s.auditLogs,
      ],
    }));
    persistFrom(get);
  },

  markNotificationsRead: (userId) => {
    set((s) => ({
      notifications: s.notifications.map((n) => (n.userId === userId ? { ...n, isRead: true } : n)),
    }));
    persistFrom(get);
  },

  claimFirstRunAdmin: (email) => {
    set((s) => ({
      claimedAdminPasswordHash: `claimed:${email}:${Date.now()}`,
    }));
    persistFrom(get);
  },

  subscribeNewsletter: ({ email, audience, communeName }) => {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      return { ok: false, error: 'Veuillez saisir une adresse e-mail valide.' };
    }
    const s = get();
    if (s.newsletterSubscribers.some((sub) => sub.email === clean)) {
      return { ok: false, error: 'Cette adresse est déjà inscrite à la newsletter IvoirePro.' };
    }
    set({
      newsletterSubscribers: [
        {
          id: `nl-${Date.now()}`,
          email: clean,
          audience,
          communeName,
          createdAt: new Date().toISOString(),
        },
        ...s.newsletterSubscribers,
      ],
    });
    persistFrom(get);
    return { ok: true };
  },

  resetDemoWorkspace: () => {
    localStorage.removeItem(STORAGE_KEY);
    set({
      cities: INITIAL_CITIES,
      communes: INITIAL_COMMUNES,
      neighborhoods: INITIAL_NEIGHBORHOODS,
      categories: INITIAL_CATEGORIES,
      boostPlans: INITIAL_BOOST_PLANS,
      users: INITIAL_USERS,
      professionals: INITIAL_PROFESSIONALS,
      services: INITIAL_SERVICES,
      posts: INITIAL_POSTS,
      interventions: INITIAL_INTERVENTIONS,
      reviews: INITIAL_REVIEWS,
      boostOrders: INITIAL_BOOST_ORDERS,
      platformCashRecords: INITIAL_PLATFORM_CASH,
      complaints: INITIAL_COMPLAINTS,
      notifications: INITIAL_NOTIFICATIONS,
      auditLogs: INITIAL_AUDIT_LOGS,
      favoriteProIds: ['pro-1'],
      currentUserId: 'user-client-demo',
      newsletterSubscribers: [],
    });
  },
}));
