import type { Slot } from './types';
// Logique métier centralisée. Toutes les actions passent par `transact` :
// copie du state, mutation, sauvegarde locale, puis effets (notifications push).
import { activeRule } from './rule';
import { slotXp } from './types';
import { Account, AppState, AppNotification, BadgeMetric, Child, CustomBadge, EducatorPermissions, ID, Mission, MissionProgress, NotificationPrefs, NotificationTargets, NotificationType, Purchase, PurchaseStatus, Reward, Role, Salon, SalonSettings, AvatarConfig, ChildRestrictions, defaultEducatorPermissions, defaultNotificationPrefs, defaultRestrictions, Membership } from './types';
import { getState, replaceState } from './store';
import { BADGES, levelFromXp, levelProgress, xpSince } from './levels';
import { uid, toDateKey, occurrenceKeyFor, hashPassword, generateCode, startOfWeek, startOfMonth, parseDateKey, formatShortDate } from './utils';
import { celebrate, toast } from './events';

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T = void>(value?: T): Result<T> => ({ ok: true, value: value as T });
const err = (error: string): Result<never> => ({ ok: false, error });

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

type NotifyHook = (notification: AppNotification, state: AppState) => void;
let notifyHook: NotifyHook | null = null;
let outbox: AppNotification[] = [];

/** Branché par src/lib/push-client.ts pour envoyer les notifications au relais push. */
export function setNotificationHook(hook: NotifyHook | null) {
  notifyHook = hook;
}

export function transact<R>(mutator: (draft: AppState) => R): R {
  const draft = structuredClone(getState());
  outbox = [];
  const result = mutator(draft);
  draft.meta.updatedAt = new Date().toISOString();
  replaceState(draft);
  const sent = outbox;
  outbox = [];
  const hook = notifyHook;
  if (hook) sent.forEach((n) => hook(n, draft));
  return result;
}

interface NotifyInput {
  salonId?: ID;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  targets: NotificationTargets;
}

export function notify(draft: AppState, input: NotifyInput): AppNotification {
  const n: AppNotification = { id: uid('n'), createdAt: new Date().toISOString(), readBy: [], ...input };
  draft.notifications.unshift(n);
  outbox.push(n);
  return n;
}

export function notificationRecipients(state: AppState, n: AppNotification): ID[] {
  const ids = new Set<ID>(n.targets.accountIds ?? []);
  (n.targets.childIds ?? []).forEach((cid) => {
    const child = state.children.find((c) => c.id === cid);
    if (child?.accountId) ids.add(child.accountId);
  });
  if (n.targets.roles?.length) {
    state.accounts.forEach((a) => {
      if (a.memberships.some((m) => (!n.salonId || m.salonId === n.salonId) && n.targets.roles!.includes(m.role))) ids.add(a.id);
    });
  }
  return [...ids];
}

export function notificationsFor(state: AppState, accountId: ID): AppNotification[] {
  const account = state.accounts.find((a) => a.id === accountId);
  if (!account) return [];
  return state.notifications.filter((n) => {
    if (n.salonId && n.salonId !== account.activeSalonId) return false;
    if (!notificationRecipients(state, n).includes(accountId)) return false;
    if (!account.prefs.inApp) return false;
    return account.prefs.types[n.type]?.inApp !== false;
  });
}

export function unreadCount(state: AppState, accountId: ID): number {
  return notificationsFor(state, accountId).filter((n) => !n.readBy.includes(accountId)).length;
}

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

export function educatorAccessFor(state: AppState, accountId: ID, salonId: ID) {
  const access = state.educatorAccess.find((a) => a.accountId === accountId && a.salonId === salonId);
  if (!access) return null;
  if (access.expiresAt && new Date(access.expiresAt).getTime() < Date.now()) return null;
  return access;
}

export function canAct(state: AppState, permission: keyof EducatorPermissions): boolean {
  const s = state.session;
  if (!s) return false;
  if (s.role === 'parent') return true;
  if (s.role === 'educator') {
    const access = educatorAccessFor(state, s.accountId, s.salonId);
    return !!access && access.permissions[permission];
  }
  return false;
}

// ---------------------------------------------------------------------------
// XP
// ---------------------------------------------------------------------------

export function awardXp(
  draft: AppState,
  childId: ID,
  amount: number,
  kind: 'mission' | 'reward' | 'bonus' | 'adjustment',
  label: string,
  refKey?: string,
): { awarded: boolean; levelUp?: { from: number; to: number } } {
  const child = draft.children.find((c) => c.id === childId);
  if (!child || amount === 0) return { awarded: false };
  // Protection contre la double distribution : une même clé ne crédite qu'une fois.
  if (refKey && draft.xpLedger.some((e) => e.refKey === refKey)) return { awarded: false };
  const before = levelFromXp(child.xpTotal);
  child.xpTotal += amount;
  child.xpBalance = Math.max(0, child.xpBalance + amount);
  draft.xpLedger.push({ id: uid('x'), salonId: child.salonId, childId, amount, kind, label, refKey, createdAt: new Date().toISOString() });
  const after = levelFromXp(child.xpTotal);
  return { awarded: true, levelUp: after > before ? { from: before, to: after } : undefined };
}

function notifyXp(draft: AppState, child: Child, amount: number, label: string, levelUp?: { from: number; to: number }) {
  notify(draft, {
    salonId: child.salonId,
    type: 'xp',
    title: `+${amount} XP`,
    body: label,
    link: '/enfant/personnage',
    targets: { childIds: [child.id] },
  });
  if (levelUp) {
    notify(draft, {
      salonId: child.salonId,
      type: 'level_up',
      title: `Niveau ${levelUp.to} débloqué !`,
      body: `${child.firstName} atteint le niveau ${levelUp.to}.`,
      link: '/enfant/personnage',
      targets: { childIds: [child.id] },
    });
  }
}

export function giveBonus(childId: ID, amount: number, label: string): Result<{ levelUp?: number }> {
  if (!canAct(getState(), 'manageChildren')) return err('Action réservée aux parents.');
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000) return err('Montant invalide (1 à 1000 XP).');
  const before = earnedCustomBadgeIds(getState(), childId);
  const fresh: CustomBadge[] = [];
  const res = transact((draft) => {
    const child = draft.children.find((c) => c.id === childId);
    if (!child) return err('Enfant introuvable.');
    const r = awardXp(draft, childId, Math.round(amount), 'bonus', label.trim() || 'Bonus');
    if (!r.awarded) return err('XP déjà attribués.');
    notifyXp(draft, child, Math.round(amount), label.trim() || 'Bonus', r.levelUp);
    fresh.push(...notifyNewBadges(draft, childId, before));
    return ok({ levelUp: r.levelUp?.to });
  });
  if (res.ok && res.value.levelUp) celebrate.level(res.value.levelUp, '');
  if (res.ok && fresh.length > 0) celebrateBadges(fresh);
  return res;
}

// ---------------------------------------------------------------------------
// Missions : disponibilité, réservation, validation
// ---------------------------------------------------------------------------

export type Availability = 'available' | 'reserved' | 'pending' | 'validated' | 'to_correct' | 'unavailable' | 'hidden' | 'upcoming' | 'expired';

/** Places d’un créneau, ou total des créneaux si aucun n’est précisé. */
export function missionSlots(m: Mission, slot?: Slot): number {
  const base = m.mode === 'limited' ? Math.max(1, m.maxParticipants) : m.mode === 'direct' ? Math.max(1, m.assignedChildIds.length) : 1;
  if (!m.slots?.length) return base;
  const places = (x: Slot) => m.slotConfig?.[x]?.places || base;
  return slot ? places(slot) : m.slots.reduce((sum, x) => sum + places(x), 0);
}

export function activeProgressFor(state: AppState, missionId: ID, occurrence: string, slot?: Slot): MissionProgress[] {
  return state.progress.filter((p) => p.missionId === missionId && (!slot || p.slot === slot) && p.occurrence === occurrence && p.status !== 'refused');
}

export function childProgressFor(state: AppState, missionId: ID, childId: ID, occurrence: string, slot?: Slot): MissionProgress | undefined {
  return state.progress.find((p) => p.missionId === missionId && p.childId === childId && (!slot || p.slot === slot) && p.occurrence === occurrence && p.status !== 'refused');
}

export function todayLoad(state: AppState, childId: ID): number {
  const today = toDateKey();
  return state.progress.filter(
    (p) => p.childId === childId && p.status !== 'refused' && (p.occurrence === `d:${today}` || p.occurrence === 'once' || toDateKey(new Date(p.reservedAt)) === today),
  ).length;
}

export function availabilityFor(
  state: AppState,
  mission: Mission,
  child: Child,
  d: Date = new Date(),
  slot?: Slot,
): { status: Availability; reason?: string; progress?: MissionProgress } {
  if (!slot && mission.slots?.length) {
    const all = mission.slots.map((x) => availabilityFor(state, mission, child, d, x));
    return all.find((a) => a.status === 'available') ?? all[0];
  }
  if (mission.archived) return { status: 'unavailable', reason: 'Mission archivée' };
  const rule = activeRule(state, mission.salonId);
  const occ = occurrenceKeyFor(mission.frequency, d);
  const mine = childProgressFor(state, mission.id, child.id, occ, slot);
  if (mine) {
    if (mine.status === 'reserved') return { status: 'reserved', progress: mine };
    if (mine.status === 'pending') return { status: 'pending', progress: mine };
    if (mine.status === 'to_correct') return { status: 'to_correct', progress: mine };
    return { status: 'validated', progress: mine };
  }
  const today = toDateKey(d);
  if (mission.startDate > today) return { status: 'upcoming', reason: `Disponible le ${formatShortDate(mission.startDate)}` };
  if (mission.frequency === 'once' && mission.dueDate && mission.dueDate < today) return { status: 'expired', reason: 'Échéance dépassée' };
  if (child.restrictions.hiddenCategories.includes(mission.category)) return { status: 'hidden', reason: 'Catégorie non autorisée' };
  if (mission.mode === 'direct' && !mission.assignedChildIds.includes(child.id)) return { status: 'unavailable', reason: 'Attribuée à quelqu’un d’autre' };
  if (mission.mode === 'auto') return { status: 'unavailable', reason: 'Attribution automatique en cours' };
  if (rule?.pause) return { status: 'unavailable', reason: 'Réservations en pause' };
  if (rule && rule.daily > 0 && todayLoad(state, child.id) >= rule.daily) return { status: 'unavailable', reason: 'Limite de la règle spéciale atteinte' };
  const others = activeProgressFor(state, mission.id, occ, slot);
  const taken = others.length;
  if (taken >= missionSlots(mission, slot)) return { status: 'unavailable', reason: mission.mode === 'limited' ? 'Toutes les places sont prises' : 'Déjà réservée' };
  if (child.restrictions.maxDailyMissions > 0 && todayLoad(state, child.id) >= child.restrictions.maxDailyMissions) {
    return { status: 'unavailable', reason: 'Limite de missions du jour atteinte' };
  }
  return { status: 'available' };
}

