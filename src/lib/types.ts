// FOYER QUEST — Modèle de données local (aucune base de données).
// Toutes les entités sont persistées dans localStorage via src/lib/store.ts.

export type ID = string;
export type Role = 'parent' | 'child' | 'educator';

export interface AvatarConfig {
  skin: number;
  hair: number;
  hairColor: number;
  eyes: number;
  mouth: number;
  extra: number;
  bg: number;
  photo?: string; // image importée, réduite (data URL JPEG)
}

export type NotificationType =
  | 'new_mission'
  | 'mission_done'
  | 'mission_reserved'
  | 'validation_needed'
  | 'mission_decision'
  | 'xp'
  | 'level_up'
  | 'reward_request'
  | 'reward_decision'
  | 'reminder'
  | 'system';

export interface NotificationPrefs {
  inApp: boolean;
  push: boolean;
  types: Record<NotificationType, { inApp: boolean; push: boolean }>;
}

export interface Membership {
  salonId: ID;
  role: Role;
}

export interface Account {
  id: ID;
  firstName: string;
  email: string;
  passwordHash: string;
  role: Role;
  avatar?: AvatarConfig;
  childId?: ID;
  memberships: Membership[];
  activeSalonId?: ID;
  prefs: NotificationPrefs;
  createdAt: string;
  demo?: boolean;
}

export interface Invite {
  changedAt?: string;
  code: string;
  role: Role;
}

export interface ReminderSettings {
  enabled: boolean;
  morning: string;
  afternoon: string;
  evening: string;
}

export interface HouseRule { id: ID; text: string; missionIds: ID[] }
export interface SalonSettings {
  houseRules?: HouseRule[];
  categories?: string[];
  leaderboard: boolean;
  leaderboardPeriod: 'week' | 'month' | 'all';
  reminders: ReminderSettings;
  defaultValidation: ValidationMode;
  tempRule?: { message: string; until: string; xp: number; daily: number; pause: boolean; check: boolean };
  challenge?: { title: string; reward: string; target: number; start: string };
}

export interface Salon {
  id: ID;
  name: string;
  invites: Invite[];
  settings: SalonSettings;
  createdAt: string;
  createdBy: ID;
}

export interface EducatorPermissions {
  createMissions: boolean;
  editMissions: boolean;
  deleteMissions: boolean;
  validateMissions: boolean;
  manageRewards: boolean;
  viewChildren: boolean;
  manageChildren: boolean;
  sendNotifications: boolean;
}

export interface EducatorAccess {
  id: ID;
  salonId: ID;
  accountId: ID;
  permissions: EducatorPermissions;
  expiresAt?: string;
  createdAt: string;
  invitedBy: ID;
}

export interface ChildRestrictions {
  maxDailyMissions: number; // 0 = illimité
  canBuyRewards: boolean;
  maxRewardPrice: number; // 0 = illimité
  hiddenCategories: MissionCategory[];
  canSeeLeaderboard: boolean;
}

export interface Child {
  id: ID;
  salonId: ID;
  accountId?: ID;
  firstName: string;
  avatar: AvatarConfig;
  xpTotal: number; // XP cumulés à vie (détermine le niveau)
  xpBalance: number; // XP disponibles à dépenser
  restrictions: ChildRestrictions;
  earnedBadges?: Record<ID, string>; // badge -> date d'obtention (définitif)
  createdAt: string;
}

export type MissionCategory = string;

export type Slot = 'matin' | 'midi' | 'gouter' | 'soir';
export const SLOTS: Record<Slot, string> = { matin: '🌅 Matin', midi: '☀️ Midi', gouter: '🍪 Goûter', soir: '🌙 Soir' };

export type Difficulty = 1 | 2 | 3;
export type Frequency = 'once' | 'daily' | 'weekly' | 'monthly';
export type AssignMode = 'first_come' | 'limited' | 'auto' | 'direct';
export type ValidationMode = 'auto' | 'parent';

