'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useSession } from '@/lib/session';
import { missionProgressSummary } from '@/lib/domain';
import { occurrenceKeyFor, toDateKey } from '@/lib/utils';
import { AvatarView } from '@/components/avatar';
import { Illustration } from '@/components/illustrations';
import { Badge, Button, Card, EmptyState, SectionHeader } from '@/components/ui';
import { FREQUENCY_LABELS, type Frequency, type Mission } from '@/lib/types';
import { ModeBadge, StatusBadge, XpPill } from './shared';

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function missionsOnDay(missions: Mission[], day: Date): Mission[] {
  const key = toDateKey(day);
  return missions.filter((m) => {
    if (m.archived || m.startDate > key) return false;
    if (m.frequency === 'daily') return true;
    if (m.frequency === 'weekly') return day.getDay() === 1;
    if (m.frequency === 'monthly') return day.getDate() === 1;
    return m.dueDate ? m.dueDate === key : m.startDate === key;
  });
}

export function ParentCalendar() {
  const { state, salon } = useSession();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = useState(() => toDateKey());

  const missions = state.missions.filter((m) => m.salonId === salon?.id);
  const todayKey = toDateKey();

  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - offset);
    return Array.from({ length: 42 }, (_, i) => {
      const day = new Date(start);
      day.setDate(start.getDate() + i);
      return { day, key: toDateKey(day), inMonth: day.getMonth() === cursor.getMonth(), missions: missionsOnDay(missions, day) };
    });
  }, [cursor, missions]);

  const selectedDate = new Date(`${selected}T12:00:00`);
  const selectedMissions = missionsOnDay(missions, selectedDate);
  const monthLabel = cursor.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const byFrequency = (['daily', 'weekly', 'monthly', 'once'] as Frequency[]).map((f) => ({ frequency: f, list: missions.filter((m) => !m.archived && m.frequency === f) }));

  return (
    <div>
      <SectionHeader eyebrow="Planning" title="Calendrier" subtitle="Retrouve les missions quotidiennes, hebdomadaires, mensuelles et ponctuelles du espace." />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card className="p-4 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <Button variant="ghost" size="icon" aria-label="Mois précédent" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <h2 className="text-lg font-extrabold capitalize">{monthLabel}</h2>
            <Button variant="ghost" size="icon" aria-label="Mois suivant" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-[var(--ink-faint)]">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {cells.map((cell) => {
              const isToday = cell.key === todayKey;
              const isSelected = cell.key === selected;
              return (
                <button
                  key={cell.key}
                  onClick={() => setSelected(cell.key)}
                  className={`flex min-h-[74px] flex-col items-start gap-1 rounded-2xl border p-1.5 text-left transition sm:min-h-[92px] sm:p-2 ${
                    isSelected ? 'border-[var(--violet)] bg-[var(--violet-soft)]' : cell.inMonth ? 'border-transparent bg-[var(--muted)]/60 hover:border-[var(--line)]' : 'border-transparent opacity-40'
                  }`}
                >
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${isToday ? 'bg-[var(--blue)] text-white' : ''}`}>{cell.day.getDate()}</span>
                  <span className="flex flex-wrap gap-0.5">
                    {cell.missions.slice(0, 3).map((m) => (
                      <Illustration key={m.id} name={m.illustration} size={22} />
                    ))}
                    {cell.missions.length > 3 && <span className="text-[10px] font-bold text-[var(--ink-soft)]">+{cell.missions.length - 3}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-6">
          <p className="text-xs font-bold tracking-wider text-[var(--violet)] uppercase">{selectedDate.toLocaleDateString('fr-FR', { weekday: 'long' })}</p>
          <h2 className="mt-1 text-xl font-extrabold capitalize">{selectedDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</h2>
          <div className="mt-5 space-y-3">
            {selectedMissions.length === 0 ? (
              <EmptyState illustration="star" title="Aucune mission ce jour" description="Choisis une autre date dans le calendrier." />
            ) : (
              selectedMissions.map((mission) => {
                const occurrence = occurrenceKeyFor(mission.frequency, selectedDate);
                const summary = missionProgressSummary(state, mission);
                const entries = state.progress.filter((p) => p.missionId === mission.id && p.occurrence === occurrence);
                return (
                  <div key={mission.id} className="fq-card-flat p-4">
                    <div className="flex items-start gap-3">
                      <Illustration name={mission.illustration} size={52} />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">{mission.title}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <Badge tone="sky">{FREQUENCY_LABELS[mission.frequency]}</Badge>
                          <ModeBadge mission={mission} />
                        </div>
                      </div>
                      <XpPill amount={mission.xp} />
                    </div>
                    <div className="mt-3 space-y-1.5">
                      {entries.length === 0 ? (
                        <p className="text-xs text-[var(--ink-faint)]">
                          {mission.mode === 'auto' ? 'Attribution automatique à venir.' : `${summary.slots - summary.taken} place${summary.slots - summary.taken > 1 ? 's' : ''} disponible${summary.slots - summary.taken > 1 ? 's' : ''}.`}
                        </p>
                      ) : (
                        entries.map((p) => {
                          const child = state.children.find((c) => c.id === p.childId);
                          if (!child) return null;
                          return (
                            <div key={p.id} className="flex items-center gap-2 text-sm">
                              <AvatarView config={child.avatar} size={24} />
                              <span className="font-semibold">{child.firstName}</span>
                              <StatusBadge status={p.status} />
                            </div>
                          );
                        })
                      )}
                      {mission.mode === 'direct' && entries.length === 0 && <p className="text-xs text-[var(--ink-faint)]">Attribuée directement : {mission.assignedChildIds.map((id) => state.children.find((c) => c.id === id)?.firstName).filter(Boolean).join(', ')}</p>}
                      {mission.frequency === 'once' && mission.dueDate && <p className="text-xs text-[var(--ink-faint)]">Échéance : {new Date(`${mission.dueDate}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</p>}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {byFrequency.map(({ frequency, list }) => (
          <Card key={frequency} className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold">{FREQUENCY_LABELS[frequency]}s</h3>
              <Badge tone="violet">{list.length}</Badge>
            </div>
            {list.length === 0 ? (
              <p className="text-sm text-[var(--ink-soft)]">Aucune mission.</p>
            ) : (
              <ul className="space-y-2">
                {list.map((m) => (
                  <li key={m.id} className="flex items-center gap-2 text-sm">
                    <Illustration name={m.illustration} size={28} />
                    <span className="truncate font-medium">{m.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
