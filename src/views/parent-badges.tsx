'use client';

import React, { useState } from 'react';
import { Award, Pencil, Plus, Trash2 } from 'lucide-react';
import { useSession } from '@/lib/session';
import { badgeProgressFor, deleteCustomBadge, saveCustomBadge, type CustomBadgeInput } from '@/lib/domain';
import { Illustration, IllustrationPicker } from '@/components/illustrations';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, ProgressBar, SectionHeader, Select, Textarea } from '@/components/ui';
import { toast } from '@/lib/events';
import { BADGE_METRIC_HINTS, BADGE_METRIC_LABELS, type BadgeMetric, type CustomBadge } from '@/lib/types';

export const BADGE_ILLUSTRATIONS: { id: string; label: string }[] = [
  { id: 'star', label: 'Étoile' },
  { id: 'trophy', label: 'Trophée' },
  { id: 'crown', label: 'Couronne' },
  { id: 'medal', label: 'Médaille' },
  { id: 'rocket', label: 'Fusée' },
  { id: 'flame', label: 'Flamme' },
  { id: 'bolt', label: 'Éclair' },
  { id: 'gift', label: 'Cadeau' },
  { id: 'compass', label: 'Boussole' },
  { id: 'clock', label: 'Horloge' },
  { id: 'heart', label: 'Cœur' },
  { id: 'flag', label: 'Drapeau' },
  { id: 'people', label: 'Équipe' },
  { id: 'chart', label: 'Progrès' },
  { id: 'moon', label: 'Lune' },
  { id: 'coin', label: 'Pièce' },
];

