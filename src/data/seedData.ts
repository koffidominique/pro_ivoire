import type {
  AdminAuditLog,
  AppNotification,
  BoostOrder,
  BoostPlan,
  City,
  Commune,
  Complaint,
  Intervention,
  Neighborhood,
  PlatformCashRecord,
  ProfessionalPost,
  ProfessionalProfile,
  ProfessionalService,
  Review,
  ServiceCategory,
  UserProfile,
} from '../types/domain';

export const HERO_IMAGE = '/src/assets/images/hero_artisan_abidjan_1796080388399.jpg';
export const IMG_PLOMBERIE_ELEC = '/src/assets/images/cat_plomberie_electricite_1796080388503.jpg';
export const IMG_FROID_CLIM = '/src/assets/images/cat_froid_climatisation_1796080389179.jpg';
export const IMG_MECA_AUTO = '/src/assets/images/cat_mecanique_auto_1796080389084.jpg';
export const IMG_ARTISAN_PORTRAIT = '/src/assets/images/artisan_portrait_abidjan_1796080389872.jpg';

export const INITIAL_CITIES: City[] = [
  { id: 'city-abidjan', name: 'Abidjan', slug: 'abidjan', lat: 5.3600, lng: -4.0083, isActive: true },
  { id: 'city-yamoussoukro', name: 'Yamoussoukro', slug: 'yamoussoukro', lat: 6.8276, lng: -5.2893, isActive: true },
  { id: 'city-bouake', name: 'Bouaké', slug: 'bouake', lat: 7.6939, lng: -5.0303, isActive: true },
];

export const INITIAL_COMMUNES: Commune[] = [
  { id: 'com-cocody', cityId: 'city-abidjan', name: 'Cocody', slug: 'cocody', lat: 5.3544, lng: -3.9810, isActive: true },
  { id: 'com-plateau', cityId: 'city-abidjan', name: 'Plateau', slug: 'plateau', lat: 5.3236, lng: -4.0203, isActive: true },
  { id: 'com-marcory', cityId: 'city-abidjan', name: 'Marcory', slug: 'marcory', lat: 5.3025, lng: -3.9896, isActive: true },
  { id: 'com-yopougon', cityId: 'city-abidjan', name: 'Yopougon', slug: 'yopougon', lat: 5.3490, lng: -4.0757, isActive: true },
  { id: 'com-treichville', cityId: 'city-abidjan', name: 'Treichville', slug: 'treichville', lat: 5.2974, lng: -4.0046, isActive: true },
  { id: 'com-koumassi', cityId: 'city-abidjan', name: 'Koumassi', slug: 'koumassi', lat: 5.2921, lng: -3.9636, isActive: true },
  { id: 'com-port-bouet', cityId: 'city-abidjan', name: 'Port-Bouët', slug: 'port-bouet', lat: 5.2584, lng: -3.9301, isActive: true },
  { id: 'com-adjame', cityId: 'city-abidjan', name: 'Adjamé', slug: 'adjame', lat: 5.3574, lng: -4.0226, isActive: true },
  { id: 'com-abobo', cityId: 'city-abidjan', name: 'Abobo', slug: 'abobo', lat: 5.4209, lng: -4.0176, isActive: true },
  { id: 'com-attecoube', cityId: 'city-abidjan', name: 'Attécoubé', slug: 'attecoube', lat: 5.3358, lng: -4.0419, isActive: true },
  { id: 'com-bingerville', cityId: 'city-abidjan', name: 'Bingerville', slug: 'bingerville', lat: 5.3556, lng: -3.8913, isActive: true },
  { id: 'com-anyama', cityId: 'city-abidjan', name: 'Anyama', slug: 'anyama', lat: 5.4946, lng: -4.0517, isActive: true },
  { id: 'com-songon', cityId: 'city-abidjan', name: 'Songon', slug: 'songon', lat: 5.3186, lng: -4.2481, isActive: true },
];