export type SlotConfig = Partial<Record<Slot, { places?: number; xp?: number }>>;
export const slotXp = (m: { mandatory?: boolean; xp: number; slotConfig?: SlotConfig }, slot?: Slot): number => m.mandatory ? 0 : (slot && m.slotConfig?.[slot]?.xp) || m.xp;

export interface Mission {
  mandatory?: boolean; // obligation : aucun XP
  slots?: Slot[];
  slotConfig?: SlotConfig; // réglages par créneau ; absent = valeurs de la mission
  id: ID;
  salonId: ID;
  title: string;
  description: string;
  illustration: string;
  category: MissionCategory;
  difficulty: Difficulty;
  xp: number;
  durationMinutes: number;
  startDate: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD (missions ponctuelles)
  frequency: Frequency;
  mode: AssignMode;
  maxParticipants: number;
  assignedChildIds: ID[];
  validation: ValidationMode;
  createdAt: string;
  createdBy: ID;
  archived?: boolean;
}

export type ProgressStatus = 'reserved' | 'pending' | 'to_correct' | 'validated' | 'refused';

export interface MissionProgress {
  slot?: Slot;
  id: ID;
  missionId: ID;
  salonId: ID;
  childId: ID;
  occurrence: string;
  status: ProgressStatus;
  assignedBy: 'self' | 'parent' | 'auto';
  reservedAt: string;
  completedAt?: string;
  validatedAt?: string;
  validatedBy?: ID;
  comment?: string;
  childNote?: string;
  xpAwarded: boolean;
  history: { at: string; label: string }[];
}

export interface Reward {
  id: ID;
  salonId: ID;
  name: string;
  illustration: string;
  description: string;
  price: number;
  quantity: number; // -1 = illimité
  conditions: string;
  allowedChildIds: ID[];
  validation: ValidationMode;
  createdAt: string;
}

export type PurchaseStatus = 'pending' | 'accepted' | 'refused';

export interface Purchase {
  id: ID;
  salonId: ID;
  rewardId: ID;
  childId: ID;
  price: number;
  status: PurchaseStatus;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: ID;
  comment?: string;
}

export type XpKind = 'mission' | 'reward' | 'bonus' | 'adjustment';

export interface XpEntry {
  id: ID;
  salonId: ID;
  childId: ID;
  amount: number;
  kind: XpKind;
  label: string;
  refKey?: string; // clé d'unicité : empêche la double distribution d'XP
  createdAt: string;
}

export interface NotificationTargets {
  accountIds?: ID[];
  childIds?: ID[];
  roles?: Role[];
}

export interface AppNotification {
  id: ID;
  salonId?: ID;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  createdAt: string;
  targets: NotificationTargets;
  readBy: ID[];
}

export type BadgeMetric =
  | 'xp_total'
  | 'level'
  | 'missions_done'
  | 'missions_ontime'
  | 'streak_days'
  | 'categories'
  | 'rewards_earned'
  | 'xp_week'
  | 'xp_month';

export interface CustomBadge {
  id: ID;
  salonId: ID;
  name: string;
  description: string;
  illustration: string;
  metric: BadgeMetric;
  threshold: number;
  createdAt: string;
  createdBy: ID;
}

export interface Session {
  accountId: ID;
  role: Role;
  salonId: ID;
  childId?: ID;
}

export interface AppState {
  version: number;
  introSeen: boolean;
  onboardingSeen: boolean;
  accounts: Account[];
  salons: Salon[];
  children: Child[];
  missions: Mission[];
  progress: MissionProgress[];
  rewards: Reward[];
  badges: CustomBadge[];
  purchases: Purchase[];
  xpLedger: XpEntry[];
  notifications: AppNotification[];
  educatorAccess: EducatorAccess[];
  session: Session | null;
  ui: {
    demoPush: boolean;
    lastReminderKey?: string;
    lastDeadlineKey?: string;
    lastAutoRun?: string;
  };
  meta: {
    createdAt: string;
    updatedAt: string;
  };
}

export const SCHEMA_VERSION = 2;

