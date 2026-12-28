'use client';
import { rememberAccount } from './known';
import { toast } from './events';
// Synchronisation du foyer avec Firebase (Auth + Firestore).
import { useSyncExternalStore } from 'react';
import { onAuthStateChanged, signOut, deleteUser, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, where, onSnapshot, runTransaction, setDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { auth, db } from './firebase';
import { emptyState, getState, normalizeState, replaceState, setState, subscribe } from './store';
import { completeMission, createSalonInDraft, missionSlots, purchaseReward, setBookingHook, setChildRelay } from './domain';
import { AppState, AvatarConfig, Slot, Invite, Role, defaultNotificationPrefs, defaultRestrictions, defaultEducatorPermissions } from './types';

export interface Profile { role: Role; familyId: string; firstName: string; email: string; familyName?: string }
type Status = 'loading' | 'out' | 'noprofile' | 'ready' | 'error';

let status: Status = 'loading';
let started = false;
let familyId = '';
let last = '';
let codes: string[] = [];
interface Booking { uid: string; missionId: string; occurrence: string; slot: Slot | ''; at: string }
let bookings = new Map<string, Booking>();
let stops: (() => void)[] = [];
const listeners = new Set<() => void>();

function setStatus(s: Status) { status = s; listeners.forEach((l) => l()); }
export function useCloudStatus() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => status,
    () => 'loading' as Status,
  );
}
function fail(e: unknown) { console.error('[foyer-quest] synchronisation', e); setStatus('error'); }
function clearLocal() { replaceState({ ...emptyState(), introSeen: true, onboardingSeen: true }); }

let alive: Set<string> | null = null;
/** Retire les comptes dont la fiche a disparu de la base (identifiants Firebase uniquement). */
function prune(s: AppState) {
  if (!alive) return;
  const gone = new Set(s.accounts.filter((a) => /^[A-Za-z0-9]{28}$/.test(a.id) && !alive!.has(a.id)).map((a) => a.id));
  if (!gone.size) return;
  const kids = new Set(s.children.filter((c) => c.accountId && gone.has(c.accountId)).map((c) => c.id));
  s.accounts = s.accounts.filter((a) => !gone.has(a.id));
  s.children = s.children.filter((c) => !kids.has(c.id));
  s.progress = s.progress.filter((p) => !kids.has(p.childId));
  s.purchases = s.purchases.filter((p) => !kids.has(p.childId));
  s.educatorAccess = s.educatorAccess.filter((x) => !gone.has(x.accountId));
}

/** Ajoute à l’état les réservations faites directement par les enfants. */
function merge(s: AppState) {
  s.progress = s.progress.filter((p) => !(p.id.includes('~') && p.status === 'reserved' && p.assignedBy === 'self' && !bookings.has(p.id)));
  for (const [id, b] of bookings) {
    const child = s.children.find((c) => c.accountId === b.uid);
    if (!child || s.progress.some((p) => p.id === id) || !s.missions.some((m) => m.id === b.missionId)) continue;
    s.progress.push({ id, missionId: b.missionId, salonId: familyId, childId: child.id, occurrence: b.occurrence, slot: b.slot || undefined,
      status: 'reserved', assignedBy: 'self', reservedAt: b.at, xpAwarded: false, history: [{ at: b.at, label: 'Réservée' }] });
  }
}