export const INITIAL_NEIGHBORHOODS: Neighborhood[] = [
  { id: 'nb-riviera-palmeraie', communeId: 'com-cocody', name: 'Riviera Palmeraie', slug: 'riviera-palmeraie', lat: 5.3672, lng: -3.9522, isActive: true },
  { id: 'nb-angre-8e', communeId: 'com-cocody', name: 'Angré 8e Tranche', slug: 'angre-8e-tranche', lat: 5.3881, lng: -3.9885, isActive: true },
  { id: 'nb-2plateaux-vallon', communeId: 'com-cocody', name: 'Deux Plateaux Vallon', slug: 'deux-plateaux-vallon', lat: 5.3602, lng: -3.9978, isActive: true },
  { id: 'nb-zone-4c', communeId: 'com-marcory', name: 'Zone 4C', slug: 'zone-4c', lat: 5.2920, lng: -3.9781, isActive: true },
  { id: 'nb-bietry', communeId: 'com-marcory', name: 'Biétry', slug: 'bietry', lat: 5.2845, lng: -3.9675, isActive: true },
  { id: 'nb-niangon', communeId: 'com-yopougon', name: 'Niangon Sud', slug: 'niangon-sud', lat: 5.3281, lng: -4.0932, isActive: true },
  { id: 'nb-selmer', communeId: 'com-yopougon', name: 'Selmer', slug: 'selmer', lat: 5.3412, lng: -4.0691, isActive: true },
  { id: 'nb-plateau-centre', communeId: 'com-plateau', name: 'Cité Administrative', slug: 'cite-administrative', lat: 5.3301, lng: -4.0224, isActive: true },
  { id: 'nb-remblais', communeId: 'com-koumassi', name: 'Remblais', slug: 'remblais', lat: 5.2962, lng: -3.9540, isActive: true },
  { id: 'nb-abobo-baoule', communeId: 'com-abobo', name: 'Abobo Baoulé', slug: 'abobo-baoule', lat: 5.4255, lng: -4.0052, isActive: true },
];

export const INITIAL_CATEGORIES: ServiceCategory[] = [
  { id: 'cat-elec', name: 'Électricité', slug: 'electricite', description: 'Tableaux électriques, disjoncteurs, mise aux normes et dépannage', iconName: 'Zap', imageUrl: IMG_PLOMBERIE_ELEC, displayOrder: 1, isActive: true, subcategories: ['Tableau électrique', 'Câblage bâtiment', 'Inverseur groupe'] },
  { id: 'cat-plomb', name: 'Plomberie', slug: 'plomberie', description: 'Fuites, débouchage, sanitaires, chauffe-eau et tuyauterie', iconName: 'Droplets', imageUrl: IMG_PLOMBERIE_ELEC, displayOrder: 2, isActive: true, subcategories: ['Recherche de fuite', 'Débouchage canalisation', 'Chauffe-eau & sanitaires'] },
  { id: 'cat-froid', name: 'Froid et climatisation', slug: 'froid-climatisation', description: 'Entretien split, recharge gaz, installation et réparation', iconName: 'Snowflake', imageUrl: IMG_FROID_CLIM, displayOrder: 3, isActive: true, subcategories: ['Entretien split', 'Recharge gaz R410/R32', 'Installation neuve'] },
  { id: 'cat-meca-auto', name: 'Mécanique automobile', slug: 'mecanique-auto', description: 'Diagnostic électronique, vidange, freinage et dépannage', iconName: 'Car', imageUrl: IMG_MECA_AUTO, displayOrder: 4, isActive: true, subcategories: ['Diagnostic valise', 'Freinage & suspension', 'Vidange & entretien'] },
  { id: 'cat-meca-moto', name: 'Mécanique moto', slug: 'mecanique-moto', description: 'Révision moteur, freins et dépannage deux-roues', iconName: 'Bike', displayOrder: 5, isActive: true, subcategories: ['Révision complète', 'Électricité moto'] },
  { id: 'cat-menuiserie', name: 'Menuiserie', slug: 'menuiserie', description: 'Portes, placards, meubles bois et aluminium', iconName: 'Hammer', displayOrder: 6, isActive: true, subcategories: ['Bois massif', 'Menuiserie aluminium'] },
  { id: 'cat-serrurerie', name: 'Serrurerie', slug: 'serrurerie', description: 'Ouverture de porte, serrures haute sécurité et blindage', iconName: 'KeyRound', displayOrder: 7, isActive: true, subcategories: ['Ouverture urgence', 'Changement cylindre'] },
  { id: 'cat-maconnerie', name: 'Maçonnerie', slug: 'maconnerie', description: 'Rénovation, dalles, étanchéité et gros œuvre', iconName: 'BrickWall', displayOrder: 8, isActive: true, subcategories: ['Étanchéité toiture', 'Rénovation mur'] },
  { id: 'cat-peinture', name: 'Peinture', slug: 'peinture', description: 'Peinture intérieure, façade et enduits décoratifs', iconName: 'Paintbrush', displayOrder: 9, isActive: true, subcategories: ['Peinture intérieure', 'Ravalement façade'] },
  { id: 'cat-carrelage', name: 'Carrelage', slug: 'carrelage', description: 'Pose de grès cérame, faïence et finitions', iconName: 'Grid2x2', displayOrder: 10, isActive: true, subcategories: ['Sol grand format', "Faïence salle d'eau"] },
  { id: 'cat-electro', name: 'Réparation électroménager', slug: 'reparation-electromenager', description: 'Réfrigérateurs, lave-linge, fours et congélateurs', iconName: 'Tv', displayOrder: 11, isActive: true, subcategories: ['Froid ménager', 'Lave-linge'] },
  { id: 'cat-info', name: 'Informatique', slug: 'informatique', description: "Dépannage PC, Wi-Fi d'entreprise et sauvegarde", iconName: 'Laptop', displayOrder: 12, isActive: true, subcategories: ['Maintenance PC/Mac', 'Réseau Wi-Fi'] },
  { id: 'cat-tel', name: 'Téléphonie', slug: 'telephonie', description: "Remplacement d'écran, batterie et connecteur", iconName: 'Smartphone', displayOrder: 13, isActive: true, subcategories: ['Écrans & vitres', 'Batteries'] },
  { id: 'cat-cameras', name: 'Installation de caméras', slug: 'installation-cameras', description: 'Vidéosurveillance CCTV, NVR et accès mobile', iconName: 'Cctv', displayOrder: 14, isActive: true, subcategories: ['Caméras IP', 'Interphone vidéo'] },
  { id: 'cat-solaire', name: 'Installation solaire', slug: 'installation-solaire', description: 'Panneaux solaires, onduleurs hybrides et batteries', iconName: 'Sun', displayOrder: 15, isActive: true, subcategories: ['Kit autonome', 'Onduleur hybride'] },
  { id: 'cat-nettoyage', name: 'Nettoyage', slug: 'nettoyage', description: 'Nettoyage approfondi, fin de chantier et bureaux', iconName: 'Sparkles', displayOrder: 16, isActive: true, subcategories: ['Fin de chantier', 'Bureaux & villas'] },
  { id: 'cat-jardin', name: 'Jardinage', slug: 'jardinage', description: 'Tonte, élagage et entretien paysager', iconName: 'Trees', displayOrder: 17, isActive: true, subcategories: ['Entretien pelouse', 'Élagage'] },
  { id: 'cat-demenagement', name: 'Déménagement', slug: 'demenagement', description: 'Emballage, transport et manutention Abidjan', iconName: 'Truck', displayOrder: 18, isActive: true, subcategories: ['Appartement', 'Bureaux'] },
];