type ChildAction = 'reserve' | 'complete' | 'buy' | 'avatar' | 'release';
let childRelay: ((type: ChildAction, a: string, b?: string) => void) | null = null;
export function setChildRelay(fn: typeof childRelay) { childRelay = fn; }
/** Un enfant n’écrit pas dans le foyer : son action part en demande vers un parent. */
function relayed(type: ChildAction, a: string, b?: string) {
  if (getState().session?.role !== 'child' || !childRelay) return false;
  childRelay(type, a, b);
  return true;
}
type BookingHook = (progress: MissionProgress, cancelled: boolean) => void;
let bookingHook: BookingHook | null = null;
export function setBookingHook(fn: BookingHook) { bookingHook = fn; }
function book(progress: MissionProgress, cancelled: boolean) {
  if (getState().session?.role === 'child') bookingHook?.(progress, cancelled);
}
const SENT = 'Demande envoyée ! Elle sera prise en compte quand un parent ouvrira l’application.';

export function reserveMission(missionId: ID, childId: ID, slot?: string): Result {
  return transact((draft) => {
    const mission = draft.missions.find((m) => m.id === missionId);
    const child = draft.children.find((c) => c.id === childId);
    if (!mission || !child || mission.salonId !== child.salonId) return err('Mission introuvable.');
    const chosen = mission.slots?.find((x) => x === slot);
    if (mission.slots?.length && !chosen) return err('Choisis un créneau.');
    const a = availabilityFor(draft, mission, child, new Date(), chosen);
    if (a.status !== 'available') return err(a.reason ?? 'Mission indisponible.');
    const now = new Date().toISOString();
    const occ = occurrenceKeyFor(mission.frequency);
    let n = 0;
    const key = () => `${mission.id}~${occ}~${chosen ?? ''}~${n}`;
    while (draft.progress.some((p) => p.id === key())) n += 1;
    const made: MissionProgress = {
      id: key(),
      missionId: mission.id,
      salonId: mission.salonId,
      childId: child.id,
      occurrence: occurrenceKeyFor(mission.frequency),
      slot: chosen,
      status: 'reserved',
      assignedBy: 'self',
      reservedAt: now,
      xpAwarded: false,
      history: [{ at: now, label: 'Mission réservée' }],
    };
    draft.progress.push(made);
    book(made, false);
    return ok();
  });
}

/** Annule une réservation faite par erreur (uniquement choisie par l’enfant et pas encore terminée). */
export function releaseMission(progressId: ID, childId: ID): Result {
  return transact((draft) => {
    const i = draft.progress.findIndex((p) => p.id === progressId && p.childId === childId && p.status === 'reserved' && p.assignedBy === 'self');
    if (i < 0) return err('Cette mission ne peut plus être annulée.');
    book(draft.progress.splice(i, 1)[0], true);
    return ok();
  });
}

/** Tirage au sort équitable (en minutes) : tâches du jour ou tâches hebdomadaires. */
export function drawMissions(kind: 'day' | 'week'): Result<number> {
  if (getState().session?.role !== 'parent') return err('Seul un parent peut lancer un tirage.');
  const salonId = getState().session!.salonId;
  return transact((draft) => {
    const kids = draft.children.filter((c) => c.salonId === salonId);
    if (!kids.length) return err('Ajoute d’abord un enfant.');
    const today = toDateKey();
    const items = draft.missions
      .filter((m) => m.salonId === salonId && !m.archived && m.mode !== 'direct' && m.startDate <= today &&
        (kind === 'week' ? m.frequency === 'weekly' : m.frequency === 'daily' || (m.frequency === 'once' && (!m.dueDate || m.dueDate >= today))))
      .flatMap((m) => (m.slots?.length ? m.slots : [undefined]).map((slot) => ({ m, slot, r: Math.random() })))
      .sort((a, b) => b.m.durationMinutes - a.m.durationMinutes || a.r - b.r);
    const load = new Map(kids.map((k) => [k.id, 0]));
    let count = 0;
    for (const { m, slot } of items) {
      const occurrence = occurrenceKeyFor(m.frequency);
      if (activeProgressFor(draft, m.id, occurrence, slot).length) continue;
      const child = kids
        .filter((k) => !k.restrictions.hiddenCategories.includes(m.category) &&
          (kind === 'week' || !k.restrictions.maxDailyMissions || todayLoad(draft, k.id) < k.restrictions.maxDailyMissions))
        .map((k) => ({ k, r: Math.random() }))
        .sort((a, b) => load.get(a.k.id)! - load.get(b.k.id)! || a.r - b.r)[0]?.k;
      if (!child) continue;
      const at = new Date().toISOString();
      draft.progress.push({ id: uid('p'), missionId: m.id, salonId, childId: child.id, occurrence, slot, status: 'reserved', assignedBy: 'parent', reservedAt: at, xpAwarded: false, history: [{ at, label: 'Tirage au sort' }] });
      load.set(child.id, load.get(child.id)! + m.durationMinutes);
      count += 1;
    }
    if (count) notify(draft, { salonId, type: 'new_mission', title: 'Tirage au sort', body: 'Les missions ont été réparties.', link: '/enfant/missions', targets: { childIds: kids.map((k) => k.id) } });
    return ok(count);
  });
}

const gainFor = (state: AppState, m: Mission, slot?: Slot) => Math.round(slotXp(m, slot) * (activeRule(state, m.salonId)?.xp ?? 1));

export function completeMission(progressId: ID, childId: ID, note?: string): Result<{ auto: boolean; xp: number; levelUp?: number }> {
  if (relayed('complete', progressId, note)) return err(SENT);
  const before = earnedCustomBadgeIds(getState(), childId);
  const fresh: CustomBadge[] = [];
  const res = transact((draft) => {
    const p = draft.progress.find((x) => x.id === progressId);
    if (!p || p.childId !== childId) return err('Mission introuvable.');
    if (p.status !== 'reserved' && p.status !== 'to_correct') return err('Cette mission a déjà été signalée comme terminée.');
    const mission = draft.missions.find((m) => m.id === p.missionId);
    const child = draft.children.find((c) => c.id === childId);
    if (!mission || !child) return err('Mission introuvable.');
    const now = new Date().toISOString();
    p.completedAt = now;
    p.childNote = note?.trim() || undefined;
    p.history.push({ at: now, label: p.status === 'to_correct' ? 'Correction signalée' : 'Mission terminée' });

    if (mission.validation === 'auto' && !activeRule(draft, mission.salonId)?.check) {
      p.status = 'validated';
      p.validatedAt = now;
      p.validatedBy = 'auto';
      const r = awardXp(draft, child.id, gainFor(draft, mission, p.slot), 'mission', mission.title, `progress:${p.id}`);
      p.xpAwarded = r.awarded;
      p.history.push({ at: now, label: 'Validée automatiquement' });
      notifyXp(draft, child, gainFor(draft, mission, p.slot), `Mission terminée : ${mission.title}.`, r.levelUp);
      notify(draft, {
        salonId: mission.salonId,
        type: 'mission_done',
        title: 'Mission terminée',
        body: `${child.firstName} a terminé « ${mission.title} » (+${gainFor(draft, mission, p.slot)} XP).`,
        link: '/parent/missions',
        targets: { roles: ['parent'] },
      });
      fresh.push(...notifyNewBadges(draft, child.id, before));
      return ok({ auto: true, xp: gainFor(draft, mission, p.slot), levelUp: r.levelUp?.to });
    }

    p.status = 'pending';
    notify(draft, {
      salonId: mission.salonId,
      type: 'validation_needed',
      title: 'Validation nécessaire',
      body: `${child.firstName} a terminé « ${mission.title} ».`,
      link: '/parent/missions',
      targets: { roles: ['parent', 'educator'] },
    });
    return ok({ auto: false, xp: 0, levelUp: undefined as number | undefined });
  });
  if (res.ok && res.value.auto) {
    celebrate.xp(res.value.xp, 'Mission terminée');
    if (res.value.levelUp) setTimeout(() => celebrate.level(res.value.levelUp!, ''), 900);
    if (fresh.length > 0) celebrateBadges(fresh);
  }
  return res;
}

export type ReviewDecision = 'accept' | 'refuse' | 'correct';