function push() {
  const s = getState();
  if (!familyId || !s.session || s.session.role === 'child') return;
  // Le document partagé (lisible par les enfants) ne contient que les codes enfant.
  const data = JSON.stringify({
    ...s, session: null,
    progress: s.progress.filter((p) => !(p.status === 'reserved' && bookings.has(p.id))),
    accounts: s.accounts.map((a) => ({ ...a, passwordHash: '' })),
    salons: s.salons.map((x) => ({ ...x, invites: x.invites.filter((i) => i.role === 'child') })),
  });
  const parent = s.session.role === 'parent';
  const invites = parent ? s.salons.find((x) => x.id === familyId)?.invites ?? [] : [];
  const key = data + JSON.stringify(invites);
  if (key === last) return;
  last = key;
  const batch = writeBatch(db);
  if (parent) {
    for (const i of invites) if (!codes.includes(i.code)) {
      batch.set(doc(db, 'invites', i.code), { familyId, role: i.role });
      batch.set(doc(db, 'families', familyId, 'rotation', i.role), { code: i.code, at: serverTimestamp() });
    }
    const next = invites.map((i) => i.code);
    for (const c of codes) if (!next.includes(c)) batch.delete(doc(db, 'invites', c));
    codes = next;
    batch.set(doc(db, 'families', familyId, 'private', 'codes'), { invites });
    // Membres retirés (enfant supprimé, éducateur écarté) : on coupe leur accès côté serveur.
    const me = auth.currentUser?.uid;
    for (const a of s.accounts) {
      if (a.id !== me && a.id !== familyId && !a.memberships.some((m) => m.salonId === familyId)) {
        batch.set(doc(db, 'families', familyId, 'revoked', a.id), { at: serverTimestamp() });
      }
    }
  }
  // Une réservation terminée rejoint le document du foyer : on libère sa fiche.
  if (parent) for (const p of s.progress) {
    if (p.status !== 'reserved' && bookings.has(p.id)) batch.delete(doc(db, 'families', familyId, 'bookings', p.id));
  }
  batch.set(doc(db, 'families', familyId), { data, updatedAt: serverTimestamp() });
  batch.commit().catch(fail);
}

/** Sans fiche d'accès, canAct() refuse tout : on la crée ou on reprend celle préparée par le parent. */
function ensureEducatorAccess(s: AppState, uid: string, family: string) {
  const member = (a: AppState['accounts'][number]) => a.memberships.some((m) => m.salonId === family);
  const mine = s.accounts.find((a) => a.id === uid);
  if (mine && !member(mine)) return; // accès retiré : on ne le recrée pas
  const email = auth.currentUser?.email?.toLowerCase();
  const invited = s.accounts.find((a) => a.id !== uid && a.role === 'educator' && !!email && a.email.toLowerCase() === email && member(a));
  const prepared = invited && s.educatorAccess.find((e) => e.accountId === invited.id && e.salonId === family);
  if (invited && prepared) {
    s.educatorAccess = s.educatorAccess.filter((e) => !(e.accountId === uid && e.salonId === family));
    prepared.accountId = uid;
    s.accounts = s.accounts.filter((a) => a.id !== invited.id);
  } else if (!s.educatorAccess.some((e) => e.accountId === uid && e.salonId === family)) {
    s.educatorAccess.push({
      id: `edu_${uid}`, salonId: family, accountId: uid, permissions: defaultEducatorPermissions(),
      createdAt: new Date().toISOString(), invitedBy: family,
    });
  }
}

/** Ajoute le compte connecté au foyer s'il n'y figure pas encore. */
function ensureMember(s: AppState, uid: string, p: Profile) {
  if (!s.salons.some((x) => x.id === p.familyId)) {
    createSalonInDraft(s, p.familyName || 'Mon foyer', uid).id = p.familyId;
  }
  if (p.role === 'educator') ensureEducatorAccess(s, uid, p.familyId);
  if (s.accounts.some((a) => a.id === uid)) return;
  const createdAt = new Date().toISOString();
  s.accounts.push({
    id: uid, firstName: p.firstName, email: p.email, passwordHash: '', role: p.role,
    memberships: [{ salonId: p.familyId, role: p.role }], activeSalonId: p.familyId,
    prefs: defaultNotificationPrefs(), createdAt,
  });
  if (p.role === 'child') {
    const existing = s.children.find((c) => !c.accountId && c.firstName.toLowerCase() === p.firstName.toLowerCase());
    if (existing) existing.accountId = uid;
    else s.children.push({
      id: `ch_${uid}`, salonId: p.familyId, accountId: uid, firstName: p.firstName,
      avatar: { skin: 1, hair: 0, hairColor: 1, eyes: 0, mouth: 1, extra: 0, bg: 1 },
      xpTotal: 0, xpBalance: 0, restrictions: defaultRestrictions(), createdAt,
    });
  }
}

interface Request { uid: string; type: 'join' | 'reserve' | 'complete' | 'buy' | 'avatar' | 'release'; a?: string; b?: string; name?: string }

