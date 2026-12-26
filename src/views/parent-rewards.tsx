'use client';

import React, { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useSession } from '@/lib/session';
import { deleteReward, resolvePurchase } from '@/lib/domain';
import { formatRelative } from '@/lib/utils';
import { AvatarView } from '@/components/avatar';
import { Illustration } from '@/components/illustrations';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Input, SectionHeader, Tabs } from '@/components/ui';
import { toast } from '@/lib/events';
import { VALIDATION_LABELS, type Reward } from '@/lib/types';
import { ChildAvatarStack, RewardFormModal, XpPill } from './shared';

export function ParentRewards() {
  const { state, salon, can } = useSession();
  const [tab, setTab] = useState<'shop' | 'requests' | 'history'>('shop');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Reward | undefined>(undefined);
  const [toDelete, setToDelete] = useState<Reward | null>(null);
  const [comments, setComments] = useState<Record<string, string>>({});
  const manage = can('manageRewards');

  const rewards = state.rewards.filter((r) => r.salonId === salon?.id);
  const purchases = state.purchases.filter((p) => p.salonId === salon?.id);
  const pending = purchases.filter((p) => p.status === 'pending');
  const resolved = purchases.filter((p) => p.status !== 'pending').sort((a, b) => (b.resolvedAt ?? b.createdAt).localeCompare(a.resolvedAt ?? a.createdAt));

  const decide = (id: string, decision: 'accept' | 'refuse') => {
    const res = resolvePurchase(id, decision, comments[id]);
    if (res.ok) toast.success(decision === 'accept' ? 'Récompense accordée' : 'Demande refusée');
    else toast.error('Action impossible', res.error);
  };

  return (
    <div>
      <SectionHeader
        eyebrow="Boutique familiale"
        title="Récompenses"
        subtitle="Compose la boutique de la famille et gère les demandes des enfants."
        action={
          manage ? (
            <Button variant="gold" icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              Nouvelle récompense
            </Button>
          ) : undefined
        }
      />

      <Tabs
        tabs={[
          { id: 'shop', label: 'Boutique', count: rewards.length },
          { id: 'requests', label: 'Demandes', count: pending.length },
          { id: 'history', label: 'Historique', count: resolved.length },
        ]}
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
      />

      {tab === 'shop' && (
        <div className="mt-6">
          {rewards.length === 0 ? (
            <Card>
              <EmptyState illustration="gift" title="Boutique vide" description="Ajoute des récompenses que les enfants pourront débloquer avec leurs XP." action={manage ? <Button variant="gold" onClick={() => setCreateOpen(true)}>Ajouter une récompense</Button> : undefined} />
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {rewards.map((reward) => (
                <Card key={reward.id} className="flex flex-col p-6">
                  <div className="flex items-start gap-4">
                    <Illustration name={reward.illustration} size={84} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg font-bold">{reward.name}</h2>
                      <p className="mt-1 text-sm text-[var(--ink-soft)]">{reward.description || 'Aucune description.'}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <XpPill amount={reward.price} />
                    <Badge tone={reward.quantity === 0 ? 'red' : reward.quantity < 0 ? 'teal' : 'sky'}>{reward.quantity < 0 ? 'Illimité' : reward.quantity === 0 ? 'Épuisé' : `${reward.quantity} en stock`}</Badge>
                    <Badge tone={reward.validation === 'parent' ? 'gold' : 'green'}>{VALIDATION_LABELS[reward.validation]}</Badge>
                  </div>
                  {reward.conditions && <p className="mt-3 text-xs text-[var(--ink-soft)]">Condition : {reward.conditions}</p>}
                  <div className="mt-4 flex items-center justify-between rounded-2xl bg-[var(--muted)] px-4 py-3">
                    <span className="text-xs font-semibold text-[var(--ink-soft)]">Enfants autorisés</span>
                    {reward.allowedChildIds.length === 0 ? <Badge tone="gray">Tous</Badge> : <ChildAvatarStack ids={reward.allowedChildIds} />}
                  </div>
                  {manage && (
                    <div className="mt-5 flex gap-2">
                      <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditing(reward)}>
                        Modifier
                      </Button>
                      <Button size="sm" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setToDelete(reward)}>
                        Supprimer
                      </Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'requests' && (
        <div className="mt-6">
          {pending.length === 0 ? (
            <Card>
              <EmptyState illustration="ticket" title="Aucune demande" description="Les demandes de récompenses des enfants apparaîtront ici." />
            </Card>
          ) : (
            <div className="space-y-4">
              {pending.map((purchase) => {
                const reward = state.rewards.find((r) => r.id === purchase.rewardId);
                const child = state.children.find((c) => c.id === purchase.childId);
                if (!reward || !child) return null;
                return (
                  <Card key={purchase.id} className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-4">
                      <AvatarView config={child.avatar} size={56} />
                      <Illustration name={reward.illustration} size={64} />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">
                          {child.firstName} souhaite « {reward.name} »
                        </p>
                        <p className="text-sm text-[var(--ink-soft)]">
                          Demandé {formatRelative(purchase.createdAt)} · solde disponible : {child.xpBalance} XP
                        </p>
                        {reward.conditions && <p className="mt-1 text-xs text-[var(--ink-faint)]">Condition : {reward.conditions}</p>}
                      </div>
                      <XpPill amount={purchase.price} />
                    </div>
                    {manage && (
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <Input className="max-w-sm" placeholder="Commentaire (optionnel)" value={comments[purchase.id] ?? ''} onChange={(e) => setComments({ ...comments, [purchase.id]: e.target.value })} />
                        <Button variant="teal" size="sm" icon={<Check className="h-4 w-4" />} onClick={() => decide(purchase.id, 'accept')}>
                          Accepter
                        </Button>
                        <Button variant="danger" size="sm" icon={<X className="h-4 w-4" />} onClick={() => decide(purchase.id, 'refuse')}>
                          Refuser
                        </Button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="mt-6">
          {resolved.length === 0 ? (
            <Card>
              <EmptyState illustration="clock" title="Aucun achat" description="Les récompenses accordées ou refusées seront listées ici." />
            </Card>
          ) : (
            <Card className="p-6">
              <div className="space-y-3">
                {resolved.map((purchase) => {
                  const reward = state.rewards.find((r) => r.id === purchase.rewardId);
                  const child = state.children.find((c) => c.id === purchase.childId);
                  if (!reward || !child) return null;
                  return (
                    <div key={purchase.id} className="fq-card-flat flex flex-wrap items-center gap-4 p-4">
                      <AvatarView config={child.avatar} size={44} />
                      <Illustration name={reward.illustration} size={48} />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">
                          {child.firstName} · {reward.name}
                        </p>
                        <p className="text-xs text-[var(--ink-soft)]">{formatRelative(purchase.resolvedAt ?? purchase.createdAt)}</p>
                        {purchase.comment && <p className="mt-1 text-sm italic text-[var(--ink-soft)]">« {purchase.comment} »</p>}
                      </div>
                      <XpPill amount={purchase.price} />
                      <Badge tone={purchase.status === 'accepted' ? 'green' : 'red'}>{purchase.status === 'accepted' ? 'Accordée' : 'Refusée'}</Badge>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      )}

      <RewardFormModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <RewardFormModal open={!!editing} onClose={() => setEditing(undefined)} reward={editing} />
      <ConfirmDialog
        open={!!toDelete}
        title="Supprimer cette récompense ?"
        description={`« ${toDelete?.name ?? ''} » sera retirée de la boutique.`}
        confirmLabel="Supprimer"
        tone="danger"
        onConfirm={() => {
          if (!toDelete) return;
          const res = deleteReward(toDelete.id);
          if (res.ok) toast.success('Récompense supprimée');
          else toast.error('Suppression impossible', res.error);
        }}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}