export function reviewProgress(progressId: ID, decision: ReviewDecision, comment?: string): Result<{ xp: number; levelUp?: number }> {
  if (!canAct(getState(), 'validateMissions')) return err('Tu n’as pas la permission de valider les missions.');
  const preState = getState();
  const preProgress = preState.progress.find((x) => x.id === progressId);
  const before = preProgress ? earnedCustomBadgeIds(preState, preProgress.childId) : new Set<ID>();
  const fresh: CustomBadge[] = [];
  const res = transact((draft) => {
    const p = draft.progress.find((x) => x.id === progressId);
    if (!p) return err('Demande introuvable.');
    if (p.status === 'validated') return err('Cette mission a déjà été validée : les XP ne sont attribués qu’une fois.');
    if (p.status !== 'pending') return err('Cette mission n’est pas en attente de validation.');
    const mission = draft.missions.find((m) => m.id === p.missionId);
    const child = draft.children.find((c) => c.id === p.childId);
    if (!mission || !child) return err('Mission introuvable.');
    const now = new Date().toISOString();
    const clean = comment?.trim() || undefined;

    if (decision === 'accept') {
      p.status = 'validated';
      p.validatedAt = now;
      p.validatedBy = draft.session?.accountId;
      p.comment = clean;
      const r = awardXp(draft, child.id, gainFor(draft, mission, p.slot), 'mission', mission.title, `progress:${p.id}`);
      p.xpAwarded = r.awarded;
      p.history.push({ at: now, label: 'Mission validée' });
      notifyXp(draft, child, gainFor(draft, mission, p.slot), `Mission validée : ${mission.title}.`, r.levelUp);
      notify(draft, {
        salonId: mission.salonId,
        type: 'mission_decision',
        title: 'Mission acceptée',
        body: `« ${mission.title} » est validée.${clean ? ` ${clean}` : ''}`,
        link: '/enfant/missions',
        targets: { childIds: [child.id] },
      });
      fresh.push(...notifyNewBadges(draft, child.id, before));
      return ok({ xp: r.awarded ? gainFor(draft, mission, p.slot) : 0, levelUp: r.levelUp?.to });
    }

    if (decision === 'correct') {
      if (!clean) return err('Ajoute un commentaire pour expliquer ce qu’il faut corriger.');
      p.status = 'to_correct';
      p.comment = clean;
      p.history.push({ at: now, label: 'Correction demandée' });
      notify(draft, {
        salonId: mission.salonId,
        type: 'mission_decision',
        title: 'À corriger',
        body: `${mission.title} : ${clean}`,
        link: '/enfant/missions',
        targets: { childIds: [child.id] },
      });
      return ok({ xp: 0 });
    }

    p.status = 'refused';
    p.comment = clean;
    p.history.push({ at: now, label: 'Mission refusée' });
    notify(draft, {
      salonId: mission.salonId,
      type: 'mission_decision',
      title: 'Mission refusée',
      body: `« ${mission.title} » n’a pas été validée.${clean ? ` ${clean}` : ''}`,
      link: '/enfant/missions',
      targets: { childIds: [child.id] },
    });
    return ok({ xp: 0 });
  });
  if (res.ok && res.value.xp > 0) toast.success(`Mission validée : +${res.value.xp} XP attribués`);
  if (res.ok && fresh.length > 0) celebrateBadges(fresh);
  return res;
}

// ---------------------------------------------------------------------------
// Attribution automatique (aléatoire pondéré)
// ---------------------------------------------------------------------------

function fairnessLoad(draft: AppState, childId: ID, occurrence: string): number {
  const weekAgo = Date.now() - 7 * 86400000;
  return draft.progress.filter(
    (p) => p.childId === childId && p.status !== 'refused' && (p.occurrence === occurrence || new Date(p.reservedAt).getTime() >= weekAgo),
  ).length;
}

/** Poids d'un enfant : plus il a déjà de missions et d'XP, plus son poids est faible. */
export function autoWeights(state: AppState, mission: Mission): { child: Child; weight: number; load: number }[] {
  const occurrence = occurrenceKeyFor(mission.frequency);
  const today = toDateKey();
  const candidates = state.children.filter((c) => {
    if (c.salonId !== mission.salonId) return false;
    if (c.restrictions.hiddenCategories.includes(mission.category)) return false;
    if (mission.assignedChildIds.length > 0 && !mission.assignedChildIds.includes(c.id)) return false;
    if (c.restrictions.maxDailyMissions > 0 && todayLoad(state, c.id) >= c.restrictions.maxDailyMissions) return false;
    return true;
  });
  if (candidates.length === 0) return [];
  const avg = candidates.reduce((s, c) => s + c.xpTotal, 0) / candidates.length;
  return candidates.map((child) => {
    const load = fairnessLoad(state, child.id, occurrence);
    const xpFactor = (avg + 200) / (child.xpTotal + 200);
    const weight = xpFactor / (1 + 0.8 * load);
    return { child, weight, load };
  });
}

export function autoAssignMission(draft: AppState, mission: Mission): MissionProgress | null {
  const occurrence = occurrenceKeyFor(mission.frequency);
  if (activeProgressFor(draft, mission.id, occurrence).length > 0) return null;
  const today = toDateKey();
  if (mission.startDate > today) return null;
  if (mission.frequency === 'once' && mission.dueDate && mission.dueDate < today) return null;
  const weighted = autoWeights(draft, mission);
  if (weighted.length === 0) return null;
  const total = weighted.reduce((s, w) => s + w.weight, 0);
  let roll = Math.random() * total;
  let picked = weighted[0];
  for (const w of weighted) {
    roll -= w.weight;
    if (roll <= 0) {
      picked = w;
      break;
    }
  }
  const now = new Date().toISOString();
  const progress: MissionProgress = {
    id: uid('p'),
    missionId: mission.id,
    salonId: mission.salonId,
    childId: picked.child.id,
    occurrence,
    status: 'reserved',
    assignedBy: 'auto',
    reservedAt: now,
    xpAwarded: false,
    history: [{ at: now, label: 'Attribuée automatiquement' }],
  };
  draft.progress.push(progress);
  notify(draft, {
    salonId: mission.salonId,
    type: 'new_mission',
    title: 'Nouvelle mission',
    body: `« ${mission.title} » t’a été attribuée.`,
    link: '/enfant/missions',
    targets: { childIds: [picked.child.id] },
  });
  return progress;
}

export function runAutoAssignment(salonId: ID, missionId?: ID): number {
  return transact((draft) => {
    const missions = draft.missions.filter((m) => m.salonId === salonId && m.mode === 'auto' && !m.archived && (!missionId || m.id === missionId));
    let count = 0;
    missions.forEach((m) => {
      if (autoAssignMission(draft, m)) count += 1;
    });
    return count;
  });
}

function assignDirect(draft: AppState, mission: Mission) {
  const occurrence = occurrenceKeyFor(mission.frequency);
  const now = new Date().toISOString();
  mission.assignedChildIds.forEach((childId) => {
    const child = draft.children.find((c) => c.id === childId && c.salonId === mission.salonId);
    if (!child) return;
    if (childProgressFor(draft, mission.id, childId, occurrence)) return;
    draft.progress.push({
      id: uid('p'),
      missionId: mission.id,
      salonId: mission.salonId,
      childId,
      occurrence,
      status: 'reserved',
      assignedBy: 'parent',
      reservedAt: now,
      xpAwarded: false,
      history: [{ at: now, label: 'Attribuée par un parent' }],
    });
  });
  // Retire les réservations non terminées des enfants qui ne sont plus concernés.
  draft.progress = draft.progress.filter((p) => {
    if (p.missionId !== mission.id || p.status !== 'reserved' || mission.assignedChildIds.includes(p.childId)) return true;
    return false;
  });
}

export interface MissionInput {
  mandatory?: boolean;
  slots?: Slot[];
  slotConfig?: Mission['slotConfig'];
  title: string;
  description: string;
  illustration: string;
  category: Mission['category'];
  difficulty: Mission['difficulty'];
  xp: number;
  durationMinutes: number;
  startDate: string;
  dueDate?: string;
  frequency: Mission['frequency'];
  mode: Mission['mode'];
  maxParticipants: number;
  assignedChildIds: ID[];
  validation: Mission['validation'];
}

function validateMissionInput(input: MissionInput): string | null {
  if (!input.title.trim()) return 'Le nom de la mission est obligatoire.';
  if (!input.mandatory && (!Number.isFinite(input.xp) || input.xp < 5 || input.xp > 1000)) return 'Les XP doivent être compris entre 5 et 1000.';
  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes < 1) return 'Indique une durée estimée.';
  if (!input.startDate) return 'Indique une date de début.';
  if (input.mode === 'limited' && (!input.maxParticipants || input.maxParticipants < 1)) return 'Indique le nombre de places.';
  if (input.mode === 'direct' && input.assignedChildIds.length === 0) return 'Choisis au moins un enfant.';
  if (input.frequency === 'once' && input.dueDate && input.dueDate < input.startDate) return 'L’échéance doit être postérieure au début.';
  return null;
}

export function saveMission(input: MissionInput, id?: ID): Result<Mission> {
  const state = getState();
  const session = state.session;
  if (!session) return err('Connecte-toi d’abord.');
  if (id ? !canAct(state, 'editMissions') : !canAct(state, 'createMissions')) return err('Permission insuffisante.');
  const invalid = validateMissionInput(input);
  if (invalid) return err(invalid);

  const res = transact((draft) => {
    const clean: MissionInput = { ...input, title: input.title.trim(), description: input.description.trim(), dueDate: input.dueDate || undefined };
    if (id) {
      const mission = draft.missions.find((m) => m.id === id);
      if (!mission || mission.salonId !== session.salonId) return err('Mission introuvable.');
      Object.assign(mission, clean);
      if (mission.mode === 'direct') assignDirect(draft, mission);
      if (mission.mode === 'auto') autoAssignMission(draft, mission);
      return ok(mission);
    }
    const mission: Mission = {
      id: uid('m'),
      salonId: session.salonId,
      createdAt: new Date().toISOString(),
      createdBy: session.accountId,
      ...clean,
    };
    draft.missions.unshift(mission);
    if (mission.mode === 'direct') assignDirect(draft, mission);
    if (mission.mode === 'auto') {
      autoAssignMission(draft, mission);
    } else {
      const targets = mission.mode === 'direct' ? mission.assignedChildIds : draft.children.filter((c) => c.salonId === mission.salonId).map((c) => c.id);
      notify(draft, {
        salonId: mission.salonId,
        type: 'new_mission',
        title: 'Nouvelle mission',
        body: `« ${mission.title} » est disponible : ${mission.xp} XP.`,
        link: '/enfant/missions',
        targets: { childIds: targets },
      });
    }
    return ok(mission);
  });
  return res;
}