/** Côté parent : réclame chaque demande (une seule fois), puis l’applique avec les règles métier. */
function watchRequests(family: string) {
  return onSnapshot(collection(db, 'families', family, 'requests'), (snap) => {
    snap.docs.forEach(async (d) => {
      const r = d.data() as Request;
      try {
        const mine = await runTransaction(db, async (t) => {
          if (!(await t.get(d.ref)).exists()) return false;
          t.delete(d.ref);
          return true;
        });
        if (!mine || familyId !== family) return;
      } catch (e) { return console.error('[foyer-quest] demande', e); }
      if (r.type === 'join') {
        return setState((s) => ensureMember(s, r.uid, { role: 'child', familyId: family, firstName: r.name ?? 'Enfant', email: '' }));
      }
      if (r.type === 'avatar') {
        let avatar: AvatarConfig;
        try { avatar = JSON.parse(r.b ?? ''); } catch { return; }
        return setState((s) => {
          const account = s.accounts.find((a) => a.id === r.uid);
          const kid = s.children.find((c) => c.accountId === r.uid);
          if (account) account.avatar = avatar;
          if (kid) kid.avatar = avatar;
        });
      }
      // Le profil enfant vient du compte authentifié, jamais de la demande.
      const child = getState().children.find((c) => c.accountId === r.uid);
      if (!child || !r.a) return;
      if (r.type === 'complete') completeMission(r.a, child.id, r.b);
      else if (r.type === 'buy') purchaseReward(r.a, child.id);
    });
  }, fail);
}

function watchFamily(uid: string, p: Profile) {
  let listening = false;
  return onSnapshot(doc(db, 'families', p.familyId), { includeMetadataChanges: true }, async (snap) => {
    if (snap.metadata.hasPendingWrites || snap.metadata.fromCache) return;
    const remote = snap.data() as { data: string } | undefined;
    let secret: Invite[] | undefined;
    if (p.role === 'parent') {
      try {
        secret = (await getDoc(doc(db, 'families', p.familyId, 'private', 'codes'))).data()?.invites;
      } catch (e) { return fail(e); }
      if (auth.currentUser?.uid !== uid) return;
    }
    const s = remote ? normalizeState(JSON.parse(remote.data))
      : p.role === 'parent' && p.familyId === uid ? emptyState() : null;
    if (!s) return fail('foyer introuvable');
    familyId = p.familyId;
    last = remote ? remote.data + JSON.stringify(secret ?? []) : '';
    codes = secret?.map((i) => i.code) ?? [];
    if (p.role === 'child' && !s.accounts.some((a) => a.id === uid)) {
      // Refusé sans gravité si la demande d’arrivée attend déjà.
      setDoc(doc(db, 'families', p.familyId, 'requests', `join_${uid}`), { uid, type: 'join', name: p.firstName }).catch(() => {});
    }
    ensureMember(s, uid, p);
    const salon = s.salons.find((x) => x.id === p.familyId);
    if (salon && secret) salon.invites = secret;
    const child = s.children.find((c) => c.accountId === uid);
    s.session = { accountId: uid, role: p.role, salonId: p.familyId, childId: child?.id };
    s.introSeen = true;
    s.onboardingSeen = true;
    merge(s);
    try {
      const waiting = p.role === 'child' ? localStorage.getItem(`fq-avatar-${uid}`) : null;
      if (waiting && child) {
        if (JSON.stringify(child.avatar) === waiting) localStorage.removeItem(`fq-avatar-${uid}`);
        else {
          child.avatar = JSON.parse(waiting);
          const mine = s.accounts.find((a) => a.id === uid);
          if (mine) mine.avatar = child.avatar;
        }
      }
    } catch { /* photo en attente illisible */ }
    prune(s);
    replaceState(s);
    const email = auth.currentUser?.email;
    if (email) rememberAccount({ email, name: p.firstName, role: p.role });
    if (listening) return;
    listening = true;
    if (p.role === 'parent') stops.push(onSnapshot(query(collection(db, 'users'), where('familyId', '==', p.familyId)), { includeMetadataChanges: true }, (list) => {
      if (list.metadata.fromCache) return;
      alive = new Set(list.docs.map((d) => d.id));
      setState(prune);
    }, (err) => console.warn('[foyer-quest] comptes', err)));
    let first = true;
    stops.push(onSnapshot(collection(db, 'families', p.familyId, 'bookings'), (list) => {
      bookings = new Map(list.docs.map((d) => [d.id, d.data() as Booking]));
      setState(merge);
      if (!first) return;
      first = false;
      setStatus('ready');
      if (p.role === 'parent') stops.push(watchRequests(p.familyId));
    }, fail));
  }, fail);
}