function BadgeForm({ badge, onClose }: { badge?: CustomBadge; onClose: () => void }) {
  const [name, setName] = useState(badge?.name ?? '');
  const [description, setDescription] = useState(badge?.description ?? '');
  const [illustration, setIllustration] = useState(badge?.illustration ?? 'star');
  const [metric, setMetric] = useState<BadgeMetric>(badge?.metric ?? 'missions_done');
  const [threshold, setThreshold] = useState(badge?.threshold ?? 10);
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: CustomBadgeInput = { name, description, illustration, metric, threshold: Number(threshold) };
    const res = saveCustomBadge(input, badge?.id);
    if (!res.ok) return setError(res.error);
    toast.success(badge ? 'Badge mis à jour' : 'Badge créé', res.value.name);
    onClose();
  };

  return (
    <form onSubmit={submit} className="fq-anim-rise space-y-5">
      {error && <p className="rounded-2xl bg-[#fdeaea] px-4 py-3 text-sm font-medium text-[#c22d32]">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom du badge" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Super Rangeur" required />
        </Field>
        <Field label="Palier à atteindre" hint={BADGE_METRIC_HINTS[metric]} required>
          <Input type="number" min={1} max={100000} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} required />
        </Field>
      </div>
      <Field label="Description">
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ce qu’il faut faire pour gagner ce badge." />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Basé sur (mesurable dans l’application)">
          <Select value={metric} onChange={(e) => setMetric(e.target.value as BadgeMetric)}>
            {(Object.keys(BADGE_METRIC_LABELS) as BadgeMetric[]).map((m) => (
              <option key={m} value={m}>
                {BADGE_METRIC_LABELS[m]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="fq-card-flat flex items-center gap-3 p-4">
          <Illustration name={illustration} size={56} />
          <div>
            <p className="font-bold">{name.trim() || 'Nouveau badge'}</p>
            <p className="text-xs text-[var(--ink-soft)]">
              {BADGE_METRIC_LABELS[metric]} · palier {Number(threshold) || 0}
            </p>
          </div>
        </div>
      </div>
      <div>
        <p className="fq-label">Illustration</p>
        <IllustrationPicker options={BADGE_ILLUSTRATIONS} value={illustration} onChange={setIllustration} />
      </div>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" size="lg" variant="gold">
          {badge ? 'Enregistrer' : 'Créer le badge'}
        </Button>
      </div>
    </form>
  );
}

export function BadgeFormModal({ open, onClose, badge }: { open: boolean; onClose: () => void; badge?: CustomBadge }) {
  return (
    <Modal open={open} onClose={onClose} title={badge ? 'Modifier le badge' : 'Nouveau badge'} subtitle="Le badge se débloque automatiquement quand un enfant atteint le palier." size="xl" illustration={badge?.illustration ?? 'star'}>
      {open && <BadgeForm key={badge?.id ?? 'new'} badge={badge} onClose={onClose} />}
    </Modal>
  );
}

export function ParentBadges() {
  const { state, salon, children, can } = useSession();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<CustomBadge | undefined>(undefined);
  const [toDelete, setToDelete] = useState<CustomBadge | null>(null);
  const manage = can('manageChildren');
  if (!salon) return null;

  const badges = state.badges.filter((b) => b.salonId === salon.id);

  return (
    <div>
      <SectionHeader
        eyebrow="Progression"
        title="Badges"
        subtitle="Crée des badges qui se débloquent automatiquement quand un enfant atteint un palier mesurable : XP, missions, récompenses…"
        action={
          manage ? (
            <Button variant="gold" icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              Nouveau badge
            </Button>
          ) : undefined
        }
      />

      {badges.length === 0 ? (
        <Card>
          <EmptyState
            illustration="star"
            title="Aucun badge personnalisé"
            description="Crée ton premier badge : choisis une mesure (XP, missions validées, récompenses…) et un palier à atteindre."
            action={manage ? <Button variant="gold" onClick={() => setCreateOpen(true)}>Créer un badge</Button> : undefined}
          />
        </Card>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {badges.map((badge, i) => {
            const earned = children.filter((c) => badgeProgressFor(state, badge, c.id).earned);
            const top = children
              .map((c) => ({ child: c, p: badgeProgressFor(state, badge, c.id) }))
              .sort((a, b) => b.p.ratio - a.p.ratio)[0];
            return (
              <Card key={badge.id} className="fq-anim-pop flex flex-col p-6" >
                <div className="fq-badge-shine flex items-start gap-4" style={{ animationDelay: `${i * 0.06}s` }}>
                  <Illustration name={badge.illustration} size={84} className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold">{badge.name}</h2>
                    <p className="mt-1 text-sm text-[var(--ink-soft)]">{badge.description || 'Aucune description.'}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge tone="violet">{BADGE_METRIC_LABELS[badge.metric]}</Badge>
                  <Badge tone="gold">Palier : {badge.threshold}</Badge>
                  <Badge tone={earned.length > 0 ? 'green' : 'gray'}>
                    {earned.length}/{children.length} enfant{children.length > 1 ? 's' : ''}
                  </Badge>
                </div>
                {top && (
                  <div className="mt-4">
                    <div className="mb-1.5 flex justify-between text-xs font-semibold text-[var(--ink-soft)]">
                      <span>{top.child.firstName} : {top.p.value}/{top.p.threshold}</span>
                      <span>{Math.round(top.p.ratio * 100)} %</span>
                    </div>
                    <ProgressBar value={top.p.value} max={top.p.threshold} />
                  </div>
                )}
                {manage && (
                  <div className="mt-5 flex gap-2">
                    <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditing(badge)}>
                      Modifier
                    </Button>
                    <Button size="sm" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setToDelete(badge)}>
                      Supprimer
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Card className="mt-8 p-6">
        <div className="flex items-center gap-3">
          <Award className="h-5 w-5 text-[var(--gold)]" />
          <h2 className="font-bold">Comment ça marche ?</h2>
        </div>
        <ul className="mt-3 space-y-2 text-sm text-[var(--ink-soft)]">
          <li>• Chaque badge est lié à une mesure réelle de l’application : XP cumulés, niveau, missions validées, missions dans les temps, jours actifs, catégories, récompenses ou XP de la semaine / du mois.</li>
          <li>• Dès qu’un enfant atteint le palier, le badge se débloque et une notification est envoyée.</li>
          <li>• Baisser un palier peut débloquer le badge pour les enfants qui l’ont déjà atteint.</li>
        </ul>
      </Card>

      <BadgeFormModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <BadgeFormModal open={!!editing} onClose={() => setEditing(undefined)} badge={editing} />
      <ConfirmDialog
        open={!!toDelete}
        title="Supprimer ce badge ?"
        description={`« ${toDelete?.name ?? ''} » sera retiré. Les notifications déjà envoyées resteront dans l’historique.`}
        confirmLabel="Supprimer"
        tone="danger"
        onConfirm={() => {
          if (!toDelete) return;
          const res = deleteCustomBadge(toDelete.id);
          if (res.ok) toast.success('Badge supprimé');
          else toast.error('Suppression impossible', res.error);
        }}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}
