'use client';

// Stockage local centralisé.
// L'application passe uniquement par ce module : remplacer `repository` par une
// implémentation distante (API + synchronisation) suffit pour ajouter une vraie
// synchronisation multi-appareils plus tard, sans toucher aux vues.
import { useSyncExternalStore } from 'react';
import { AppState, SCHEMA_VERSION } from './types';
import { buildDemoState } from './demo-data';
import { toast } from './events';

const STORAGE_KEY = 'foyer-quest:state:v1';

export interface DataRepository {
  load(): AppState | null;
  save(state: AppState): void;
  clear(): void;
}

class LocalStorageRepository implements DataRepository {
  load(): AppState | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return normalizeState(parsed);
    } catch (e) {
      console.error('[foyer-quest] lecture du stockage local impossible', e);
      return null;
    }
  }

  save(state: AppState): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  clear(): void {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

export const repository: DataRepository = new LocalStorageRepository();

export function emptyState(): AppState {
  const now = new Date().toISOString();
  return {
    version: SCHEMA_VERSION,
    introSeen: false,
    onboardingSeen: false,
    accounts: [],
    salons: [],
    children: [],
    missions: [],
    progress: [],
    rewards: [],
    badges: [],
    purchases: [],
    xpLedger: [],
    notifications: [],
    educatorAccess: [],
    session: null,
    ui: { demoPush: false },
    meta: { createdAt: now, updatedAt: now },
  };
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** Valide et complète un état importé. Renvoie null si la structure est inutilisable. */
export function normalizeState(input: unknown): AppState | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  const source = (raw.state && typeof raw.state === 'object' ? raw.state : raw) as Record<string, unknown>;
  if (!Array.isArray(source.accounts) || !Array.isArray(source.salons)) return null;

  const base = emptyState();
  const state: AppState = {
    ...base,
    ...(source as Partial<AppState>),
    version: SCHEMA_VERSION,
    accounts: asArray(source.accounts),
    salons: asArray(source.salons),
    children: asArray(source.children),
    missions: asArray(source.missions),
    progress: asArray(source.progress),
    rewards: asArray(source.rewards),
    badges: asArray(source.badges),
    purchases: asArray(source.purchases),
    xpLedger: asArray(source.xpLedger),
    notifications: asArray(source.notifications),
    educatorAccess: asArray(source.educatorAccess),
    ui: { ...base.ui, ...((source.ui as object) || {}) },
    meta: { ...base.meta, ...((source.meta as object) || {}) },
  };

  // Une session invalide est simplement ignorée.
  if (state.session) {
    const account = state.accounts.find((a) => a.id === state.session?.accountId);
    const salon = state.salons.find((s) => s.id === state.session?.salonId);
    if (!account || !salon) state.session = null;
  }
  return state;
}

let state: AppState | null = null;
const listeners = new Set<() => void>();
const serverSnapshot = emptyState();

function ensureLoaded(): AppState {
  if (state) return state;
  const stored = repository.load();
  const initial = stored ?? buildDemoState();
  state = initial;
  if (!stored && typeof window !== 'undefined') {
    try {
      repository.save(initial);
    } catch (e) {
      console.error('[foyer-quest] sauvegarde initiale impossible', e);
    }
  }
  return initial;
}

export function getState(): AppState {
  return ensureLoaded();
}

function notifyListeners() {
  listeners.forEach((l) => l());
}

export function replaceState(next: AppState) {
  state = next;
  try {
    repository.save(next);
  } catch (e) {
    console.error('[foyer-quest] sauvegarde impossible', e);
    toast.error('Sauvegarde impossible', 'Le stockage local est plein ou bloqué par le navigateur.');
  }
  notifyListeners();
}

/** Applique une modification immuable (copie profonde puis mutation du brouillon). */
export function setState(mutator: (draft: AppState) => void) {
  const draft = structuredClone(ensureLoaded());
  mutator(draft);
  draft.meta.updatedAt = new Date().toISOString();
  replaceState(draft);
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getServerSnapshot(): AppState {
  return serverSnapshot;
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, getServerSnapshot);
}

// Synchronisation entre onglets du même navigateur (il ne s'agit pas d'une
// synchronisation entre appareils : les données restent locales).
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    const next = repository.load();
    if (next) {
      state = next;
      notifyListeners();
    }
  });
}

export function exportState(): string {
  return JSON.stringify(
    {
      app: 'foyer-quest',
      version: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      state: ensureLoaded(),
    },
    null,
    2,
  );
}

export function importState(json: string): { ok: true } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(json);
    const next = normalizeState(parsed);
    if (!next) return { ok: false, error: 'Fichier JSON non reconnu comme une sauvegarde FOYER QUEST.' };
    replaceState(next);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Le fichier n’est pas un JSON valide.' };
  }
}

export function loadDemoState() {
  replaceState(buildDemoState());
}

export function resetState() {
  replaceState(emptyState());
}

export function storageSizeKb(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? '';
    return Math.round((raw.length * 2) / 1024);
  } catch {
    return 0;
  }
}