export function deleteMission(id: ID): Result {
  if (!canAct(getState(), 'deleteMissions')) return err('Permission insuffisante.');
  return transact((draft) => {
    const mission = draft.missions.find((m) => m.id === id);
    if (!mission || mission.salonId !== draft.session?.salonId) return err('Mission introuvable.');
    draft.missions = draft.missions.filter((m) => m.id !== id);
    draft.progress = draft.progress.filter((p) => p.missionId !== id);
    return ok();
  });
}

export function archiveMission(id: ID, archived: boolean): Result {
  if (!canAct(getState(), 'editMissions')) return err('Permission insuffisante.');
  return transact((draft) => {
    const mission = draft.missions.find((m) => m.id === id);
    if (!mission) return err('Mission introuvable.');
    mission.archived = archived;
    return ok();
  });
}

// ---------------------------------------------------------------------------
// Enfants
// ---------------------------------------------------------------------------

export interface ChildInput {
  firstName: string;
  avatar: AvatarConfig;
  restrictions: ChildRestrictions;
}

export function saveChild(input: ChildInput, id?: ID): Result<Child> {
  const state = getState();
  const session = state.session;
  if (!session || !canAct(state, 'manageChildren')) return err('Seul un parent peut gérer les enfants.');
  if (!input.firstName.trim()) return err('Le prénom est obligatoire.');
  return transact((draft) => {
    if (id) {
      const child = draft.children.find((c) => c.id === id && c.salonId === session.salonId);
      if (!child) return err('Enfant introuvable.');
      child.firstName = input.firstName.trim();
      child.avatar = input.avatar;
      child.restrictions = input.restrictions;
      const account = draft.accounts.find((a) => a.id === child.accountId);
      if (account) {
        account.firstName = child.firstName;
        account.avatar = child.avatar;
      }
      return ok(child);
    }
    const child: Child = {
      id: uid('ch'),
      salonId: session.salonId,
      firstName: input.firstName.trim(),
      avatar: input.avatar,
      xpTotal: 0,
      xpBalance: 0,
      restrictions: input.restrictions ?? defaultRestrictions(),
      createdAt: new Date().toISOString(),
    };
    draft.children.push(child);
    return ok(child);
  });
}

export function deleteChild(id: ID): Result {
  const state = getState();
  if (state.session?.role !== 'parent') return err('Seul un parent peut supprimer un enfant.');
  return transact((draft) => {
    const child = draft.children.find((c) => c.id === id && c.salonId === draft.session?.salonId);
    if (!child) return err('Enfant introuvable.');
    draft.children = draft.children.filter((c) => c.id !== id);
    draft.progress = draft.progress.filter((p) => p.childId !== id);
    draft.purchases = draft.purchases.filter((p) => p.childId !== id);
    draft.xpLedger = draft.xpLedger.filter((e) => e.childId !== id);
    draft.missions.forEach((m) => {
      m.assignedChildIds = m.assignedChildIds.filter((c) => c !== id);
    });
    draft.rewards.forEach((r) => {
      r.allowedChildIds = r.allowedChildIds.filter((c) => c !== id);
    });
    if (child.accountId) {
      const account = draft.accounts.find((a) => a.id === child.accountId);
      if (account) {
        account.memberships = account.memberships.filter((m) => m.salonId !== child.salonId);
        account.childId = undefined;
      }
    }
    return ok();
  });
}

/** Crée un accès de connexion pour un enfant ajouté par un parent. */
export function createChildAccess(childId: ID): Result {
  const state = getState();
  if (!canAct(state, 'manageChildren')) return err('Seul un parent peut créer un accès.');
  return transact((draft) => {
    const child = draft.children.find((c) => c.id === childId && c.salonId === draft.session?.salonId);
    if (!child) return err('Enfant introuvable.');
    if (child.accountId) return err('Cet enfant a déjà un accès.');
    const account = {
      id: uid('acc'),
      firstName: child.firstName,
      email: `${child.firstName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'enfant'}.${child.id.slice(-4)}@enfant.foyer-quest`,
      passwordHash: '',
      role: 'child' as Role,
      avatar: child.avatar,
      childId: child.id,
      memberships: [{ salonId: child.salonId, role: 'child' as Role }],
      activeSalonId: child.salonId,
      prefs: defaultNotificationPrefs(),
      createdAt: new Date().toISOString(),
    };
    draft.accounts.push(account);
    child.accountId = account.id;
    return ok();
  });
}

function isOnTime(p: MissionProgress, m: Mission | undefined): boolean {
  if (!m || !p.completedAt) return false;
  const done = new Date(p.completedAt);
  if (m.frequency === 'once') return m.dueDate ? toDateKey(done) <= m.dueDate : true;
  if (m.frequency === 'daily') return p.occurrence === `d:${toDateKey(done)}`;
  if (m.frequency === 'weekly') return p.occurrence === `w:${isoWeekOf(done)}`;
  return p.occurrence === `m:${done.getFullYear()}-${String(done.getMonth() + 1).padStart(2, '0')}`;
}

function isoWeekOf(d: Date): string {
  return occurrenceKeyFor('weekly', d).slice(2);
}

export interface ChildStats {
  completed: number;
  pending: number;
  reserved: number;
  toCorrect: number;
  onTime: number;
  streak: number;
  categories: number;
  rewards: number;
  xpWeek: number;
  xpMonth: number;
  level: number;
  byCategory: { category: Mission['category']; count: number }[];
}