export const INITIAL_BOOST_PLANS: BoostPlan[] = [
  {
    id: 'plan-local',
    code: 'BOOST_LOCAL',
    name: 'Boost Local',
    description: "Priorité d'affichage dans votre commune principale pendant 7 jours.",
    priceXof: 5000,
    durationDays: 7,
    maxZones: 1,
    visibilityRank: 1,
    features: ['Mention Sponsorisé claire', '1 commune couverte', 'Suivi des vues'],
    isActive: true,
  },
  {
    id: 'plan-premium',
    code: 'BOOST_PREMIUM',
    name: 'Boost Premium',
    description: "Visibilité renforcée sur 3 communes d'Abidjan pendant 14 jours.",
    priceXof: 12000,
    durationDays: 14,
    maxZones: 3,
    visibilityRank: 2,
    features: ['Mention Sponsorisé claire', "Jusqu'à 3 communes", 'Mise en avant fiche service'],
    isActive: true,
  },
  {
    id: 'plan-excellence',
    code: 'BOOST_EXCELLENCE',
    name: 'Boost Excellence',
    description: 'Couverture élargie à toute la ville pendant 30 jours pour équipes établies.',
    priceXof: 25000,
    durationDays: 30,
    maxZones: 10,
    visibilityRank: 3,
    features: ['Mention Sponsorisé claire', 'Toutes communes de la ville', 'Priorité maximale'],
    isActive: true,
  },
];

export const INITIAL_USERS: UserProfile[] = [];

const defaultWeekSlots = [
  { dayOfWeek: 1, label: 'Lundi', startTime: '07:30', endTime: '18:30', isActive: true },
  { dayOfWeek: 2, label: 'Mardi', startTime: '07:30', endTime: '18:30', isActive: true },
  { dayOfWeek: 3, label: 'Mercredi', startTime: '07:30', endTime: '18:30', isActive: true },
  { dayOfWeek: 4, label: 'Jeudi', startTime: '07:30', endTime: '18:30', isActive: true },
  { dayOfWeek: 5, label: 'Vendredi', startTime: '07:30', endTime: '18:30', isActive: true },
  { dayOfWeek: 6, label: 'Samedi', startTime: '08:00', endTime: '15:00', isActive: true },
  { dayOfWeek: 0, label: 'Dimanche', startTime: '09:00', endTime: '13:00', isActive: false },
];

export const INITIAL_PROFESSIONALS: ProfessionalProfile[] = [];

export const INITIAL_SERVICES: ProfessionalService[] = [];

export const INITIAL_POSTS: ProfessionalPost[] = [];

export const INITIAL_REVIEWS: Review[] = [];

export const INITIAL_INTERVENTIONS: Intervention[] = [];

export const INITIAL_BOOST_ORDERS: BoostOrder[] = [];

export const INITIAL_PLATFORM_CASH: PlatformCashRecord[] = [];

export const INITIAL_COMPLAINTS: Complaint[] = [];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [];

export const INITIAL_AUDIT_LOGS: AdminAuditLog[] = [];
