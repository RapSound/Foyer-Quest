'use client';
import { HouseRules } from '@/components/house-rules';
import { slotXp } from '@/lib/types';
import { SLOTS, categoriesOf, categoryLabel } from '@/lib/types';
import { drawMissions, updateSalon } from '@/lib/domain';

import React, { useState } from 'react';
import { Archive, Check, Pencil, Plus, Shuffle, Trash2 } from 'lucide-react';
import { useSession } from '@/lib/session';
import { archiveMission, autoWeights, deleteMission, missionProgressSummary, runAutoAssignment } from '@/lib/domain';
import { formatRelative } from '@/lib/utils';
import { AvatarView } from '@/components/avatar';
import { Illustration } from '@/components/illustrations';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ProgressBar, SectionHeader, Tabs } from '@/components/ui';
import { toast } from '@/lib/events';
import { FREQUENCY_LABELS, VALIDATION_LABELS, type Mission, type MissionProgress } from '@/lib/types';
import { ChildAvatarStack, MissionFormModal, MissionMeta, ModeBadge, ReviewModal, SlotsInfo, StatusBadge, XpPill } from './shared';

export function ParentMissions() {
  const { state, salon, children, can } = useSession();
  const [tab, setTab] = useState<'list' | 'validate' | 'auto'>('list');
  const [showArchived, setShowArchived] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Mission | undefined>(undefined);
  const [review, setReview] = useState<MissionProgress | null>(null);
  const [toDelete, setToDelete] = useState<Mission | null>(null);

  const missions = state.missions.filter((m) => m.salonId === salon?.id && (showArchived ? m.archived : !m.archived));
  const progress = state.progress.filter((p) => p.salonId === salon?.id);
  const pending = progress.filter((p) => p.status === 'pending').sort((a, b) => (b.completedAt ?? b.reservedAt).localeCompare(a.completedAt ?? a.reservedAt));
  const toCorrect = progress.filter((p) => p.status === 'to_correct');
  const autoMissions = state.missions.filter((m) => m.salonId === salon?.id && m.mode === 'auto' && !m.archived);

  const distribute = (missionId?: string) => {
    if (!salon) return;
    const count = runAutoAssignment(salon.id, missionId);
    if (count > 0) toast.success(`${count} mission${count > 1 ? 's' : ''} attribuée${count > 1 ? 's' : ''}`, 'La distribution équilibrée a été appliquée.');
    else toast.show('Aucune attribution nécessaire', 'info', 'Toutes les missions automatiques de la période ont déjà un enfant.');
  };

  return (
    <div>
      <HouseRules />
      <SectionHeader
        eyebrow="Organisation"
        title="Missions"
        subtitle="Crée des missions, choisis comment elles sont attribuées et valide le travail des enfants."
        action={
          can('createMissions') ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              Nouvelle mission
            </Button>
          ) : undefined
        }
      />

      {salon && can('editMissions') && (
        <div className="mb-4 flex flex-wrap gap-2">
          {(['day', 'week'] as const).map((kind) => (
            <Button key={kind} variant="secondary" icon={<Shuffle className="h-4 w-4" />} onClick={() => {
              if (!window.confirm('Répartir au sort entre les enfants ?')) return;
              const res = drawMissions(kind);
              if (!res.ok) return toast.error('Tirage impossible', res.error);
              toast.success('Tirage terminé', `${res.value} tâche(s) réparties.`);
            }}>
              {kind === 'day' ? 'Tirage du jour' : 'Répartir la semaine'}
            </Button>
          ))}
          <details className="w-full">
            <summary className="cursor-pointer text-sm font-bold">Gérer les catégories</summary>
            <div className="mt-2 flex flex-wrap gap-2">
              {categoriesOf(salon).map((c) => (
                <button key={c} type="button" className="fq-btn fq-btn-secondary" aria-label={`Supprimer ${categoryLabel(c)}`}
                  onClick={() => categoriesOf(salon).length > 1 && window.confirm(`Supprimer « ${categoryLabel(c)} » ?`) && updateSalon(salon.id, { settings: { categories: categoriesOf(salon).filter((x) => x !== c) } })}>
                  {categoryLabel(c)} ✕
                </button>
              ))}
            </div>
            <form className="mt-2 flex gap-2" onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const name = String(new FormData(form).get('name') ?? '').trim().slice(0, 30);
              if (name && !categoriesOf(salon).some((c) => categoryLabel(c).toLowerCase() === name.toLowerCase())) updateSalon(salon.id, { settings: { categories: [...categoriesOf(salon), name] } });
              form.reset();
            }}>
              <input name="name" placeholder="Nouvelle catégorie" maxLength={30} className="min-w-0 flex-1 rounded-xl border px-3 py-2" />
              <button className="fq-btn fq-btn-primary">Ajouter</button>
            </form>
          </details>
        </div>
      )}
      <Tabs
        tabs={[
          { id: 'list', label: 'Toutes les missions', count: missions.length },
          { id: 'validate', label: 'À valider', count: pending.length },
          { id: 'auto', label: 'Attribution automatique', count: autoMissions.length },
        ]}
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
      />

      {tab === 'list' && (
        <div className="mt-6">
          <div className="mb-4 flex justify-end">
            <button onClick={() => setShowArchived(!showArchived)} className="text-sm font-semibold text-[var(--ink-soft)] hover:text-[var(--violet)]">
              {showArchived ? 'Voir les missions actives' : 'Voir les missions archivées'}
            </button>
          </div>
          {missions.length === 0 ? (
            <Card>
              <EmptyState
                illustration="flag"
                title={showArchived ? 'Aucune mission archivée' : 'Aucune mission'}
                description="Crée une première mission pour lancer l’aventure."
                action={can('createMissions') ? <Button onClick={() => setCreateOpen(true)}>Créer une mission</Button> : undefined}
              />
            </Card>
          ) : (
            <div className="grid gap-6 xl:grid-cols-2">
              {missions.map((mission) => {
                const summary = missionProgressSummary(state, mission);
                const participants = summary.active.map((p) => ({ p, child: state.children.find((c) => c.id === p.childId) })).filter((x) => x.child);
                return (
                  <Card key={mission.id} className={`flex flex-col p-6 ${mission.slots?.length === 1 ? `fq-slot-${mission.slots[0]}` : ''}`}>
                    <div className="flex items-start gap-4">
                      <Illustration name={mission.illustration} size={72} className="shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="text-lg font-bold">{mission.title}</h2>
                          <p className="text-sm font-semibold">{mission.slots?.map((x) => `${SLOTS[x]} : ${slotXp(mission, x)} XP`).join(' · ')}</p>
                          {!mission.slots?.length && <XpPill amount={mission.xp} />}
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm text-[var(--ink-soft)]">{mission.description || 'Aucune description.'}</p>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <MissionMeta mission={mission} />
                          <Badge tone="sky">{FREQUENCY_LABELS[mission.frequency]}</Badge>
                          <ModeBadge mission={mission} />
                          <Badge tone={mission.validation === 'parent' ? 'gold' : 'green'}>{VALIDATION_LABELS[mission.validation]}</Badge>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 rounded-2xl bg-[var(--muted)] p-4">
                      {mission.mode === 'direct' ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-sm font-semibold text-[var(--ink-soft)]">Attribuée à</span>
                          <ChildAvatarStack ids={mission.assignedChildIds} />
                        </div>
                      ) : mission.mode === 'auto' ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-sm font-semibold text-[var(--ink-soft)]">Distribution équilibrée</span>
                          {participants.length > 0 ? (
                            <span className="flex items-center gap-2">
                              <AvatarView config={participants[0].child!.avatar} size={30} />
                              <span className="text-sm font-bold">{participants[0].child!.firstName}</span>
                              <StatusBadge status={participants[0].p.status} />
                            </span>
                          ) : (
                            <Badge tone="gray">En attente de distribution</Badge>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <SlotsInfo taken={summary.taken} slots={summary.slots} />
                            {summary.pending > 0 && <Badge tone="gold">{summary.pending} à valider</Badge>}
                          </div>
                          {participants.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {participants.map(({ p, child }) => (
                                <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-white py-1 pr-3 pl-1 text-xs font-semibold">
                                  <AvatarView config={child!.avatar} size={24} />
                                  {child!.firstName}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2">
                      {can('editMissions') && (
                        <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditing(mission)}>
                          Modifier
                        </Button>
                      )}
                      {mission.mode === 'auto' && can('editMissions') && (
                        <Button size="sm" variant="teal" icon={<Shuffle className="h-3.5 w-3.5" />} onClick={() => distribute(mission.id)}>
                          Distribuer
                        </Button>
                      )}
                      {can('editMissions') && (
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Archive className="h-3.5 w-3.5" />}
                          onClick={() => {
                            const res = archiveMission(mission.id, !mission.archived);
                            if (res.ok) toast.success(mission.archived ? 'Mission restaurée' : 'Mission archivée');
                            else toast.error('Action impossible', res.error);
                          }}
                        >
                          {mission.archived ? 'Restaurer' : 'Archiver'}
                        </Button>
                      )}
                      {can('deleteMissions') && (
                        <Button size="sm" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setToDelete(mission)}>
                          Supprimer
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'validate' && (
        <div className="mt-6 space-y-6">
          <Card className="p-6">
            <h2 className="mb-1 text-lg font-bold">Demandes de validation</h2>
            <p className="mb-5 text-sm text-[var(--ink-soft)]">Accepte, refuse ou demande une correction avec un commentaire. Les XP ne sont attribués qu’une fois.</p>
            {pending.length === 0 ? (
              <EmptyState illustration="star" title="Aucune demande" description="Les missions terminées par les enfants apparaîtront ici." />
            ) : (
              <div className="space-y-3">
                {pending.map((p) => {
                  const mission = state.missions.find((m) => m.id === p.missionId);
                  const child = state.children.find((c) => c.id === p.childId);
                  if (!mission || !child) return null;
                  return (
                    <div key={p.id} className="fq-card-flat flex flex-wrap items-center gap-4 p-4">
                      <AvatarView config={child.avatar} size={52} />
                      <Illustration name={mission.illustration} size={52} />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">
                          {child.firstName} · {mission.title} {p.slot && SLOTS[p.slot]}
                        </p>
                        <p className="text-xs text-[var(--ink-soft)]">Terminée {formatRelative(p.completedAt ?? p.reservedAt)}</p>
                        {p.childNote && <p className="mt-1 text-sm italic text-[var(--ink-soft)]">« {p.childNote} »</p>}
                      </div>
                      <XpPill amount={slotXp(mission, p.slot)} />
                      {can('validateMissions') && (
                        <Button variant="teal" size="sm" icon={<Check className="h-4 w-4" />} onClick={() => setReview(p)}>
                          Examiner
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="mb-4 text-lg font-bold">Corrections demandées</h2>
            {toCorrect.length === 0 ? (
              <p className="text-sm text-[var(--ink-soft)]">Aucune mission en attente de correction.</p>
            ) : (
              <div className="space-y-3">
                {toCorrect.map((p) => {
                  const mission = state.missions.find((m) => m.id === p.missionId);
                  const child = state.children.find((c) => c.id === p.childId);
                  if (!mission || !child) return null;
                  return (
                    <div key={p.id} className="fq-card-flat flex items-center gap-4 p-4">
                      <AvatarView config={child.avatar} size={44} />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">
                          {child.firstName} · {mission.title} {p.slot && SLOTS[p.slot]}
                        </p>
                        {p.comment && <p className="text-sm text-[var(--ink-soft)]">« {p.comment} »</p>}
                      </div>
                      <StatusBadge status={p.status} />
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'auto' && (
        <div className="mt-6 space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="text-lg font-bold">Distribution aléatoire pondérée</h2>
                <p className="mt-1 text-sm text-[var(--ink-soft)]">
                  À chaque période, l’enfant est tiré au sort avec un poids plus élevé s’il a déjà moins de missions attribuées et moins d’XP que la moyenne. Les restrictions (catégories masquées, limite quotidienne) sont respectées.
                </p>
              </div>
              {can('editMissions') && (
                <Button variant="teal" icon={<Shuffle className="h-4 w-4" />} onClick={() => distribute()}>
                  Lancer la distribution
                </Button>
              )}
            </div>
          </Card>

          {autoMissions.length === 0 ? (
            <Card>
              <EmptyState illustration="compass" title="Aucune mission automatique" description="Choisis le mode « Attribution automatique » à la création d’une mission." />
            </Card>
          ) : (
            autoMissions.map((mission) => {
              const weights = autoWeights(state, mission);
              const total = weights.reduce((s, w) => s + w.weight, 0) || 1;
              const summary = missionProgressSummary(state, mission);
              const assigned = summary.active[0] ? state.children.find((c) => c.id === summary.active[0].childId) : undefined;
              return (
                <Card key={mission.id} className="p-6">
                  <div className="mb-5 flex flex-wrap items-center gap-4">
                    <Illustration name={mission.illustration} size={60} />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold">{mission.title}</h3>
                      <p className="text-sm text-[var(--ink-soft)]">
                        {FREQUENCY_LABELS[mission.frequency]} · {mission.xp} XP
                      </p>
                    </div>
                    {assigned ? (
                      <span className="flex items-center gap-2 rounded-full bg-[var(--teal-soft)] py-1.5 pr-4 pl-1.5 text-sm font-bold text-[#0b8275]">
                        <AvatarView config={assigned.avatar} size={30} /> {assigned.firstName}
                      </span>
                    ) : (
                      <Badge tone="gray">Pas encore attribuée</Badge>
                    )}
                  </div>
                  {weights.length === 0 ? (
                    <p className="text-sm text-[var(--ink-soft)]">Aucun enfant éligible pour cette mission (restrictions ou limites).</p>
                  ) : (
                    <div className="space-y-3">
                      {weights
                        .slice()
                        .sort((a, b) => b.weight - a.weight)
                        .map((w) => (
                          <div key={w.child.id} className="flex items-center gap-3">
                            <AvatarView config={w.child.avatar} size={36} />
                            <div className="min-w-0 flex-1">
                              <div className="mb-1 flex justify-between text-sm">
                                <span className="font-semibold">{w.child.firstName}</span>
                                <span className="text-[var(--ink-soft)]">
                                  {w.load} mission{w.load > 1 ? 's' : ''} sur la période · {Math.round((w.weight / total) * 100)} % de chances
                                </span>
                              </div>
                              <ProgressBar value={w.weight} max={total} />
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </Card>
              );
            })
          )}
          {children.length === 0 && <p className="text-sm text-[var(--ink-soft)]">Ajoute des enfants pour utiliser l’attribution automatique.</p>}
        </div>
      )}

      <MissionFormModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <MissionFormModal open={!!editing} onClose={() => setEditing(undefined)} mission={editing} />
      <ReviewModal progress={review} onClose={() => setReview(null)} />
      <ConfirmDialog
        open={!!toDelete}
        title="Supprimer cette mission ?"
        description={`« ${toDelete?.title ?? ''} » et ses réservations seront supprimées. Les XP déjà attribués restent dans l’historique.`}
        confirmLabel="Supprimer"
        tone="danger"
        onConfirm={() => {
          if (!toDelete) return;
          const res = deleteMission(toDelete.id);
          if (res.ok) toast.success('Mission supprimée');
          else toast.error('Suppression impossible', res.error);
        }}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}