export function childStats(state: AppState, childId: ID): ChildStats {
  const child = state.children.find((c) => c.id === childId);
  const mine = state.progress.filter((p) => p.childId === childId);
  const completed = mine.filter((p) => p.status === 'validated');
  const missionOf = (p: MissionProgress) => state.missions.find((m) => m.id === p.missionId);
  const onTime = completed.filter((p) => isOnTime(p, missionOf(p))).length;

  const days = new Set(completed.map((p) => toDateKey(new Date(p.validatedAt ?? p.completedAt ?? p.reservedAt))));
  let streak = 0;
  const cursor = new Date();
  if (!days.has(toDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(toDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const byCategoryMap = new Map<Mission['category'], number>();
  completed.forEach((p) => {
    const m = missionOf(p);
    if (m) byCategoryMap.set(m.category, (byCategoryMap.get(m.category) ?? 0) + 1);
  });

  return {
    completed: completed.length,
    pending: mine.filter((p) => p.status === 'pending').length,
    reserved: mine.filter((p) => p.status === 'reserved').length,
    toCorrect: mine.filter((p) => p.status === 'to_correct').length,
    onTime,
    streak,
    categories: byCategoryMap.size,
    rewards: state.purchases.filter((p) => p.childId === childId && p.status === 'accepted').length,
    xpWeek: xpSince(state, childId, startOfWeek()),
    xpMonth: xpSince(state, childId, startOfMonth()),
    level: child ? levelFromXp(child.xpTotal) : 1,
    byCategory: [...byCategoryMap.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count),
  };
}

// ---------------------------------------------------------------------------
// Récompenses
// ---------------------------------------------------------------------------

export interface RewardInput {
  name: string;
  illustration: string;
  description: string;
  price: number;
  quantity: number;
  conditions: string;
  allowedChildIds: ID[];
  validation: Reward['validation'];
}

export function saveReward(input: RewardInput, id?: ID): Result<Reward> {
  const state = getState();
  const session = state.session;
  if (!session || !canAct(state, 'manageRewards')) return err('Seul un parent peut gérer la boutique.');
  if (!input.name.trim()) return err('Le nom de la récompense est obligatoire.');
  if (!Number.isFinite(input.price) || input.price < 1) return err('Le prix doit être d’au moins 1 XP.');
  return transact((draft) => {
    const clean = { ...input, name: input.name.trim(), description: input.description.trim(), conditions: input.conditions.trim() };
    if (id) {
      const reward = draft.rewards.find((r) => r.id === id && r.salonId === session.salonId);
      if (!reward) return err('Récompense introuvable.');
      Object.assign(reward, clean);
      return ok(reward);
    }
    const reward: Reward = { id: uid('r'), salonId: session.salonId, createdAt: new Date().toISOString(), ...clean };
    draft.rewards.unshift(reward);
    return ok(reward);
  });
}

export function deleteReward(id: ID): Result {
  if (!canAct(getState(), 'manageRewards')) return err('Permission insuffisante.');
  return transact((draft) => {
    draft.rewards = draft.rewards.filter((r) => r.id !== id);
    return ok();
  });
}

export function pendingSpend(state: AppState, childId: ID): number {
  return state.purchases.filter((p) => p.childId === childId && p.status === 'pending').reduce((s, p) => s + p.price, 0);
}

export function purchaseReward(rewardId: ID, childId: ID): Result<{ status: PurchaseStatus }> {
  if (relayed('buy', rewardId)) return err(SENT);
  const before = earnedCustomBadgeIds(getState(), childId);
  const fresh: CustomBadge[] = [];
  const res = transact((draft) => {
    const reward = draft.rewards.find((r) => r.id === rewardId);
    const child = draft.children.find((c) => c.id === childId);
    if (!reward || !child || reward.salonId !== child.salonId) return err('Récompense introuvable.');
    if (reward.quantity === 0) return err('Cette récompense est épuisée.');
    if (reward.allowedChildIds.length > 0 && !reward.allowedChildIds.includes(child.id)) return err('Cette récompense n’est pas disponible pour toi.');
    if (!child.restrictions.canBuyRewards) return err('Les achats sont désactivés pour ce profil.');
    if (child.restrictions.maxRewardPrice > 0 && reward.price > child.restrictions.maxRewardPrice) return err('Cette récompense dépasse la limite fixée par tes parents.');
    if (reward.price > child.xpBalance - pendingSpend(draft, child.id)) return err('Tu n’as pas assez d’XP pour cette récompense.');
    if (draft.purchases.some((p) => p.rewardId === reward.id && p.childId === child.id && p.status === 'pending')) return err('Une demande est déjà en cours pour cette récompense.');

    const now = new Date().toISOString();
    const purchase: Purchase = { id: uid('pu'), salonId: reward.salonId, rewardId: reward.id, childId: child.id, price: reward.price, status: 'pending', createdAt: now };
    draft.purchases.unshift(purchase);

    if (reward.validation === 'auto') {
      purchase.status = 'accepted';
      purchase.resolvedAt = now;
      purchase.resolvedBy = 'auto';
      child.xpBalance = Math.max(0, child.xpBalance - reward.price);
      if (reward.quantity > 0) reward.quantity -= 1;
      draft.xpLedger.push({ id: uid('x'), salonId: reward.salonId, childId: child.id, amount: -reward.price, kind: 'reward', label: `Récompense : ${reward.name}`, refKey: `purchase:${purchase.id}`, createdAt: now });
      notify(draft, { salonId: reward.salonId, type: 'reward_decision', title: 'Récompense obtenue !', body: `« ${reward.name} » est à toi.`, link: '/enfant/boutique', targets: { childIds: [child.id] } });
      notify(draft, { salonId: reward.salonId, type: 'reward_request', title: 'Récompense achetée', body: `${child.firstName} a obtenu « ${reward.name} » (${reward.price} XP).`, link: '/parent/recompenses', targets: { roles: ['parent'] } });
      fresh.push(...notifyNewBadges(draft, child.id, before));
      return ok({ status: 'accepted' as PurchaseStatus });
    }

    notify(draft, {
      salonId: reward.salonId,
      type: 'reward_request',
      title: 'Récompense demandée',
      body: `${child.firstName} souhaite « ${reward.name} » (${reward.price} XP).`,
      link: '/parent/recompenses',
      targets: { roles: ['parent'] },
    });
    return ok({ status: 'pending' as PurchaseStatus });
  });
  if (res.ok && res.value.status === 'accepted') celebrate.reward('');
  if (res.ok && fresh.length > 0) celebrateBadges(fresh);
  return res;
}

export function resolvePurchase(purchaseId: ID, decision: 'accept' | 'refuse', comment?: string): Result {
  const state = getState();
  if (!canAct(state, 'manageRewards')) return err('Seul un parent peut valider les achats.');
  const prePurchase = state.purchases.find((p) => p.id === purchaseId);
  const before = prePurchase ? earnedCustomBadgeIds(state, prePurchase.childId) : new Set<ID>();
  const fresh: CustomBadge[] = [];
  const res = transact((draft) => {
    const purchase = draft.purchases.find((p) => p.id === purchaseId);
    if (!purchase || purchase.status !== 'pending') return err('Demande introuvable ou déjà traitée.');
    const reward = draft.rewards.find((r) => r.id === purchase.rewardId);
    const child = draft.children.find((c) => c.id === purchase.childId);
    if (!reward || !child) return err('Récompense introuvable.');
    const now = new Date().toISOString();
    const clean = comment?.trim() || undefined;
    purchase.resolvedAt = now;
    purchase.resolvedBy = draft.session?.accountId;
    purchase.comment = clean;

    if (decision === 'accept') {
      if (reward.quantity === 0) return err('Cette récompense est épuisée.');
      if (child.xpBalance < purchase.price) return err(`${child.firstName} n’a plus assez d’XP pour cette récompense.`);
      purchase.status = 'accepted';
      child.xpBalance -= purchase.price;
      if (reward.quantity > 0) reward.quantity -= 1;
      draft.xpLedger.push({ id: uid('x'), salonId: purchase.salonId, childId: child.id, amount: -purchase.price, kind: 'reward', label: `Récompense : ${reward.name}`, refKey: `purchase:${purchase.id}`, createdAt: now });
      notify(draft, { salonId: purchase.salonId, type: 'reward_decision', title: 'Récompense acceptée', body: `« ${reward.name} » est validée.${clean ? ` ${clean}` : ''}`, link: '/enfant/boutique', targets: { childIds: [child.id] } });
      fresh.push(...notifyNewBadges(draft, child.id, before));
      return ok();
    }
    purchase.status = 'refused';
    notify(draft, { salonId: purchase.salonId, type: 'reward_decision', title: 'Récompense refusée', body: `« ${reward.name} » n’a pas été accordée.${clean ? ` ${clean}` : ''}`, link: '/enfant/boutique', targets: { childIds: [child.id] } });
    return ok();
  });
  if (res.ok && fresh.length > 0) celebrateBadges(fresh);
  return res;
}

// ---------------------------------------------------------------------------
// Espaces et invitations
// ---------------------------------------------------------------------------

export function findInvite(state: AppState, code: string): { salon: Salon; role: Role } | null {
  const clean = code.trim().toUpperCase();
  if (!clean) return null;
  for (const salon of state.salons) {
    const invite = salon.invites.find((i) => i.code.toUpperCase() === clean);
    if (invite) return { salon, role: invite.role };
  }
  return null;
}

export function createSalonInDraft(draft: AppState, name: string, ownerId: ID): Salon {
  const prefix = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 8) || 'FOYER';
  const salon: Salon = {
    id: uid('salon'),
    name,
    invites: [
      { code: generateCode(`${prefix}-E`), role: 'child' },
      { code: generateCode(`${prefix}-D`), role: 'educator' },
      { code: generateCode(`${prefix}-P`), role: 'parent' },
    ],
    settings: {
      leaderboard: true,
      leaderboardPeriod: 'week',
      reminders: { enabled: true, morning: '07:30', afternoon: '16:30', evening: '19:00' },
      defaultValidation: 'parent',
    },
    createdAt: new Date().toISOString(),
    createdBy: ownerId,
  };
  draft.salons.push(salon);
  salon.invites.forEach((i) => { i.changedAt = new Date().toISOString(); });
  return salon;
}

export function createSalon(name: string): Result<Salon> {
  const state = getState();
  const session = state.session;
  if (!session || session.role !== 'parent') return err('Seul un parent peut créer un espace.');
  if (!name.trim()) return err('Donne un nom à ton espace.');
  return transact((draft) => {
    const account = draft.accounts.find((a) => a.id === session.accountId);
    if (!account) return err('Compte introuvable.');
    const salon = createSalonInDraft(draft, name.trim(), account.id);
    account.memberships.push({ salonId: salon.id, role: 'parent' });
    account.activeSalonId = salon.id;
    draft.session = { ...session, salonId: salon.id };
    return ok(salon);
  });
}

export function updateSalon(salonId: ID, patch: { name?: string; settings?: Partial<SalonSettings> }): Result {
  const state = getState();
  if (state.session?.role !== 'parent' || state.session.salonId !== salonId) return err('Seul un parent administrateur peut modifier ce espace.');
  return transact((draft) => {
    const salon = draft.salons.find((s) => s.id === salonId);
    if (!salon) return err('Espace introuvable.');
    if (patch.name !== undefined) {
      if (!patch.name.trim()) return err('Le nom du espace est obligatoire.');
      salon.name = patch.name.trim();
    }
    if (patch.settings) salon.settings = { ...salon.settings, ...patch.settings };
    return ok();
  });
}

export function regenerateInvite(salonId: ID, role: Role): Result<string> {
  const state = getState();
  if (state.session?.role !== 'parent' || state.session.salonId !== salonId) return err('Seul un parent administrateur peut gérer les invitations.');
  return transact((draft) => {
    const salon = draft.salons.find((s) => s.id === salonId);
    if (!salon) return err('Espace introuvable.');
    const prefix = salon.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z]/g, '')
      .toUpperCase()
      .slice(0, 8) || 'FOYER';
    const letter = role === 'child' ? 'E' : role === 'educator' ? 'D' : 'P';
    const last = salon.invites.find((i) => i.role === role)?.changedAt;
    const next = last ? Date.parse(last) + 7 * 864e5 : 0;
    if (Date.now() < next + 3e5) return err(`Ce code pourra être changé à partir du ${new Date(next).toLocaleDateString('fr-FR')}.`);
    const code = generateCode(`${prefix}-${letter}`);
    const invite = salon.invites.find((i) => i.role === role);
    if (invite) Object.assign(invite, { code, changedAt: new Date().toISOString() });
    else salon.invites.push({ code, role, changedAt: new Date().toISOString() });
    return ok(code);
  });
}

export function joinWithCode(code: string): Result<Salon> {
  const state = getState();
  const session = state.session;
  if (!session) return err('Connecte-toi d’abord.');
  return transact((draft) => {
    const found = findInvite(draft, code);
    if (!found) return err('Code d’invitation introuvable.');
    const account = draft.accounts.find((a) => a.id === session.accountId);
    if (!account) return err('Compte introuvable.');
    if (account.role !== found.role) return err(`Ce code est réservé au profil « ${found.role === 'child' ? 'Enfant' : found.role === 'educator' ? 'Éducateur' : 'Parent'} ».`);
    if (account.memberships.some((m) => m.salonId === found.salon.id)) return err('Tu es déjà membre de ce espace.');
    account.memberships.push({ salonId: found.salon.id, role: found.role });
    account.activeSalonId = found.salon.id;
    if (found.role === 'child') {
      // Évite les doublons : réutilise le profil existant si le compte en a déjà un dans cet espace.
      let child = draft.children.find((c) => c.salonId === found.salon.id && c.accountId === account.id);
      if (!child) {
        // Relie un profil créé par un parent (même prénom, sans accès) si possible.
        child =
          draft.children.find((c) => c.salonId === found.salon.id && !c.accountId && c.firstName.toLowerCase() === account.firstName.toLowerCase()) ??
          {
            id: uid('ch'),
            salonId: found.salon.id,
            accountId: account.id,
            firstName: account.firstName,
            avatar: account.avatar ?? { skin: 1, hair: 0, hairColor: 1, eyes: 0, mouth: 1, extra: 0, bg: 1 },
            xpTotal: 0,
            xpBalance: 0,
            restrictions: defaultRestrictions(),
            createdAt: new Date().toISOString(),
          };
        if (!draft.children.some((c) => c.id === child!.id)) draft.children.push(child);
        child.accountId = account.id;
      }
      account.childId = child.id;
      draft.session = { accountId: account.id, role: 'child', salonId: found.salon.id, childId: child.id };
    } else {
      if (found.role === 'educator') {
        draft.educatorAccess.push({
          id: uid('edu'),
          salonId: found.salon.id,
          accountId: account.id,
          permissions: defaultEducatorPermissions(),
          createdAt: new Date().toISOString(),
          invitedBy: found.salon.createdBy,
        });
      }
      draft.session = { accountId: account.id, role: found.role, salonId: found.salon.id };
    }
    notify(draft, { salonId: found.salon.id, type: 'system', title: 'Nouveau membre', body: `${account.firstName} a rejoint « ${found.salon.name} ».`, targets: { roles: ['parent'] } });
    return ok(found.salon);
  });
}

