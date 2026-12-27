'use client';

import React, { useState } from 'react';
import { Gift, Lock, Sparkles, Star } from 'lucide-react';
import { useSession } from '@/lib/session';
import { pendingSpend, purchaseReward } from '@/lib/domain';
import { formatRelative } from '@/lib/utils';
import { Illustration } from '@/components/illustrations';
import { Badge, Button, Card, EmptyState, Modal, ProgressBar } from '@/components/ui';
import { toast } from '@/lib/events';
import type { Reward } from '@/lib/types';

export function ChildShop() {
  const { state, child, salon } = useSession();
  const [buying, setBuying] = useState<Reward | null>(null);
  const [busy, setBusy] = useState(false);
  if (!child || !salon) return null;

  const rewards = state.rewards.filter((r) => r.salonId === salon.id && (r.allowedChildIds.length === 0 || r.allowedChildIds.includes(child.id)));
  const myPurchases = state.purchases.filter((p) => p.childId === child.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const reserved = pendingSpend(state, child.id);
  const canBuy = child.restrictions.canBuyRewards;

  const blockReason = (reward: Reward): string | null => {
    if (!canBuy) return 'Les achats sont désactivés par tes parents.';
    if (reward.quantity === 0) return 'Épuisé';
    if (myPurchases.some((p) => p.rewardId === reward.id && p.status === 'pending')) return 'Demande en cours';
    if (child.restrictions.maxRewardPrice > 0 && reward.price > child.restrictions.maxRewardPrice) return 'Trop cher pour ton profil';
    if (reward.price > child.xpBalance - reserved) return `Il te manque ${reward.price - child.xpBalance + reserved} XP`;
    return null;
  };

  const buy = () => {
    if (!buying) return;
    setBusy(true);
    const res = purchaseReward(buying.id, child.id);
    setBusy(false);
    if (!res.ok) return toast.error('Achat impossible', res.error);
    if (res.value.status === 'pending') toast.success('Demande envoyée !', 'Tes parents vont décider.');
    setBuying(null);
  };

  return (
    <div>
      <section className="fq-card relative overflow-hidden bg-gradient-to-br from-[#fff7e3] via-white to-[#f0ecff] p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-5">
          <Illustration name="gift" size={110} className="fq-float" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold tracking-[0.16em] text-[#96650c] uppercase">La boutique</p>
            <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Mes récompenses</h1>
            <p className="mt-1 text-[var(--ink-soft)]">Échange tes XP contre des surprises et des privilèges.</p>
          </div>
          <div className="w-full sm:w-auto">
            <div className="rounded-3xl bg-white p-5 text-center shadow-md">
              <p className="text-xs font-bold tracking-wider text-[var(--ink-faint)] uppercase">Mon solde</p>
              <p className="mt-1 flex items-center justify-center gap-2 text-4xl font-extrabold text-[#96650c]">
                <Star className="h-8 w-8 fill-[var(--gold)] text-[var(--gold)]" /> {child.xpBalance}
              </p>
              <p className="text-sm font-semibold text-[var(--ink-soft)]">XP disponibles</p>
              {reserved > 0 && <p className="mt-1 text-xs text-[var(--ink-faint)]">{reserved} XP en attente de validation</p>}
            </div>
          </div>
        </div>
        <ProgressBar value={child.xpBalance} max={Math.max(400, child.xpBalance)} gold className="mt-5" />
      </section>

      {!canBuy && (
        <Card className="mt-6 p-6">
          <div className="flex items-center gap-3">
            <Lock className="h-6 w-6 text-[var(--ink-faint)]" />
            <p className="font-semibold">Tes parents ont désactivé les achats pour le moment.</p>
          </div>
        </Card>
      )}

      <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {rewards.length === 0 ? (
          <Card className="sm:col-span-2 xl:col-span-3">
            <EmptyState illustration="gift" title="Boutique vide" description="Tes parents n’ont pas encore ajouté de récompense." />
          </Card>
        ) : (
          rewards.map((reward) => {
            const reason = blockReason(reward);
            return (
              <Card key={reward.id} className="flex flex-col p-6">
                <div className="flex flex-col items-center text-center">
                  <Illustration name={reward.illustration} size={132} className="fq-float" />
                  <h2 className="mt-4 text-xl font-extrabold">{reward.name}</h2>
                  <p className="mt-1 text-sm text-[var(--ink-soft)]">{reward.description || 'Une surprise de la famille.'}</p>
                  {reward.conditions && <p className="mt-2 text-xs text-[var(--ink-faint)]">Condition : {reward.conditions}</p>}
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {reward.quantity >= 0 && <Badge tone={reward.quantity === 0 ? 'red' : 'sky'}>{reward.quantity === 0 ? 'Épuisé' : `${reward.quantity} en stock`}</Badge>}
                    <Badge tone={reward.validation === 'parent' ? 'gold' : 'green'}>{reward.validation === 'parent' ? 'Demande à tes parents' : 'Tout de suite'}</Badge>
                  </div>
                </div>
                <div className="mt-6">
                  {reason ? (
                    <Button variant="secondary" size="lg" className="w-full" disabled>
                      {reason}
                    </Button>
                  ) : (
                    <Button variant="gold" size="lg" className="w-full" icon={<Sparkles className="h-5 w-5" />} onClick={() => setBuying(reward)}>
                      Obtenir pour {reward.price} XP
                    </Button>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>

      <Card className="mt-8 p-6 sm:p-7">
        <div className="mb-4 flex items-center gap-2">
          <Gift className="h-5 w-5 text-[var(--gold)]" />
          <h2 className="text-xl font-extrabold">Mes demandes</h2>
        </div>
        {myPurchases.length === 0 ? (
          <p className="text-sm text-[var(--ink-soft)]">Tu n’as pas encore demandé de récompense.</p>
        ) : (
          <div className="space-y-3">
            {myPurchases.slice(0, 20).map((purchase) => {
              const reward = state.rewards.find((r) => r.id === purchase.rewardId);
              if (!reward) return null;
              return (
                <div key={purchase.id} className="fq-card-flat flex flex-wrap items-center gap-4 p-4">
                  <Illustration name={reward.illustration} size={56} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{reward.name}</p>
                    <p className="text-xs text-[var(--ink-faint)]">{formatRelative(purchase.createdAt)}</p>
                    {purchase.comment && <p className="mt-1 text-sm italic text-[var(--ink-soft)]">« {purchase.comment} »</p>}
                  </div>
                  <span className="fq-badge fq-badge-gold">{purchase.price} XP</span>
                  <Badge tone={purchase.status === 'accepted' ? 'green' : purchase.status === 'refused' ? 'red' : 'gold'}>
                    {purchase.status === 'accepted' ? 'Accordée' : purchase.status === 'refused' ? 'Refusée' : 'En attente'}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Modal open={!!buying} onClose={() => setBuying(null)} title={buying?.name} illustration={buying?.illustration} size="sm">
        {buying && (
          <div className="space-y-4">
            <p className="text-[var(--ink-soft)]">{buying.description || 'Une surprise de la famille.'}</p>
            <div className="fq-card-flat flex items-center justify-between p-4">
              <span className="font-semibold">Prix</span>
              <span className="fq-badge fq-badge-gold px-3 py-1.5 text-base">{buying.price} XP</span>
            </div>
            <p className="text-sm text-[var(--ink-soft)]">
              {buying.validation === 'parent' ? 'Tes parents recevront une demande et pourront l’accepter ou la refuser.' : 'Tu l’obtiens tout de suite.'} Il te restera {child.xpBalance - reserved - buying.price} XP.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setBuying(null)}>
                Annuler
              </Button>
              <Button variant="gold" size="lg" loading={busy} onClick={buy}>
                Confirmer
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
