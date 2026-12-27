// Foyer de démonstration : Sophie (administratrice), Lucas (niveau 8), Emma (niveau 6),
// Noah (niveau 4) et Camille (éducatrice). Les données sont générées relativement
// à la date du jour pour que chaque salon soit immédiatement vivant.
import {
  AppState,
  Account,
  AvatarConfig,
  Child,
  Mission,
  MissionProgress,
  NotificationPrefs,
  Reward,
  Salon,
  SCHEMA_VERSION,
  XpEntry,
  defaultNotificationPrefs,
  defaultRestrictions,
  AppNotification,
  Purchase,
  EducatorAccess,
  defaultEducatorPermissions,
} from './types';
import { hashPassword, toDateKey, isoWeekKey, seededRandom, occurrenceKeyFor } from './utils';
import { levelFromXp, xpForLevel } from './levels';

export const DEMO_PASSWORD = 'demo1234';
export const DEMO_SALON_ID = 'salon-martin';
export const DEMO_CHILD_CODES = ['MARTIN-ENF', 'VACANCES-ENF'];

const AVATARS: Record<string, AvatarConfig> = {
  sophie: { skin: 1, hair: 4, hairColor: 3, eyes: 0, mouth: 1, extra: 0, bg: 0 },
  camille: { skin: 3, hair: 1, hairColor: 1, eyes: 1, mouth: 1, extra: 1, bg: 3 },
  lucas: { skin: 1, hair: 2, hairColor: 2, eyes: 0, mouth: 1, extra: 0, bg: 1 },
  emma: { skin: 0, hair: 4, hairColor: 4, eyes: 1, mouth: 2, extra: 0, bg: 4 },
  noah: { skin: 2, hair: 3, hairColor: 0, eyes: 2, mouth: 0, extra: 1, bg: 2 },
  leo: { skin: 4, hair: 0, hairColor: 1, eyes: 1, mouth: 0, extra: 3, bg: 5 },
};

function at(dayOffset: number, hour: number, minute = 0): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hour, minute);
  return d.toISOString();
}

function minutesAgo(min: number): string {
  return new Date(Date.now() - min * 60000).toISOString();
}

function prefs(overrides: Partial<NotificationPrefs> = {}): NotificationPrefs {
  return { ...defaultNotificationPrefs(), ...overrides };
}