export function switchSalon(salonId: ID): Result {
  return transact((draft) => {
    const session = draft.session;
    if (!session) return err('Connecte-toi d’abord.');
    const account = draft.accounts.find((a) => a.id === session.accountId);
    const membership = account?.memberships.find((m) => m.salonId === salonId);
    if (!account || !membership) return err('Tu n’es pas membre de ce espace.');
    account.activeSalonId = salonId;
    let childId: ID | undefined;
    if (membership.role === 'child') {
      const child = draft.children.find((c) => c.salonId === salonId && c.accountId === account.id);
      if (!child) return err('Profil enfant introuvable dans ce espace.');
      childId = child.id;
      account.childId = child.id;
    }
    draft.session = { accountId: account.id, role: membership.role, salonId, childId };
    return ok();
  });
}

export function deleteSalon(salonId: ID): Result {
  const state = getState();
  if (state.session?.role !== 'parent' || state.session.salonId !== salonId) return err('Seul un parent administrateur peut supprimer ce espace.');
  const account = state.accounts.find((a) => a.id === state.session?.accountId);
  if (account && account.memberships.filter((m) => m.role === 'parent').length <= 1) return err('Tu dois garder au moins un espace.');
  return transact((draft) => {
    draft.salons = draft.salons.filter((s) => s.id !== salonId);
    const removedChildren = draft.children.filter((c) => c.salonId === salonId).map((c) => c.id);
    draft.children = draft.children.filter((c) => c.salonId !== salonId);
    draft.missions = draft.missions.filter((m) => m.salonId !== salonId);
    draft.progress = draft.progress.filter((p) => p.salonId !== salonId);
    draft.rewards = draft.rewards.filter((r) => r.salonId !== salonId);
    draft.badges = draft.badges.filter((b) => b.salonId !== salonId);
    draft.purchases = draft.purchases.filter((p) => p.salonId !== salonId);
    draft.xpLedger = draft.xpLedger.filter((e) => e.salonId !== salonId);
    draft.notifications = draft.notifications.filter((n) => n.salonId !== salonId);
    draft.educatorAccess = draft.educatorAccess.filter((e) => e.salonId !== salonId);
    draft.accounts.forEach((a) => {
      a.memberships = a.memberships.filter((m) => m.salonId !== salonId);
      if (a.childId && removedChildren.includes(a.childId)) a.childId = undefined;
    });
    const me = draft.accounts.find((a) => a.id === draft.session?.accountId);
    const next = me?.memberships[0];
    if (me && next) {
      me.activeSalonId = next.salonId;
      draft.session = { accountId: me.id, role: next.role, salonId: next.salonId };
    } else {
      draft.session = null;
    }
    return ok();
  });
}

// ---------------------------------------------------------------------------
// Éducateurs
// ---------------------------------------------------------------------------

export interface EducatorInput {
  firstName: string;
  email: string;
  permissions: EducatorPermissions;
  expiresAt?: string;
}

export function inviteEducator(salonId: ID, input: EducatorInput): Result<{ temporaryPassword?: string }> {
  const state = getState();
  if (state.session?.role !== 'parent' || state.session.salonId !== salonId) return err('Seul un parent peut inviter un éducateur.');
  const email = input.email.trim().toLowerCase();
  if (!email.includes('@')) return err('Adresse e-mail invalide.');
  if (!input.firstName.trim()) return err('Le prénom est obligatoire.');
  return transact((draft) => {
    let account = draft.accounts.find((a) => a.email.toLowerCase() === email);
    let temporaryPassword: string | undefined;
    if (account && account.role !== 'educator') return err('Ce compte existe déjà avec un autre rôle.');
    if (!account) {
      temporaryPassword = `fq-${Math.random().toString(36).slice(2, 8)}`;
      const created: Account = {
        id: uid('acc'),
        firstName: input.firstName.trim(),
        email,
        passwordHash: hashPassword(temporaryPassword),
        role: 'educator',
        memberships: [],
        prefs: defaultNotificationPrefs(),
        createdAt: new Date().toISOString(),
      };
      draft.accounts.push(created);
      account = created;
    }
    if (!account.memberships.some((m) => m.salonId === salonId)) account.memberships.push({ salonId, role: 'educator' });
    if (!account.activeSalonId) account.activeSalonId = salonId;
    const existing = draft.educatorAccess.find((e) => e.accountId === account!.id && e.salonId === salonId);
    if (existing) {
      existing.permissions = input.permissions;
      existing.expiresAt = input.expiresAt || undefined;
    } else {
      draft.educatorAccess.push({
        id: uid('edu'),
        salonId,
        accountId: account.id,
        permissions: input.permissions,
        expiresAt: input.expiresAt || undefined,
        createdAt: new Date().toISOString(),
        invitedBy: draft.session!.accountId,
      });
    }
    notify(draft, {
      salonId,
      type: 'system',
      title: 'Accès éducateur',
      body: `${account.firstName} a désormais accès à ce espace.`,
      targets: { accountIds: [account.id], roles: ['parent'] },
    });
    return ok({ temporaryPassword });
  });
}

export function updateEducatorAccess(accessId: ID, patch: { permissions?: EducatorPermissions; expiresAt?: string }): Result {
  const state = getState();
  if (state.session?.role !== 'parent') return err('Seul un parent peut modifier les accès.');
  return transact((draft) => {
    const access = draft.educatorAccess.find((e) => e.id === accessId && e.salonId === draft.session?.salonId);
    if (!access) return err('Accès introuvable.');
    if (patch.permissions) access.permissions = patch.permissions;
    if (patch.expiresAt !== undefined) access.expiresAt = patch.expiresAt || undefined;
    return ok();
  });
}

export function removeEducatorAccess(accessId: ID): Result {
  const state = getState();
  if (state.session?.role !== 'parent') return err('Seul un parent peut retirer un accès.');
  return transact((draft) => {
    const access = draft.educatorAccess.find((e) => e.id === accessId && e.salonId === draft.session?.salonId);
    if (!access) return err('Accès introuvable.');
    draft.educatorAccess = draft.educatorAccess.filter((e) => e.id !== accessId);
    const account = draft.accounts.find((a) => a.id === access.accountId);
    if (account) account.memberships = account.memberships.filter((m) => m.salonId !== access.salonId);
    return ok();
  });
}

// ---------------------------------------------------------------------------
// Authentification (simulée, locale)
// ---------------------------------------------------------------------------

export interface Profile {
  accountId: ID;
  salonId: ID;
  salonName: string;
  role: Role;
  childId?: ID;
}

export function profilesOf(state: AppState, accountId: ID): Profile[] {
  const account = state.accounts.find((a) => a.id === accountId);
  if (!account) return [];
  return account.memberships
    .map((m): Profile | null => {
      const salon = state.salons.find((s) => s.id === m.salonId);
      if (!salon) return null;
      const child = m.role === 'child' ? state.children.find((c) => c.salonId === m.salonId && c.accountId === account.id) : undefined;
      return { accountId: account.id, salonId: m.salonId, salonName: salon.name, role: m.role, childId: child?.id };
    })
    .filter((p): p is Profile => p !== null);
}

function setSessionFor(draft: AppState, accountId: ID, salonId: ID) {
  const account = draft.accounts.find((a) => a.id === accountId);
  const membership = account?.memberships.find((m) => m.salonId === salonId);
  if (!account || !membership) return false;
  account.activeSalonId = salonId;
  const child = membership.role === 'child' ? draft.children.find((c) => c.salonId === salonId && c.accountId === account.id) : undefined;
  if (child) account.childId = child.id;
  draft.session = { accountId, role: membership.role, salonId, childId: child?.id };
  return true;
}

export function selectProfile(accountId: ID, salonId: ID): Result {
  return transact((draft) => (setSessionFor(draft, accountId, salonId) ? ok() : err('Profil introuvable.')));
}

export function registerParent(input: { firstName: string; email: string; password: string; salonName: string }): Result {
  const email = input.email.trim().toLowerCase();
  if (!input.firstName.trim()) return err('Le prénom est obligatoire.');
  if (!email.includes('@') || !email.includes('.')) return err('Adresse e-mail invalide.');
  if (input.password.length < 6) return err('Le mot de passe doit contenir au moins 6 caractères.');
  if (!input.salonName.trim()) return err('Donne un nom à ton premier espace familial.');
  return transact((draft) => {
    if (draft.accounts.some((a) => a.email.toLowerCase() === email)) return err('Un compte existe déjà avec cette adresse e-mail.');
    const account: Account = {
      id: uid('acc'),
      firstName: input.firstName.trim(),
      email,
      passwordHash: hashPassword(input.password),
      role: 'parent',
      memberships: [],
      prefs: defaultNotificationPrefs(),
      createdAt: new Date().toISOString(),
    };
    draft.accounts.push(account);
    const salon = createSalonInDraft(draft, input.salonName.trim(), account.id);
    account.memberships.push({ salonId: salon.id, role: 'parent' });
    account.activeSalonId = salon.id;
    draft.session = { accountId: account.id, role: 'parent', salonId: salon.id };
    draft.introSeen = true;
    draft.onboardingSeen = true;
    return ok();
  });
}