export function startCloud() {
  if (started) return;
  started = true;
  subscribe(push);
  setBookingHook((p, cancelled) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const ref = doc(db, 'families', familyId, 'bookings', p.id);
    if (cancelled) { deleteDoc(ref).catch(() => toast.error('Annulation impossible', 'Demande à un parent.')); return; }
    // Plusieurs places : deux enfants peuvent viser le même numéro, on essaie alors les suivants.
    const mission = getState().missions.find((m) => m.id === p.missionId);
    const places = mission ? missionSlots(mission, p.slot) : 1;
    const base = p.id.slice(0, p.id.lastIndexOf('~'));
    const data = { uid, missionId: p.missionId, occurrence: p.occurrence, slot: p.slot ?? '', at: p.reservedAt };
    // Retire la réservation locale provisoire puis relit la liste du serveur.
    const resync = () => setState((st) => { st.progress = st.progress.filter((x) => x.id !== p.id); merge(st); });
    const attempt = async () => {
      for (let n = 0; n < places; n++) {
        const id = `${base}~${n}`;
        if (id !== p.id && bookings.has(id)) continue;
        try {
          await setDoc(doc(db, 'families', familyId, 'bookings', id), data);
          if (id !== p.id) resync();
          return;
        } catch { /* place prise */ }
      }
      toast.error('Réservation refusée', 'Quelqu’un l’a peut-être prise avant toi.');
      resync();
    };
    void attempt();
  });
  setChildRelay((type, a, b) => {
    const uid = auth.currentUser?.uid;
    // La photo reste affichée sur cet appareil tant qu’un parent n’a pas traité la demande.
    if (uid && type === 'avatar' && b) try { localStorage.setItem(`fq-avatar-${uid}`, b); } catch { /* stockage plein */ }
    if (uid) addDoc(collection(db, 'families', familyId, 'requests'), { uid, type, a, ...(b ? { b } : {}) }).catch(fail);
  });
  onAuthStateChanged(auth, (user) => {
    stops.forEach((stop) => stop());
    stops = [];
    familyId = '';
    alive = null;
    user?.reload().catch((err) => { if (['auth/user-not-found', 'auth/user-token-expired', 'auth/user-disabled'].includes(err.code)) void signOut(auth); });
    bookings = new Map();
    if (!user) { clearLocal(); return setStatus('out'); }
    setStatus('loading');
    let watching = false;
    stops.push(onSnapshot(doc(db, 'users', user.uid), { includeMetadataChanges: true }, (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      if (!snap.exists()) { if (!snap.metadata.fromCache) { if (watching) void signOut(auth); else setStatus('noprofile'); } return; }
      if (watching) return;
      watching = true;
      stops.push(watchFamily(user.uid, snap.data() as Profile));
    }, fail));
  });
}

export function cloudLogout() { return signOut(auth); }

/** Supprime le compte connecté. Le fondateur supprime aussi le foyer et les fiches de ses membres. */
export async function deleteAccount(password: string) {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Reconnecte-toi.');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  const family = familyId;
  stops.forEach((stop) => stop());
  stops = [];
  familyId = '';
  if (user.uid === family) {
    const members = await getDocs(query(collection(db, 'users'), where('familyId', '==', family)));
    for (const d of members.docs) if (d.id !== user.uid) await deleteDoc(d.ref);
    for (const c of codes) await deleteDoc(doc(db, 'invites', c));
    await deleteDoc(doc(db, 'families', family, 'private', 'codes'));
    await deleteDoc(doc(db, 'families', family));
  }
  await deleteDoc(doc(db, 'users', user.uid));
  await deleteUser(user);
}
