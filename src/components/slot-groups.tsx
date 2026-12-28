import React from 'react';
import { SLOTS, type Slot } from '@/lib/types';

export const slotFor = (p: { slot?: Slot }, m: { slots?: Slot[] }) => p.slot ?? (m.slots?.length === 1 ? m.slots[0] : undefined);

/** Range les éléments dans l’ordre de la journée : matin, midi, goûter, soir, puis le reste. */
export function SlotGroups<T>({ items, slotOf, render }: { items: T[]; slotOf: (item: T) => Slot | undefined; render: (item: T) => React.ReactNode }) {
  const groups = [...(Object.keys(SLOTS) as Slot[]), undefined]
    .map((slot) => ({ slot, list: items.filter((i) => slotOf(i) === slot) }))
    .filter((g) => g.list.length);
  return (
    <div className="space-y-12">
      {groups.map((g) => (
        <section key={g.slot ?? 'libre'}>
          <h2 className="mb-5 text-2xl font-extrabold">{g.slot ? SLOTS[g.slot] : '🕒 Quand tu veux'} <span className="text-[var(--ink-faint)]">· {g.list.length}</span></h2>
          <div className="space-y-6">{g.list.map(render)}</div>
        </section>
      ))}
    </div>
  );
}
