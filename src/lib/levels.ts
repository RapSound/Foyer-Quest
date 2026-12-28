// Système de niveaux : les XP cumulés déterminent le niveau, le solde dépensable est séparé.
import type { AppState, Child, Difficulty } from './types';

/** XP totaux nécessaires pour atteindre le début du niveau `level`. */
export function xpForLevel(level: number): number {
  const n = Math.max(0, level - 1);
  return 100 * n + 25 * n * (n - 1);
}

export function levelFromXp(xp: number): number {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level += 1;
  return level;
}

export interface LevelProgress {
  level: number;
  current: number;
  needed: number;
  ratio: number;
  nextAt: number;
  title: string;
}

const LEVEL_TITLES = [
  'Novice du foyer',
  'Apprenti rang-tout',
  'Petit aventurier',
  'Aventurier',
  'Chevalier du espace',
  'Gardien de la maison',
  'Maître des missions',
  'Légende du foyer',
  'Héros de la famille',
];

export function levelTitle(level: number): string {
  return LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.max(0, level - 1))];
}

export function levelProgress(xp: number): LevelProgress {
  const level = levelFromXp(xp);
  const start = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const needed = next - start;
  const current = xp - start;
  return {
    level,
    current,
    needed,
    ratio: needed > 0 ? Math.min(1, current / needed) : 1,
    nextAt: next,
    title: levelTitle(level),
  };
}

export function xpForDifficulty(d: Difficulty): number {
  return d === 1 ? 30 : d === 2 ? 60 : 100;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  illustration: string;
  test: (ctx: BadgeContext) => boolean;
}

export interface BadgeContext {
  child: Child;
  completed: number;
  onTime: number;
  streak: number;
  categories: number;
  rewards: number;
  xpWeek: number;
  level: number;
}

export const BADGES: BadgeDef[] = [
  {
    id: 'first',
    name: 'Première mission',
    description: 'Une première mission validée.',
    illustration: 'star',
    test: (c) => c.completed >= 1,
  },
  {
    id: 'ten',
    name: 'Routard du foyer',
    description: '10 missions validées.',
    illustration: 'trophy',
    test: (c) => c.completed >= 10,
  },
  {
    id: 'twentyfive',
    name: 'Pilier de la maison',
    description: '25 missions validées.',
    illustration: 'crown',
    test: (c) => c.completed >= 25,
  },
  {
    id: 'ontime',
    name: 'Ponctuel',
    description: '5 missions terminées avant l’échéance.',
    illustration: 'clock',
    test: (c) => c.onTime >= 5,
  },
  {
    id: 'streak',
    name: 'Régularité',
    description: '3 jours de suite avec une mission validée.',
    illustration: 'flame',
    test: (c) => c.streak >= 3,
  },
  {
    id: 'explorer',
    name: 'Explorateur',
    description: 'Des missions dans 5 catégories différentes.',
    illustration: 'compass',
    test: (c) => c.categories >= 5,
  },
  {
    id: 'level5',
    name: 'Cap niveau 5',
    description: 'Atteindre le niveau 5.',
    illustration: 'rocket',
    test: (c) => c.level >= 5,
  },
  {
    id: 'level10',
    name: 'Cap niveau 10',
    description: 'Atteindre le niveau 10.',
    illustration: 'medal',
    test: (c) => c.level >= 10,
  },
  {
    id: 'saver',
    name: 'Petit malin',
    description: 'Une récompense obtenue dans la boutique.',
    illustration: 'gift',
    test: (c) => c.rewards >= 1,
  },
  {
    id: 'week100',
    name: 'Semaine active',
    description: '100 XP gagnés cette semaine.',
    illustration: 'bolt',
    test: (c) => c.xpWeek >= 100,
  },
];

// Un badge enregistré reste acquis, même si la statistique redescend.
BADGES.forEach((b) => {
  const reached = b.test;
  b.test = (ctx) => Boolean(ctx.child.earnedBadges?.[b.id]) || reached(ctx);
});

export function earnedBadges(ctx: BadgeContext): BadgeDef[] {
  return BADGES.filter((b) => b.test(ctx));
}

export function xpSince(state: AppState, childId: string, since: Date): number {
  return state.xpLedger
    .filter((e) => e.childId === childId && e.amount > 0 && new Date(e.createdAt) >= since)
    .reduce((sum, e) => sum + e.amount, 0);
}