export function buildDemoState(): AppState {
  const today = toDateKey();
  const pw = hashPassword(DEMO_PASSWORD);
  const createdAt = at(-60, 9);

  const accounts: Account[] = [
    {
      id: 'acc-sophie',
      firstName: 'Sophie',
      email: 'sophie@foyer-quest.fr',
      passwordHash: pw,
      role: 'parent',
      avatar: AVATARS.sophie,
      memberships: [
        { salonId: 'salon-martin', role: 'parent' },
        { salonId: 'salon-vacances', role: 'parent' },
      ],
      activeSalonId: 'salon-martin',
      prefs: prefs(),
      createdAt,
      demo: true,
    },
    {
      id: 'acc-camille',
      firstName: 'Camille',
      email: 'camille@foyer-quest.fr',
      passwordHash: pw,
      role: 'educator',
      avatar: AVATARS.camille,
      memberships: [{ salonId: 'salon-martin', role: 'educator' }],
      activeSalonId: 'salon-martin',
      prefs: prefs(),
      createdAt,
      demo: true,
    },
    {
      id: 'acc-lucas',
      firstName: 'Lucas',
      email: 'lucas@enfant.foyer-quest',
      passwordHash: '',
      role: 'child',
      avatar: AVATARS.lucas,
      childId: 'ch-lucas',
      memberships: [{ salonId: 'salon-martin', role: 'child' }],
      activeSalonId: 'salon-martin',
      prefs: prefs(),
      createdAt,
      demo: true,
    },
    {
      id: 'acc-emma',
      firstName: 'Emma',
      email: 'emma@enfant.foyer-quest',
      passwordHash: '',
      role: 'child',
      avatar: AVATARS.emma,
      childId: 'ch-emma',
      memberships: [{ salonId: 'salon-martin', role: 'child' }],
      activeSalonId: 'salon-martin',
      prefs: prefs(),
      createdAt,
      demo: true,
    },
    {
      id: 'acc-noah',
      firstName: 'Noah',
      email: 'noah@enfant.foyer-quest',
      passwordHash: '',
      role: 'child',
      avatar: AVATARS.noah,
      childId: 'ch-noah',
      memberships: [{ salonId: 'salon-martin', role: 'child' }],
      activeSalonId: 'salon-martin',
      prefs: prefs(),
      createdAt,
      demo: true,
    },
  ];

  const salons: Salon[] = [
    {
      id: 'salon-martin',
      name: 'Foyer Martin',
      invites: [
        { code: 'MARTIN-ENF', role: 'child' },
        { code: 'MARTIN-EDU', role: 'educator' },
        { code: 'MARTIN-PAR', role: 'parent' },
      ],
      settings: {
        leaderboard: true,
        leaderboardPeriod: 'week',
        reminders: { enabled: true, morning: '07:30', afternoon: '16:30', evening: '19:00' },
        defaultValidation: 'parent',
      },
      createdAt,
      createdBy: 'acc-sophie',
    },
    {
      id: 'salon-vacances',
      name: 'Maison de vacances',
      invites: [
        { code: 'VACANCES-ENF', role: 'child' },
        { code: 'VACANCES-EDU', role: 'educator' },
        { code: 'VACANCES-PAR', role: 'parent' },
      ],
      settings: {
        leaderboard: false,
        leaderboardPeriod: 'week',
        reminders: { enabled: false, morning: '08:00', afternoon: '16:00', evening: '19:30' },
        defaultValidation: 'auto',
      },
      createdAt: at(-30, 10),
      createdBy: 'acc-sophie',
    },
  ];

  const children: Child[] = [
    {
      id: 'ch-lucas',
      salonId: 'salon-martin',
      accountId: 'acc-lucas',
      firstName: 'Lucas',
      avatar: AVATARS.lucas,
      xpTotal: 0,
      xpBalance: 0,
      restrictions: defaultRestrictions(),
      createdAt,
    },
    {
      id: 'ch-emma',
      salonId: 'salon-martin',
      accountId: 'acc-emma',
      firstName: 'Emma',
      avatar: AVATARS.emma,
      xpTotal: 0,
      xpBalance: 0,
      restrictions: { ...defaultRestrictions(), maxDailyMissions: 4 },
      createdAt,
    },
    {
      id: 'ch-noah',
      salonId: 'salon-martin',
      accountId: 'acc-noah',
      firstName: 'Noah',
      avatar: AVATARS.noah,
      xpTotal: 0,
      xpBalance: 0,
      restrictions: { ...defaultRestrictions(), maxRewardPrice: 300, hiddenCategories: ['animaux'] },
      createdAt,
    },
    {
      id: 'ch-leo',
      salonId: 'salon-vacances',
      firstName: 'Léo',
      avatar: AVATARS.leo,
      xpTotal: 0,
      xpBalance: 0,
      restrictions: defaultRestrictions(),
      createdAt: at(-30, 10),
    },
  ];

  type Mk = (
    id: string,
    title: string,
    description: string,
    illustration: string,
    category: Mission['category'],
    difficulty: Mission['difficulty'],
    xp: number,
    durationMinutes: number,
    frequency: Mission['frequency'],
    mode: Mission['mode'],
    maxParticipants: number,
    validation: Mission['validation'],
    extra?: Partial<Mission>,
  ) => Mission;

  const mk: Mk = (id, title, description, illustration, category, difficulty, xp, durationMinutes, frequency, mode, maxParticipants, validation, extra) => ({
    id,
    salonId: 'salon-martin',
    title,
    description,
    illustration,
    category,
    difficulty,
    xp,
    durationMinutes,
    startDate: toDateKey(new Date(Date.now() - 21 * 86400000)),
    frequency,
    mode,
    maxParticipants,
    assignedChildIds: [],
    validation,
    createdAt,
    createdBy: 'acc-sophie',
    ...extra,
  });

  const missions: Mission[] = [
    mk('m-room', 'Ranger ma chambre', 'Lit fait, jouets et vêtements rangés, sol dégagé.', 'bed', 'chambre', 1, 40, 15, 'daily', 'first_come', 1, 'auto'),
    mk('m-table', 'Mettre la table', 'Assiettes, verres et couverts pour toute la famille.', 'table', 'cuisine', 1, 30, 10, 'daily', 'limited', 2, 'auto'),
    mk('m-dishes', 'Laver la vaisselle', 'Vaisselle propre et essuyée, évier vide.', 'dishes', 'cuisine', 2, 60, 20, 'daily', 'first_come', 1, 'parent'),
    mk('m-dog', 'Sortir le chien', 'Une belle promenade de 20 minutes avec Nougat.', 'dog', 'animaux', 2, 50, 20, 'daily', 'first_come', 1, 'parent'),
    mk('m-homework', 'Faire mes devoirs', 'Tous les exercices du cahier de textes, sans exception.', 'book', 'ecole', 2, 70, 30, 'daily', 'direct', 3, 'auto', {
      assignedChildIds: ['ch-lucas', 'ch-emma', 'ch-noah'],
    }),
    mk('m-sport', 'Préparer mon sac de sport', 'Tenue propre, gourde remplie, baskets dans le sac.', 'bag', 'sport', 1, 25, 5, 'daily', 'direct', 2, 'auto', {
      assignedChildIds: ['ch-lucas', 'ch-emma'],
    }),
    mk('m-trash', 'Jeter le tri sélectif', 'Descendre les sacs de tri et remplacer le sac de la poubelle jaune.', 'trash', 'maison', 1, 45, 10, 'weekly', 'auto', 1, 'auto'),
    mk('m-plants', 'Arroser les plantes', 'Un petit verre d’eau pour chaque plante du espace.', 'plant', 'jardin', 1, 35, 10, 'weekly', 'limited', 2, 'parent'),
    mk('m-cooking', 'Aider à la cuisine', 'Éplucher, couper et préparer le repas avec un adulte.', 'cooking', 'cuisine', 3, 80, 45, 'weekly', 'first_come', 1, 'parent'),
    mk('m-garage', 'Ranger le garage', 'Trier les cartons, balayer et remettre les outils en place.', 'broom', 'maison', 3, 150, 60, 'monthly', 'limited', 3, 'parent'),
    mk('m-kennel', 'Nettoyer la niche', 'Enlever la paille, brosser et remettre une couverture propre.', 'dog', 'animaux', 3, 120, 40, 'once', 'auto', 1, 'parent', {
      dueDate: toDateKey(new Date(Date.now() + 3 * 86400000)),
    }),
    mk('m-gran', 'Appeler mamie', 'Un petit coup de fil de 10 minutes pour prendre des nouvelles.', 'phone', 'famille', 1, 60, 15, 'once', 'direct', 3, 'parent', {
      assignedChildIds: ['ch-lucas', 'ch-emma', 'ch-noah'],
      dueDate: toDateKey(new Date(Date.now() + 5 * 86400000)),
    }),
    // Maison de vacances
    {
      id: 'm-vac-bags',
      salonId: 'salon-vacances',
      title: 'Préparer ma valise',
      description: 'Vêtements, maillot de bain et doudou dans la valise.',
      illustration: 'bag',
      category: 'chambre',
      difficulty: 1,
      xp: 40,
      durationMinutes: 20,
      startDate: today,
      frequency: 'once',
      mode: 'first_come',
      maxParticipants: 1,
      assignedChildIds: [],
      validation: 'auto',
      createdAt: at(-10, 10),
      createdBy: 'acc-sophie',
      dueDate: toDateKey(new Date(Date.now() + 7 * 86400000)),
    },
    {
      id: 'm-vac-sand',
      salonId: 'salon-vacances',
      title: 'Ramasser les jouets de plage',
      description: 'Seaux, pelles et ballons remis dans le sac.',
      illustration: 'broom',
      category: 'jardin',
      difficulty: 1,
      xp: 30,
      durationMinutes: 10,
      startDate: today,
      frequency: 'daily',
      mode: 'limited',
      maxParticipants: 2,
      assignedChildIds: [],
      validation: 'auto',
      createdAt: at(-10, 10),
      createdBy: 'acc-sophie',
    },
  ];

  const rewards: Reward[] = [
    { id: 'r-cinema', salonId: 'salon-martin', name: 'Soirée cinéma', illustration: 'movie', description: 'Un film au choix avec pop-corn maison.', price: 400, quantity: 2, conditions: 'À choisir ensemble le week-end.', allowedChildIds: [], validation: 'parent', createdAt },
    { id: 'r-icecream', salonId: 'salon-martin', name: 'Glace au chocolat', illustration: 'icecream', description: 'Une belle glace après le dîner.', price: 150, quantity: 5, conditions: 'Pas plus d’une fois par semaine.', allowedChildIds: [], validation: 'auto', createdAt },
    { id: 'r-games', salonId: 'salon-martin', name: '30 min de jeu vidéo', illustration: 'gamepad', description: 'Une demi-heure de jeu sur la console.', price: 120, quantity: -1, conditions: 'Après avoir terminé ses missions du jour.', allowedChildIds: [], validation: 'auto', createdAt },
    { id: 'r-park', salonId: 'salon-martin', name: 'Sortie au parc', illustration: 'park', description: 'Une après-midi au parc avec un copain.', price: 200, quantity: 3, conditions: 'Selon la météo.', allowedChildIds: [], validation: 'parent', createdAt },
    { id: 'r-book', salonId: 'salon-martin', name: 'Nouveau livre', illustration: 'book', description: 'Un livre au choix à la librairie.', price: 300, quantity: 4, conditions: '', allowedChildIds: [], validation: 'parent', createdAt },
    { id: 'r-money', salonId: 'salon-martin', name: 'Argent de poche 5 €', illustration: 'coin', description: 'Cinq euros pour la tirelire.', price: 350, quantity: -1, conditions: 'Versé le dimanche.', allowedChildIds: ['ch-lucas', 'ch-emma'], validation: 'parent', createdAt },
    { id: 'r-sleepover', salonId: 'salon-martin', name: 'Soirée pyjama', illustration: 'moon', description: 'Une nuit chez un ami.', price: 600, quantity: 1, conditions: 'Avec l’accord des parents de l’ami.', allowedChildIds: [], validation: 'parent', createdAt },
    { id: 'r-meal', salonId: 'salon-martin', name: 'Je choisis le repas', illustration: 'pizza', description: 'Le menu du dîner, c’est moi qui décide.', price: 180, quantity: -1, conditions: 'Un repas équilibré.', allowedChildIds: [], validation: 'auto', createdAt },
    { id: 'r-breakfast', salonId: 'salon-martin', name: 'Petit-déjeuner au lit', illustration: 'breakfast', description: 'Tartines et jus d’orange servis au lit.', price: 250, quantity: 2, conditions: 'Le dimanche matin.', allowedChildIds: [], validation: 'parent', createdAt },
    { id: 'r-vac', salonId: 'salon-vacances', name: 'Crêpes party', illustration: 'pizza', description: 'Une tournée de crêpes pour toute la maison.', price: 100, quantity: 3, conditions: '', allowedChildIds: [], validation: 'auto', createdAt: at(-10, 10) },
  ];

  const progress: MissionProgress[] = [];
  const ledger: XpEntry[] = [];
  const missionById = (id: string) => missions.find((m) => m.id === id)!;

  const addDone = (childId: string, missionId: string, when: string, assignedBy: MissionProgress['assignedBy'] = 'self', withXp = true) => {
    const m = missionById(missionId);
    const id = `p-${childId}-${missionId}-${when.slice(0, 10)}-${progress.length}`;
    progress.push({
      id,
      missionId,
      salonId: m.salonId,
      childId,
      occurrence: occurrenceKeyFor(m.frequency, new Date(when)),
      status: 'validated',
      assignedBy,
      reservedAt: when,
      completedAt: when,
      validatedAt: when,
      validatedBy: 'acc-sophie',
      xpAwarded: withXp,
      history: [
        { at: when, label: 'Mission réservée' },
        { at: when, label: 'Mission terminée' },
        { at: when, label: 'Mission validée' },
      ],
    });
    if (withXp) {
      ledger.push({ id: `x-${id}`, salonId: m.salonId, childId, amount: m.xp, kind: 'mission', label: m.title, refKey: `progress:${id}`, createdAt: when });
    }
  };

  // Historique des trois dernières semaines.
  const rand = seededRandom(20260315);
  const pool = ['m-room', 'm-table', 'm-dishes', 'm-dog', 'm-homework', 'm-sport'];
  const perDay: Record<string, number> = { 'ch-lucas': 3, 'ch-emma': 2, 'ch-noah': 2 };
  const kids = ['ch-lucas', 'ch-emma', 'ch-noah'];
  for (let day = 21; day >= 1; day -= 1) {
    for (const childId of kids) {
      const count = perDay[childId] + (rand() > 0.72 ? 1 : 0);
      const used = new Set<string>();
      for (let i = 0; i < count; i += 1) {
        const missionId = pool[Math.floor(rand() * pool.length)];
        if (used.has(missionId)) continue;
        used.add(missionId);
        addDone(childId, missionId, at(-day, 17 + Math.floor(rand() * 3), Math.floor(rand() * 59)));
      }
    }
  }

  // Aujourd'hui : des situations variées à tester.
  const addLive = (
    childId: string,
    missionId: string,
    status: MissionProgress['status'],
    extra: Partial<MissionProgress> = {},
    assignedBy: MissionProgress['assignedBy'] = 'self',
  ): MissionProgress => {
    const m = missionById(missionId);
    const id = `p-live-${childId}-${missionId}`;
    const reservedAt = extra.reservedAt ?? at(0, 7, 20);
    const base: MissionProgress = {
      id,
      missionId,
      salonId: m.salonId,
      childId,
      occurrence: occurrenceKeyFor(m.frequency),
      status,
      assignedBy,
      reservedAt,
      xpAwarded: false,
      history: [{ at: reservedAt, label: assignedBy === 'auto' ? 'Attribuée automatiquement' : 'Mission réservée' }],
      ...extra,
    };
    progress.push(base);
    if (status === 'validated') {
      ledger.push({ id: `x-${id}`, salonId: m.salonId, childId, amount: m.xp, kind: 'mission', label: m.title, refKey: `progress:${id}`, createdAt: base.validatedAt ?? reservedAt });
      base.xpAwarded = true;
      base.history.push({ at: base.validatedAt ?? reservedAt, label: 'Mission validée' });
    }
    return base;
  };

  addLive('ch-lucas', 'm-room', 'validated', { reservedAt: at(0, 7, 5), completedAt: at(0, 7, 25), validatedAt: at(0, 7, 25) });
  addLive('ch-lucas', 'm-homework', 'pending', { reservedAt: at(0, 16, 40), completedAt: minutesAgo(38), childNote: 'J’ai fait tous les exercices de maths.' });
  addLive('ch-lucas', 'm-table', 'reserved', { reservedAt: minutesAgo(15) });
  addLive('ch-lucas', 'm-kennel', 'reserved', { reservedAt: at(0, 8, 0) }, 'auto');

  addLive('ch-emma', 'm-homework', 'validated', { reservedAt: at(0, 16, 10), completedAt: at(0, 17, 0), validatedAt: at(0, 17, 0) });
  addLive('ch-emma', 'm-dishes', 'pending', { reservedAt: at(0, 18, 5), completedAt: minutesAgo(22), childNote: 'J’ai aussi essuyé la table.' });
  addLive('ch-emma', 'm-plants', 'reserved', { reservedAt: minutesAgo(50) });

  addLive('ch-noah', 'm-room', 'reserved', { reservedAt: minutesAgo(95) });
  addLive('ch-noah', 'm-homework', 'to_correct', {
    reservedAt: at(0, 16, 30),
    completedAt: at(0, 17, 15),
    comment: 'Il manque la poésie à apprendre pour demain.',
  });
  addLive('ch-noah', 'm-dog', 'validated', { reservedAt: at(0, 7, 40), completedAt: at(0, 8, 5), validatedAt: at(0, 8, 10) });
  addLive('ch-noah', 'm-trash', 'reserved', { reservedAt: at(0, 8, 30) }, 'auto');

  // Achats : deux demandes en attente, deux achats acceptés.
  const purchases: Purchase[] = [
    { id: 'pu-1', salonId: 'salon-martin', rewardId: 'r-park', childId: 'ch-emma', price: 200, status: 'accepted', createdAt: at(-9, 18), resolvedAt: at(-9, 19), resolvedBy: 'acc-sophie', comment: 'On y va samedi !' },
    { id: 'pu-2', salonId: 'salon-martin', rewardId: 'r-games', childId: 'ch-lucas', price: 120, status: 'accepted', createdAt: at(-3, 19), resolvedAt: at(-3, 19), resolvedBy: 'acc-sophie' },
    { id: 'pu-3', salonId: 'salon-martin', rewardId: 'r-cinema', childId: 'ch-emma', price: 400, status: 'pending', createdAt: minutesAgo(70) },
    { id: 'pu-4', salonId: 'salon-martin', rewardId: 'r-icecream', childId: 'ch-noah', price: 150, status: 'pending', createdAt: minutesAgo(25) },
  ];
  purchases
    .filter((p) => p.status === 'accepted')
    .forEach((p) => {
      const r = rewards.find((x) => x.id === p.rewardId)!;
      ledger.push({ id: `x-${p.id}`, salonId: p.salonId, childId: p.childId, amount: -p.price, kind: 'reward', label: `Récompense : ${r.name}`, refKey: `purchase:${p.id}`, createdAt: p.resolvedAt ?? p.createdAt });
    });

  // Calibration des niveaux : Lucas 8, Emma 6, Noah 4, Léo 2.
  const targets: Record<string, number> = { 'ch-lucas': 8, 'ch-emma': 6, 'ch-noah': 4, 'ch-leo': 2 };
  const calibrate = (child: Child) => {
    const target = targets[child.id];
    const entries = ledger.filter((e) => e.childId === child.id && e.amount > 0).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const sum = () => entries.reduce((s, e) => s + e.amount, 0);
    while (levelFromXp(sum()) > target && entries.length > 0) {
      const removed = entries.shift()!;
      const idx = ledger.findIndex((e) => e.id === removed.id);
      if (idx >= 0) ledger.splice(idx, 1);
      const pIdx = progress.findIndex((p) => `progress:${p.id}` === removed.refKey);
      if (pIdx >= 0) progress.splice(pIdx, 1);
    }
    const extra: Record<string, number> = { 'ch-lucas': 120, 'ch-emma': 80, 'ch-noah': 60, 'ch-leo': 40 };
    if (levelFromXp(sum()) < target) {
      const amount = xpForLevel(target) + (extra[child.id] ?? 0) - sum();
      ledger.push({ id: `x-bonus-${child.id}`, salonId: child.salonId, childId: child.id, amount, kind: 'bonus', label: 'Bonus de lancement', createdAt: createdAt });
    }
    child.xpTotal = sum();
    const spent = ledger.filter((e) => e.childId === child.id && e.amount < 0).reduce((s, e) => s + Math.abs(e.amount), 0);
    child.xpBalance = Math.max(0, child.xpTotal - spent);
  };
  children.forEach(calibrate);

  const educatorAccess: EducatorAccess[] = [
    {
      id: 'edu-camille',
      salonId: 'salon-martin',
      accountId: 'acc-camille',
      permissions: { ...defaultEducatorPermissions(), editMissions: true, sendNotifications: true },
      expiresAt: at(60, 20),
      createdAt: at(-20, 18),
      invitedBy: 'acc-sophie',
    },
  ];

  const notifications: AppNotification[] = [
    { id: 'n-1', salonId: 'salon-martin', type: 'validation_needed', title: 'Validation nécessaire', body: 'Lucas a terminé « Faire mes devoirs ».', link: '/parent/missions', createdAt: minutesAgo(38), targets: { roles: ['parent'] }, readBy: [] },
    { id: 'n-2', salonId: 'salon-martin', type: 'validation_needed', title: 'Validation nécessaire', body: 'Emma a terminé « Laver la vaisselle ».', link: '/parent/missions', createdAt: minutesAgo(22), targets: { roles: ['parent'] }, readBy: [] },
    { id: 'n-3', salonId: 'salon-martin', type: 'reward_request', title: 'Récompense demandée', body: 'Emma souhaite « Soirée cinéma » (400 XP).', link: '/parent/recompenses', createdAt: minutesAgo(70), targets: { roles: ['parent'] }, readBy: [] },
    { id: 'n-4', salonId: 'salon-martin', type: 'reward_request', title: 'Récompense demandée', body: 'Noah souhaite « Glace au chocolat » (150 XP).', link: '/parent/recompenses', createdAt: minutesAgo(25), targets: { roles: ['parent'] }, readBy: [] },
    { id: 'n-5', salonId: 'salon-martin', type: 'mission_done', title: 'Mission terminée', body: 'Noah a terminé « Sortir le chien ».', link: '/parent/missions', createdAt: at(0, 8, 5), targets: { roles: ['parent'] }, readBy: ['acc-sophie'] },
    { id: 'n-6', salonId: 'salon-martin', type: 'xp', title: '+40 XP', body: 'Mission validée : Ranger ma chambre.', link: '/enfant/missions', createdAt: at(0, 7, 25), targets: { childIds: ['ch-lucas'] }, readBy: [] },
    { id: 'n-7', salonId: 'salon-martin', type: 'new_mission', title: 'Nouvelle mission', body: '« Nettoyer la niche » t’a été attribuée.', link: '/enfant/missions', createdAt: at(0, 8, 0), targets: { childIds: ['ch-lucas'] }, readBy: [] },
    { id: 'n-8', salonId: 'salon-martin', type: 'xp', title: '+70 XP', body: 'Mission validée : Faire mes devoirs.', link: '/enfant/missions', createdAt: at(0, 17, 0), targets: { childIds: ['ch-emma'] }, readBy: [] },
    { id: 'n-9', salonId: 'salon-martin', type: 'reward_decision', title: 'Récompense acceptée', body: 'Ta sortie au parc est validée. On y va samedi !', link: '/enfant/boutique', createdAt: at(-9, 19), targets: { childIds: ['ch-emma'] }, readBy: ['acc-emma'] },
    { id: 'n-10', salonId: 'salon-martin', type: 'mission_decision', title: 'À corriger', body: 'Faire mes devoirs : il manque la poésie à apprendre.', link: '/enfant/missions', createdAt: at(0, 17, 20), targets: { childIds: ['ch-noah'] }, readBy: [] },
    { id: 'n-11', salonId: 'salon-martin', type: 'xp', title: '+50 XP', body: 'Mission validée : Sortir le chien.', link: '/enfant/missions', createdAt: at(0, 8, 10), targets: { childIds: ['ch-noah'] }, readBy: [] },
    { id: 'n-12', salonId: 'salon-martin', type: 'new_mission', title: 'Nouvelle mission', body: '« Jeter le tri sélectif » t’a été attribuée.', link: '/enfant/missions', createdAt: at(0, 8, 30), targets: { childIds: ['ch-noah'] }, readBy: [] },
    { id: 'n-13', salonId: 'salon-martin', type: 'system', title: 'Bienvenue Camille', body: 'Sophie t’a donné accès au Foyer Martin en tant qu’éducatrice.', link: '/educateur', createdAt: at(-20, 18), targets: { accountIds: ['acc-camille'] }, readBy: ['acc-camille'] },
    { id: 'n-14', salonId: 'salon-martin', type: 'reminder', title: 'Rappel du soir', body: 'Pense à vérifier tes missions avant de dormir.', link: '/enfant/missions', createdAt: at(-1, 19, 0), targets: { childIds: ['ch-lucas', 'ch-emma', 'ch-noah'] }, readBy: ['acc-lucas', 'acc-emma'] },
  ];

  const badges = [
    {
      id: 'cb-super-rangeur',
      salonId: 'salon-martin',
      name: 'Super Rangeur',
      description: 'Valide 15 missions pour devenir le roi du rangement.',
      illustration: 'trophy',
      metric: 'missions_done' as const,
      threshold: 15,
      createdAt,
      createdBy: 'acc-sophie',
    },
    {
      id: 'cb-etoile-500',
      salonId: 'salon-martin',
      name: 'Étoile 500',
      description: 'Cumule 500 XP pour décrocher ton étoile.',
      illustration: 'star',
      metric: 'xp_total' as const,
      threshold: 500,
      createdAt,
      createdBy: 'acc-sophie',
    },
    {
      id: 'cb-petit-gourmand',
      salonId: 'salon-martin',
      name: 'Petit Gourmand',
      description: 'Obtiens 2 récompenses dans la boutique.',
      illustration: 'gift',
      metric: 'rewards_earned' as const,
      threshold: 2,
      createdAt,
      createdBy: 'acc-sophie',
    },
  ];

  return {
    version: SCHEMA_VERSION,
    introSeen: false,
    onboardingSeen: false,
    accounts,
    salons,
    children,
    missions,
    progress,
    rewards,
    badges,
    purchases,
    xpLedger: ledger,
    notifications,
    educatorAccess,
    session: null,
    ui: { demoPush: false },
    meta: { createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  };
}

export { isoWeekKey };
