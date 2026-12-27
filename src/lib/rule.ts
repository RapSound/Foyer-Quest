import type { AppState, ID } from './types';
/** Règle temporaire du foyer : null dès qu'elle est expirée. */
export function activeRule(state: AppState, salonId: ID) {
  const r = state.salons.find((s) => s.id === salonId)?.settings.tempRule;
  return r && Date.parse(r.until) > Date.now() ? r : null;
}