export function registerChild(input: { firstName: string; avatar: AvatarConfig; code: string }): Result {
  if (!input.firstName.trim()) return err('Le prénom est obligatoire.');
  return transact((draft) => {
    const found = findInvite(draft, input.code);
    if (!found) return err('Code d’invitation introuvable. Demande le code à un parent.');
    if (found.role !== 'child') return err('Ce code n’est pas un code enfant.');
    const firstName = input.firstName.trim();
    // Relie un profil déjà créé par un parent (même prénom, sans accès) ou crée un nouveau profil.
    let child = draft.children.find((c) => c.salonId === found.salon.id && !c.accountId && c.firstName.toLowerCase() === firstName.toLowerCase());
    if (child) {
      child.avatar = input.avatar;
    } else {
      child = {
        id: uid('ch'),
        salonId: found.salon.id,
        firstName,
        avatar: input.avatar,
        xpTotal: 0,
        xpBalance: 0,
        restrictions: defaultRestrictions(),
        createdAt: new Date().toISOString(),
      };
      draft.children.push(child);
    }
    const account = {
      id: uid('acc'),
      firstName,
      email: `${firstName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'enfant'}.${child.id.slice(-4)}@enfant.foyer-quest`,
      passwordHash: '',
      role: 'child' as Role,
      avatar: input.avatar,
      childId: child.id,
      memberships: [{ salonId: found.salon.id, role: 'child' as Role }],
      activeSalonId: found.salon.id,
      prefs: defaultNotificationPrefs(),
      createdAt: new Date().toISOString(),
    };
    draft.accounts.push(account);
    child.accountId = account.id;
    draft.session = { accountId: account.id, role: 'child', salonId: found.salon.id, childId: child.id };
    draft.introSeen = true;
    draft.onboardingSeen = true;
    notify(draft, { salonId: found.salon.id, type: 'system', title: 'Nouveau membre', body: `${firstName} a rejoint « ${found.salon.name} ».`, targets: { roles: ['parent'] } });
    return ok();
  });
}

/** Crée un compte enfant sans espace : le code d’espace pourra être saisi juste après (optionnel). */
export function registerChildAccount(input: { firstName: string; avatar: AvatarConfig }): Result<{ accountId: ID }> {
  if (!input.firstName.trim()) return err('Le prénom est obligatoire.');
  return transact((draft) => {
    const firstName = input.firstName.trim();
    const account: Account = {
      id: uid('acc'),
      firstName,
      email: `${firstName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'enfant'}.${Date.now().toString(36).slice(-4)}@enfant.foyer-quest`,
      passwordHash: '',
      role: 'child',
      avatar: input.avatar,
      memberships: [],
      prefs: defaultNotificationPrefs(),
      createdAt: new Date().toISOString(),
    };
    draft.accounts.push(account);
    draft.introSeen = true;
    draft.onboardingSeen = true;
    return ok({ accountId: account.id });
  });
}

/** Rattache un compte enfant existant (sans espace) à un espace via son code enfant. */
export function attachChildToSalon(accountId: ID, code: string): Result {
  return transact((draft) => {
    const account = draft.accounts.find((a) => a.id === accountId);
    if (!account || account.role !== 'child') return err('Compte enfant introuvable.');
    const found = findInvite(draft, code);
    if (!found) return err('Code d’espace introuvable. Demande le code à un parent.');
    if (found.role !== 'child') return err('Ce code n’est pas un code enfant.');
    if (account.memberships.some((m) => m.salonId === found.salon.id)) {
      setSessionFor(draft, account.id, found.salon.id);
      return ok();
    }
    let child = draft.children.find((c) => c.salonId === found.salon.id && !c.accountId && c.firstName.toLowerCase() === account.firstName.toLowerCase());
    if (!child) {
      child = {
        id: uid('ch'),
        salonId: found.salon.id,
        accountId: account.id,
        firstName: account.firstName,
        avatar: account.avatar ?? { skin: 1, hair: 0, hairColor: 1, eyes: 0, mouth: 1, extra: 0, bg: 1 },
        xpTotal: 0,
        xpBalance: 0,
        restrictions: defaultRestrictions(),
        createdAt: new Date().toISOString(),
      };
      draft.children.push(child);
    } else {
      child.accountId = account.id;
      if (account.avatar) child.avatar = account.avatar;
    }
    account.memberships.push({ salonId: found.salon.id, role: 'child' });
    account.activeSalonId = found.salon.id;
    account.childId = child.id;
    draft.session = { accountId: account.id, role: 'child', salonId: found.salon.id, childId: child.id };
    notify(draft, { salonId: found.salon.id, type: 'system', title: 'Nouveau membre', body: `${account.firstName} a rejoint « ${found.salon.name} ».`, targets: { roles: ['parent'] } });
    return ok();
  });
}

export function loginWithEmail(email: string, password: string): Result<{ accountId: ID; profiles: Profile[] }> {
  const state = getState();
  const account = state.accounts.find((a) => a.email.toLowerCase() === email.trim().toLowerCase());
  if (!account || !account.passwordHash || account.passwordHash !== hashPassword(password)) return err('E-mail ou mot de passe incorrect.');
  const profiles = profilesOf(state, account.id);
  if (profiles.length === 0) return err('Ce compte n’est rattaché à aucun espace.');
  return ok({ accountId: account.id, profiles });
}

/** Connexion d'un enfant : code du espace + choix de son profil. */
export function childProfilesForCode(code: string): { salon: Salon; children: Child[] } | null {
  const state = getState();
  const found = findInvite(state, code);
  if (!found || found.role !== 'child') return null;
  return { salon: found.salon, children: state.children.filter((c) => c.salonId === found.salon.id && !!c.accountId) };
}

export function loginAsChild(code: string, childId: ID): Result {
  const state = getState();
  const found = findInvite(state, code);
  if (!found || found.role !== 'child') return err('Code enfant invalide.');
  const child = state.children.find((c) => c.id === childId && c.salonId === found.salon.id && !!c.accountId);
  if (!child || !child.accountId) return err('Profil introuvable.');
  return transact((draft) => (setSessionFor(draft, child.accountId!, found.salon.id) ? ok() : err('Profil introuvable.')));
}

export function demoLogin(accountId: ID): Result {
  const state = getState();
  const profiles = profilesOf(state, accountId);
  if (profiles.length === 0) return err('Profil de démonstration introuvable.');
  const account = state.accounts.find((a) => a.id === accountId);
  const preferred = profiles.find((p) => p.salonId === account?.activeSalonId) ?? profiles[0];
  return selectProfile(accountId, preferred.salonId);
}

export function logout() {
  transact((draft) => {
    draft.session = null;
  });
}

export function updateAccount(patch: { firstName?: string; avatar?: AvatarConfig }): Result {
  if (patch.avatar) relayed('avatar', 'me', JSON.stringify(patch.avatar));
  return transact((draft) => {
    const account = draft.accounts.find((a) => a.id === draft.session?.accountId);
    if (!account) return err('Compte introuvable.');
    if (patch.firstName !== undefined) {
      if (!patch.firstName.trim()) return err('Le prénom est obligatoire.');
      account.firstName = patch.firstName.trim();
      if (account.childId) {
        const child = draft.children.find((c) => c.id === account.childId);
        if (child) child.firstName = account.firstName;
      }
    }
    if (patch.avatar) {
      account.avatar = patch.avatar;
      // En ligne, account.childId n’existe pas : on retrouve aussi l’enfant par son compte.
      const own = draft.children.find((c) => c.id === account.childId || c.accountId === account.id);
      if (own) own.avatar = patch.avatar;
    }
    return ok();
  });
}

export function updatePrefs(prefs: NotificationPrefs): Result {
  return transact((draft) => {
    const account = draft.accounts.find((a) => a.id === draft.session?.accountId);
    if (!account) return err('Compte introuvable.');
    account.prefs = prefs;
    return ok();
  });
}

export function markNotificationRead(id: ID) {
  transact((draft) => {
    const accountId = draft.session?.accountId;
    const n = draft.notifications.find((x) => x.id === id);
    if (n && accountId && !n.readBy.includes(accountId)) n.readBy.push(accountId);
  });
}

export function markAllRead() {
  transact((draft) => {
    const accountId = draft.session?.accountId;
    if (!accountId) return;
    notificationsFor(draft, accountId).forEach((n) => {
      if (!n.readBy.includes(accountId)) n.readBy.push(accountId);
    });
  });
}

export function clearNotifications() {
  transact((draft) => {
    const accountId = draft.session?.accountId;
    if (!accountId) return;
    const visible = new Set(notificationsFor(draft, accountId).map((n) => n.id));
    draft.notifications = draft.notifications.filter((n) => !visible.has(n.id));
  });
}

export function sendFamilyMessage(title: string, body: string): Result {
  const state = getState();
  if (!canAct(state, 'sendNotifications')) return err('Permission insuffisante.');
  if (!title.trim() || !body.trim()) return err('Écris un titre et un message.');
  return transact((draft) => {
    notify(draft, { salonId: draft.session!.salonId, type: 'system', title: title.trim(), body: body.trim(), targets: { roles: ['parent', 'child', 'educator'] } });
    return ok();
  });
}

// ---------------------------------------------------------------------------
// Rappels (matin, après-midi, soir) et échéances
// ---------------------------------------------------------------------------

const REMINDER_SLOTS: { key: 'morning' | 'afternoon' | 'evening'; label: string; body: string }[] = [
  { key: 'morning', label: 'Rappel du matin', body: 'Découvre les missions du jour et lance ton aventure !' },
  { key: 'afternoon', label: 'Rappel de l’après-midi', body: 'Il reste des missions à terminer avant ce soir.' },
  { key: 'evening', label: 'Rappel du soir', body: 'Vérifie tes missions avant d’aller dormir.' },
];

