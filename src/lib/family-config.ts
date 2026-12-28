import type { AppState, ID } from './types';

type Item = Record<string, unknown> & { id: string; salonId?: string; title?: string; name?: string };
type Lists = Record<'missions' | 'rewards' | 'badges', Item[]>;
const KEYS = ['missions', 'rewards', 'badges'] as const;

export function exportFamily(state: AppState, salonId: ID): string {
  const all = state as unknown as Lists;
  const salon = state.salons.find((s) => s.id === salonId)!;
  const { tempRule: _t, challenge: _c, ...settings } = salon.settings;
  const data = Object.fromEntries(KEYS.map((k) => [k, all[k].filter((i) => i.salonId === salonId && !i.archived)]));
  return JSON.stringify({ kind: 'foyer-quest-config', settings, data });
}

/** Ajoute la configuration au foyer. Les éléments de même nom ne sont pas recopiés. */
export function importFamily(draft: AppState, salonId: ID, json: string, newId: (prefix: string) => string, today: string): number {
  const c = JSON.parse(json);
  const salon = draft.salons.find((s) => s.id === salonId);
  if (c.kind !== 'foyer-quest-config' || !c.data || !c.settings || !salon) throw new Error('Fichier non reconnu');
  const all = draft as unknown as Lists;
  const ids = new Map<string, string>();
  const label = (i: Item) => String(i.title ?? i.name).trim().toLowerCase();
  let added = 0;
  for (const k of KEYS) for (const i of (c.data[k] ?? []) as Item[]) {
    const same = all[k].find((x) => x.salonId === salonId && !x.archived && label(x) === label(i));
    const id = same?.id ?? newId(k[0]);
    ids.set(i.id, id);
    if (same) continue;
    const extra = k === 'missions'
      ? { assignedChildIds: [], mode: i.mode === 'direct' ? 'first_come' : i.mode, startDate: today, dueDate: undefined }
      : k === 'rewards' ? { allowedChildIds: [] } : {};
    all[k].push({ ...i, ...extra, id, salonId });
    added++;
  }
  const rules = (c.settings.houseRules ?? []) as { id: string; text: string; missionIds: string[] }[];
  const mine = salon.settings.houseRules ?? [];
  const categories = [...new Set([...(salon.settings.categories ?? []), ...(c.settings.categories ?? [])])];
  salon.settings = {
    ...salon.settings,
    ...c.settings,
    ...(categories.length ? { categories } : {}),
    houseRules: [...mine, ...rules.filter((r) => !mine.some((m) => m.text === r.text)).map((r) => ({ ...r, id: newId('r'), missionIds: r.missionIds.map((i) => ids.get(i)).filter((i): i is string => !!i) }))],
  };
  return added;
}