export const BADGE_METRIC_LABELS: Record<BadgeMetric, string> = {
  xp_total: 'XP cumulés',
  level: 'Niveau atteint',
  missions_done: 'Missions validées',
  missions_ontime: 'Missions dans les temps',
  streak_days: 'Jours actifs de suite',
  categories: 'Catégories explorées',
  rewards_earned: 'Récompenses obtenues',
  xp_week: 'XP gagnés cette semaine',
  xp_month: 'XP gagnés ce mois-ci',
};

export const BADGE_METRIC_HINTS: Record<BadgeMetric, string> = {
  xp_total: 'Se débloque quand le total d’XP de l’enfant atteint le palier.',
  level: 'Se débloque quand l’enfant atteint ce niveau.',
  missions_done: 'Se débloque après ce nombre de missions validées.',
  missions_ontime: 'Se débloque après ce nombre de missions terminées dans les temps.',
  streak_days: 'Se débloque après ce nombre de jours actifs consécutifs.',
  categories: 'Se débloque après des missions dans ce nombre de catégories.',
  rewards_earned: 'Se débloque après ce nombre de récompenses obtenues.',
  xp_week: 'Se débloque avec ce total d’XP gagnés sur la semaine en cours.',
  xp_month: 'Se débloque avec ce total d’XP gagnés sur le mois en cours.',
};

export const CATEGORY_LABELS: Record<MissionCategory, string> = {
  chambre: 'Chambre',
  cuisine: 'Cuisine',
  maison: 'Maison',
  jardin: 'Jardin',
  ecole: 'École',
  animaux: 'Animaux',
  sport: 'Sport',
  famille: 'Famille',
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  1: 'Facile',
  2: 'Moyen',
  3: 'Difficile',
};

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  once: 'Ponctuelle',
  daily: 'Quotidienne',
  weekly: 'Hebdomadaire',
  monthly: 'Mensuelle',
};

export const MODE_LABELS: Record<AssignMode, string> = {
  first_come: 'Premier arrivé, premier servi',
  limited: 'Places limitées',
  auto: 'Attribution automatique',
  direct: 'Attribution directe',
};

export const VALIDATION_LABELS: Record<ValidationMode, string> = {
  auto: 'Validation automatique',
  parent: 'Validation parentale',
};

export const ROLE_LABELS: Record<Role, string> = {
  parent: 'Parent',
  child: 'Enfant',
  educator: 'Éducateur',
};

export const NOTIFICATION_LABELS: Record<NotificationType, string> = {
  new_mission: 'Nouvelle mission',
  mission_done: 'Mission terminée',
  mission_reserved: 'Mission réservée',
  validation_needed: 'Validation nécessaire',
  mission_decision: 'Mission acceptée ou refusée',
  xp: 'XP reçus',
  level_up: 'Niveau débloqué',
  reward_request: 'Récompense demandée',
  reward_decision: 'Récompense acceptée ou refusée',
  reminder: 'Rappels',
  system: 'Informations du foyer',
};

export function defaultNotificationPrefs(): NotificationPrefs {
  const types = {} as Record<NotificationType, { inApp: boolean; push: boolean }>;
  (Object.keys(NOTIFICATION_LABELS) as NotificationType[]).forEach((t) => {
    types[t] = { inApp: true, push: t !== 'system' && t !== 'mission_reserved' };
  });
  return { inApp: true, push: true, types };
}

export function defaultEducatorPermissions(): EducatorPermissions {
  return {
    createMissions: true,
    editMissions: false,
    deleteMissions: false,
    validateMissions: true,
    manageRewards: false,
    viewChildren: true,
    manageChildren: false,
    sendNotifications: true,
  };
}

export function defaultRestrictions(): ChildRestrictions {
  return {
    maxDailyMissions: 0,
    canBuyRewards: true,
    maxRewardPrice: 0,
    hiddenCategories: [],
    canSeeLeaderboard: true,
  };
}

export const categoryLabel = (c: string) => CATEGORY_LABELS[c] ?? c;
export const categoriesOf = (salon?: Salon | null) => salon?.settings.categories ?? Object.keys(CATEGORY_LABELS);