/** À appeler chaque minute côté client : crée les rappels arrivés à échéance. */
export function runReminders(): string | null {
  const state = getState();
  const session = state.session;
  if (!session) return null;
  const salon = state.salons.find((s) => s.id === session.salonId);
  if (!salon || !salon.settings.reminders.enabled) return null;
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const slot = REMINDER_SLOTS.find((s) => salon.settings.reminders[s.key] === hhmm);
  if (!slot) return null;
  const key = `${toDateKey(now)}-${slot.key}-${salon.id}`;
  if (state.ui.lastReminderKey === key) return null;
  transact((draft) => {
    draft.ui.lastReminderKey = key;
    notify(draft, { salonId: salon.id, type: 'reminder', title: slot.label, body: slot.body, link: '/enfant/missions', targets: { roles: ['child'] } });
  });
  return slot.label;
}

export function runDeadlineReminders(): number {
  const state = getState();
  const session = state.session;
  if (!session) return 0;
  const today = toDateKey();
  const key = `${today}-${session.salonId}`;
  if (state.ui.lastDeadlineKey === key) return 0;
  const soon = state.progress.filter((p) => {
    if (p.salonId !== session.salonId || p.status !== 'reserved') return false;
    const mission = state.missions.find((m) => m.id === p.missionId);
    if (!mission || !mission.dueDate) return false;
    return mission.dueDate >= today && mission.dueDate <= toDateKey(new Date(Date.now() + 86400000));
  });
  transact((draft) => {
    draft.ui.lastDeadlineKey = key;
    soon.forEach((p) => {
      const mission = draft.missions.find((m) => m.id === p.missionId);
      const dueDate = mission?.dueDate;
      if (!mission || !dueDate) return;
      notify(draft, {
        salonId: p.salonId,
        type: 'reminder',
        title: 'Échéance proche',
        body: `« ${mission.title} » doit être terminée avant le ${formatShortDate(dueDate)}.`,
        link: '/enfant/missions',
        targets: { childIds: [p.childId] },
      });
    });
  });
  return soon.length;
}

/** Lance les attributions automatiques de la période en cours (une fois par jour et par salon). */
export function runDailyMaintenance() {
  const state = getState();
  const session = state.session;
  if (!session) return;
  const key = `${toDateKey()}-${session.salonId}`;
  if (state.ui.lastAutoRun === key) return;
  transact((draft) => {
    draft.ui.lastAutoRun = key;
    draft.missions
      .filter((m) => m.salonId === session.salonId && m.mode === 'auto' && !m.archived)
      .forEach((m) => autoAssignMission(draft, m));
    draft.missions
      .filter((m) => m.salonId === session.salonId && m.mode === 'direct' && !m.archived)
      .forEach((m) => assignDirect(draft, m));
  });
  runDeadlineReminders();
}

export function missionProgressSummary(state: AppState, mission: Mission) {
  const occurrence = occurrenceKeyFor(mission.frequency);
  const active = activeProgressFor(state, mission.id, occurrence);
  return {
    occurrence,
    active,
    taken: active.length,
    slots: missionSlots(mission),
    pending: active.filter((p) => p.status === 'pending').length,
  };
}

// ---------------------------------------------------------------------------
// Badges personnalisés (créés par les parents, mesurables)
// ---------------------------------------------------------------------------

export interface CustomBadgeInput {
  name: string;
  description: string;
  illustration: string;
  metric: BadgeMetric;
  threshold: number;
}

export function customBadgesFor(state: AppState, salonId: ID): CustomBadge[] {
  return state.badges.filter((b) => b.salonId === salonId);
}

/** Valeur mesurée d'un enfant pour une métrique de badge. */
export function badgeMetricValue(state: AppState, childId: ID, metric: BadgeMetric): number {
  const child = state.children.find((c) => c.id === childId);
  if (!child) return 0;
  const stats = childStats(state, childId);
  switch (metric) {
    case 'xp_total':
      return child.xpTotal;
    case 'level':
      return levelFromXp(child.xpTotal);
    case 'missions_done':
      return stats.completed;
    case 'missions_ontime':
      return stats.onTime;
    case 'streak_days':
      return stats.streak;
    case 'categories':
      return stats.categories;
    case 'rewards_earned':
      return stats.rewards;
    case 'xp_week':
      return stats.xpWeek;
    case 'xp_month':
      return stats.xpMonth;
    default:
      return 0;
  }
}

export function isCustomBadgeEarned(state: AppState, badge: CustomBadge, childId: ID): boolean {
  return badgeMetricValue(state, childId, badge.metric) >= badge.threshold;
}

export function earnedCustomBadgeIds(state: AppState, childId: ID): Set<ID> {
  const child = state.children.find((c) => c.id === childId);
  if (!child) return new Set();
  const ids = new Set<ID>();
  state.badges
    .filter((b) => b.salonId === child.salonId)
    .forEach((b) => {
      if (child.earnedBadges?.[b.id] || isCustomBadgeEarned(state, b, childId)) ids.add(b.id);
    });
  return ids;
}

export function badgeProgressFor(state: AppState, badge: CustomBadge, childId: ID): { value: number; threshold: number; ratio: number; earned: boolean } {
  const value = badgeMetricValue(state, childId, badge.metric);
  return { value, threshold: badge.threshold, ratio: badge.threshold > 0 ? Math.min(1, value / badge.threshold) : 1, earned: Boolean(state.children.find((c) => c.id === childId)?.earnedBadges?.[badge.id]) || value >= badge.threshold };
}

function notifyNewBadges(draft: AppState, childId: ID, before: Set<ID>): CustomBadge[] {
  const child = draft.children.find((c) => c.id === childId);
  if (!child) return [];
  const fresh: CustomBadge[] = [];
  draft.badges
    .filter((b) => b.salonId === child.salonId)
    .forEach((b) => {
      if (!before.has(b.id) && isCustomBadgeEarned(draft, b, childId)) fresh.push(b);
    });
  // Verrouille tous les badges acquis, même si la statistique redescend ensuite.
  const record = (child.earnedBadges ??= {});
  [...before, ...fresh.map((b) => b.id)].forEach((id) => (record[id] ??= new Date().toISOString()));
  const ctx = { child, ...childStats(draft, childId), level: levelFromXp(child.xpTotal) };
  BADGES.forEach((b) => { if (b.test(ctx)) record[b.id] ??= new Date().toISOString(); });
  fresh.forEach((b) => {
    notify(draft, {
      salonId: child.salonId,
      type: 'level_up',
      title: `Badge « ${b.name} » débloqué !`,
      body: `${child.firstName} a gagné le badge « ${b.name} ».`,
      link: '/enfant/personnage',
      targets: { childIds: [child.id] },
    });
  });
  return fresh;
}

function celebrateBadges(fresh: CustomBadge[]) {
  if (fresh[0]) celebrate.badge(fresh.map((b) => b.name).join(', '));
  fresh.forEach((b, i) => {
    setTimeout(() => toast.success(`Badge débloqué : ${b.name}`, b.description || 'Nouveau badge gagné !'), 1200 + i * 1400);
  });
}

export function saveCustomBadge(input: CustomBadgeInput, id?: ID): Result<CustomBadge> {
  const state = getState();
  const session = state.session;
  if (!session) return err('Connecte-toi d’abord.');
  if (!canAct(state, 'manageChildren')) return err('Seul un parent peut gérer les badges.');
  if (!input.name.trim()) return err('Le nom du badge est obligatoire.');
  if (!Number.isFinite(input.threshold) || input.threshold < 1 || input.threshold > 100000) return err('Le palier doit être compris entre 1 et 100 000.');
  const fresh: CustomBadge[] = [];
  const res = transact((draft) => {
    const clean = { name: input.name.trim(), description: input.description.trim(), illustration: input.illustration || 'star', metric: input.metric, threshold: Math.round(input.threshold) };
    if (id) {
      const badge = draft.badges.find((b) => b.id === id && b.salonId === session.salonId);
      if (!badge) return err('Badge introuvable.');
      Object.assign(badge, clean);
      // Revérifie les enfants : un palier abaissé peut débloquer le badge.
      draft.children
        .filter((c) => c.salonId === session.salonId)
        .forEach((c) => {
          const before = new Set<ID>();
          // Si le badge était déjà gagné avant, on ne renotifie pas : on compare au seuil précédent en l'ignorant ici.
          if (isCustomBadgeEarned(draft, badge, c.id)) {
            const alreadyNotified = draft.notifications.some(
              (n) => n.type === 'level_up' && n.title.includes(badge.name) && notificationRecipients(draft, n).some((accId) => draft.children.find((x) => x.id === c.id)?.accountId === accId),
            );
            if (!alreadyNotified) {
              notify(draft, {
                salonId: c.salonId,
                type: 'level_up',
                title: `Badge « ${badge.name} » débloqué !`,
                body: `${c.firstName} a gagné le badge « ${badge.name} ».`,
                link: '/enfant/personnage',
                targets: { childIds: [c.id] },
              });
              fresh.push(badge);
            }
          }
          void before;
        });
      return ok(badge);
    }
    const badge: CustomBadge = { id: uid('cb'), salonId: session.salonId, createdAt: new Date().toISOString(), createdBy: session.accountId, ...clean };
    draft.badges.unshift(badge);
    draft.children
      .filter((c) => c.salonId === session.salonId && isCustomBadgeEarned(draft, badge, c.id))
      .forEach((c) => {
        notify(draft, {
          salonId: c.salonId,
          type: 'level_up',
          title: `Badge « ${badge.name} » débloqué !`,
          body: `${c.firstName} a gagné le badge « ${badge.name} ».`,
          link: '/enfant/personnage',
          targets: { childIds: [c.id] },
        });
        fresh.push(badge);
      });
    return ok(badge);
  });
  if (res.ok && fresh.length > 0) celebrateBadges([fresh[0]]);
  return res;
}

export function deleteCustomBadge(id: ID): Result {
  if (!canAct(getState(), 'manageChildren')) return err('Seul un parent peut supprimer un badge.');
  return transact((draft) => {
    const badge = draft.badges.find((b) => b.id === id && b.salonId === draft.session?.salonId);
    if (!badge) return err('Badge introuvable.');
    draft.badges = draft.badges.filter((b) => b.id !== id);
    return ok();
  });
}

export { levelProgress, parseDateKey };
