'use client';
import { slotXp } from '@/lib/types';
import { categoryLabel } from '@/lib/types';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Clock, Info, Sparkles, Users } from 'lucide-react';
import { useSession } from '@/lib/session';
import { availabilityFor, completeMission, missionSlots, releaseMission, reserveMission } from '@/lib/domain';
import { celebrate, toast } from '@/lib/events';
import { formatRelative, occurrenceKeyFor, occurrenceLabel } from '@/lib/utils';
import { Illustration } from '@/components/illustrations';
import { Badge, Button, Card, EmptyState, Modal, Tabs, Textarea } from '@/components/ui';
import { SLOTS, type Slot, CATEGORY_LABELS, FREQUENCY_LABELS, MODE_LABELS, type Mission, type MissionProgress } from '@/lib/types';
import { DifficultyStars, StatusBadge, XpPill } from './shared';

export function ChildMissions() {
  const { state, child, salon } = useSession();
  const [tab, setTab] = useState<'available' | 'reserved' | 'done'>('available');
  const [detail, setDetail] = useState<Mission | null>(null);
  const [finishing, setFinishing] = useState<MissionProgress | null>(null);
  const [note, setNote] = useState('');
  const [picked, setPicked] = useState<Record<string, Slot[]>>({});
  const [busy, setBusy] = useState<string | null>(null);
  if (!child || !salon) return null;

  const missions = state.missions.filter((m) => m.salonId === salon.id && !m.archived);
  const missionOf = (id: string) => state.missions.find((m) => m.id === id);
  const mine = state.progress.filter((p) => p.childId === child.id && p.status !== 'refused');

  const entries = missions.map((mission) => ({ mission, availability: availabilityFor(state, mission, child) }));
  const available = entries.filter((e) => e.availability.status === 'available');
  const unavailable = entries.filter((e) => e.availability.status === 'upcoming' || e.availability.status === 'unavailable' || e.availability.status === 'expired');
  const reserved = mine.filter((p) => p.status === 'reserved' || p.status === 'to_correct');
  const done = mine.filter((p) => p.status === 'pending' || p.status === 'validated' || p.status === 'refused').sort((a, b) => (b.completedAt ?? b.reservedAt).localeCompare(a.completedAt ?? a.reservedAt));

  const reserve = (mission: Mission) => {
    setBusy(mission.id);
    const slots: (Slot | undefined)[] = mission.slots?.length === 1 ? mission.slots : mission.slots?.length ? picked[mission.id] ?? [] : [undefined];
    if (!slots.length) { setBusy(null); setDetail(null); return toast.error('Choisis un créneau', 'Coche matin, midi, goûter ou soir.'); }
    const res = slots.map((x) => reserveMission(mission.id, child.id, x)).find((r) => !r.ok) ?? { ok: true as const };
    setBusy(null);
    setPicked((all) => ({ ...all, [mission.id]: [] }));
    if (!res.ok) return toast.error('Réservation impossible', res.error);
    celebrate.mission(mission.title);
    setDetail(null);
    setTab('reserved');
  };

  const finish = () => {
    if (!finishing) return;
    setBusy(finishing.id);
    const res = completeMission(finishing.id, child.id, note);
    setBusy(null);
    if (!res.ok) return toast.error('Oups', res.error);
    if (!res.value.auto) toast.success('Bien joué !', 'Ta mission attend la validation d’un parent.');
    else toast.success(`+${res.value.xp} XP !`, 'Mission validée automatiquement.');
    setFinishing(null);
    setNote('');
    setTab('done');
  };

  const release = (progress: MissionProgress) => {
    const res = releaseMission(progress.id, child.id);
    if (!res.ok) return toast.error('Annulation impossible', res.error);
    toast.success('Mission annulée', 'Elle est de nouveau disponible.');
  };

  const renderCard = (mission: Mission, progress?: MissionProgress, reason?: string) => {
    const taken = state.progress.filter((p) => p.missionId === mission.id && p.status !== 'refused' && p.occurrence === occurrenceKeyFor(mission.frequency)).length;
    const theme = progress?.slot ?? (mission.slots?.length === 1 ? mission.slots[0] : undefined);
    const slots = missionSlots(mission, theme);
    return (
      <Card key={progress ? progress.id : mission.id} className={`p-5 sm:p-6 ${theme ? `fq-slot-${theme}` : ''}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <button onClick={() => setDetail(mission)} className="shrink-0 self-start" aria-label={`Détails de ${mission.title}`}>
            <Illustration name={mission.illustration} size={104} className="transition hover:scale-105" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="text-xl font-extrabold">{mission.title}</h2>
              <XpPill amount={slotXp(mission, theme)} size="lg" />
            </div>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">{mission.description || 'Aucune description.'}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge tone="blue">{categoryLabel(mission.category)}</Badge>
              <Badge tone="gray">
                <Clock className="h-3 w-3" /> {mission.durationMinutes} min
              </Badge>
              <DifficultyStars level={mission.difficulty} />
              <Badge tone="sky">{FREQUENCY_LABELS[mission.frequency]}</Badge>
              {progress && <StatusBadge status={progress.status} />}
            </div>
            {progress?.status === 'to_correct' && progress.comment && <p className="mt-3 rounded-2xl bg-[var(--rose-soft)] px-4 py-3 text-sm font-semibold text-[#c2335e]">À corriger : {progress.comment}</p>}
            {progress?.comment && progress.status !== 'to_correct' && <p className="mt-3 rounded-2xl bg-[var(--muted)] px-4 py-3 text-sm text-[var(--ink-soft)]">Message : {progress.comment}</p>}
            {reason && <p className="mt-3 text-sm font-semibold text-[var(--ink-faint)]">{reason}</p>}
            {theme && <p className="mt-3 font-bold">{SLOTS[theme]}</p>}
            {!progress && !reason && (mission.slots?.length ?? 0) > 1 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {mission.slots!.map((x) => {
                  const free = availabilityFor(state, mission, child, new Date(), x).status === 'available';
                  const on = !!picked[mission.id]?.includes(x);
                  return (
                    <button key={x} type="button" disabled={!free} aria-pressed={on}
                      onClick={() => setPicked((all) => ({ ...all, [mission.id]: on ? all[mission.id].filter((y) => y !== x) : [...(all[mission.id] ?? []), x] }))}
                      className={`fq-slot-${x} rounded-full border-2 px-3 py-2 text-sm font-bold disabled:opacity-40 ${on ? 'border-[var(--violet)]' : 'border-transparent'}`}>
                      {on ? '✓ ' : ''}{SLOTS[x]} · {slotXp(mission, x)} XP · {Math.max(0, missionSlots(mission, x) - state.progress.filter((p) => p.missionId === mission.id && p.slot === x && p.status !== 'refused' && p.occurrence === occurrenceKeyFor(mission.frequency)).length)} pl.
                    </button>
                  );
                })}
              </div>
            )}
            <div className="fq-actions mt-4 flex flex-wrap items-center gap-3">
              {!progress && !reason && (
                <>
                  {(mission.mode === 'limited' || mission.mode === 'first_come') && (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-soft)]">
                      <Users className="h-4 w-4" /> {Math.max(0, slots - taken)} place{Math.max(0, slots - taken) > 1 ? 's' : ''} libre{Math.max(0, slots - taken) > 1 ? 's' : ''}
                    </span>
                  )}
                  <Button variant="violet" size="lg" loading={busy === mission.id} icon={<Sparkles className="h-5 w-5" />} onClick={() => reserve(mission)}>
                    Je réserve
                  </Button>
                </>
              )}
              {progress && (progress.status === 'reserved' || progress.status === 'to_correct') && (
                <Button variant="teal" size="lg" icon={<Check className="h-5 w-5" />} onClick={() => setFinishing(progress)}>
                  {progress.status === 'to_correct' ? 'C’est corrigé !' : 'J’ai terminé !'}
                </Button>
              )}
              {progress?.status === 'reserved' && progress.assignedBy === 'self' && (
                <Button variant="secondary" onClick={() => release(progress)}>
                  Annuler ma réservation
                </Button>
              )}
              <Button variant="ghost" size="sm" icon={<Info className="h-4 w-4" />} onClick={() => setDetail(mission)}>
                Détails
              </Button>
            </div>
          </div>
        </div>
      </Card>
    );
  };

  return (
    <div>
      <div className="mb-6">
        <p className="text-xs font-bold tracking-[0.16em] text-[var(--violet)] uppercase">Mon aventure</p>
        <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Mes missions</h1>
        <p className="mt-2 text-[var(--ink-soft)]">Réserve une mission, fais-la, puis dis-le à tes parents.</p>
      </div>

      <Tabs
        tabs={[
          { id: 'available', label: 'Disponibles', count: available.length },
          { id: 'reserved', label: 'Réservées', count: reserved.length },
          { id: 'done', label: 'Terminées', count: done.length },
        ]}
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
      />

      <div className="mt-6 space-y-4">
        {tab === 'available' && (
          <>
            {available.length === 0 ? (
              <Card>
                <EmptyState illustration="star" title="Aucune mission disponible" description="Toutes les missions du moment sont déjà réservées. Reviens plus tard ou demande à tes parents d’en créer une nouvelle." />
              </Card>
            ) : (
              available.map(({ mission }) => renderCard(mission))
            )}
            {unavailable.length > 0 && (
              <div className="pt-4">
                <h2 className="mb-3 text-lg font-extrabold text-[var(--ink-soft)]">Pas disponibles pour le moment</h2>
                <div className="space-y-4 opacity-75">{unavailable.map(({ mission, availability }) => renderCard(mission, undefined, availability.reason))}</div>
              </div>
            )}
          </>
        )}

        {tab === 'reserved' && (
          <>
            {reserved.length === 0 ? (
              <Card>
                <EmptyState illustration="flag" title="Aucune mission réservée" description="Choisis une mission dans l’onglet « Disponibles »." action={<Button variant="violet" onClick={() => setTab('available')}>Voir les missions disponibles</Button>} />
              </Card>
            ) : (
              reserved.map((p) => {
                const mission = missionOf(p.missionId);
                return mission ? renderCard(mission, p) : null;
              })
            )}
          </>
        )}

        {tab === 'done' && (
          <>
            {done.length === 0 ? (
              <Card>
                <EmptyState illustration="trophy" title="Pas encore de mission terminée" description="Tes missions terminées et validées s’afficheront ici." />
              </Card>
            ) : (
              done.slice(0, 30).map((p) => {
                const mission = missionOf(p.missionId);
                if (!mission) return null;
                return (
                  <Card key={p.id} className="p-5">
                    <div className="flex flex-wrap items-center gap-4">
                      <Illustration name={mission.illustration} size={72} />
                      <div className="min-w-0 flex-1">
                        <p className="text-lg font-bold">{mission.title} {p.slot && SLOTS[p.slot]}</p>
                        <p className="text-xs text-[var(--ink-faint)]">
                          {occurrenceLabel(p.occurrence)} · {formatRelative(p.completedAt ?? p.reservedAt)}
                        </p>
                        {p.comment && <p className="mt-1 text-sm italic text-[var(--ink-soft)]">« {p.comment} »</p>}
                      </div>
                      <StatusBadge status={p.status} />
                      <XpPill amount={slotXp(mission, p.slot)} />
                    </div>
                  </Card>
                );
              })
            )}
          </>
        )}
      </div>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.title} illustration={detail?.illustration} subtitle={detail ? `${categoryLabel(detail.category)} · ${FREQUENCY_LABELS[detail.frequency]}` : undefined}>
        {detail && (
          <div className="space-y-4">
            <p className="text-[var(--ink-soft)]">{detail.description || 'Aucune description.'}</p>
            <div className="flex flex-wrap gap-2">
              <XpPill amount={detail.xp} size="lg" />
              <Badge tone="gray">
                <Clock className="h-3 w-3" /> {detail.durationMinutes} min
              </Badge>
              <Badge tone="sky">{MODE_LABELS[detail.mode]}</Badge>
              <Badge tone={detail.validation === 'parent' ? 'gold' : 'green'}>{detail.validation === 'parent' ? 'Un parent valide la mission' : 'Validée automatiquement'}</Badge>
            </div>
            {detail.dueDate && <p className="text-sm text-[var(--ink-soft)]">À terminar avant le {new Date(`${detail.dueDate}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.</p>}
            <p className="text-sm text-[var(--ink-soft)]">
              {detail.validation === 'parent' ? 'Quand tu as fini, un parent reçoit une demande et peut te demander une correction.' : 'Dès que tu dis que c’est terminé, tu gagnes tes XP.'}
            </p>
            <div className="flex justify-end gap-3">
              <Link href="/enfant" className="fq-btn fq-btn-ghost" onClick={() => setDetail(null)}>
                Retour à l’accueil
              </Link>
              {availabilityFor(state, detail, child).status === 'available' && (
                <Button variant="violet" onClick={() => reserve(detail)}>
                  Je réserve
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!finishing} onClose={() => setFinishing(null)} title="Mission terminée ?" subtitle="Dis à tes parents que tu as fini." illustration="star">
        <div className="space-y-4">
          <p className="text-[var(--ink-soft)]">Tu es sûr d’avoir terminé ? Un parent pourra vérifier.</p>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Un petit mot pour tes parents (facultatif)" />
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setFinishing(null)}>
              Pas encore
            </Button>
            <Button variant="teal" size="lg" loading={!!busy} onClick={finish}>
              Oui, j’ai terminé !
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
