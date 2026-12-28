'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Gift } from 'lucide-react';
import { useSession } from '@/lib/session';
import { reviewProgress } from '@/lib/domain';
import { toast } from '@/lib/events';
import { formatRelative } from '@/lib/utils';
import { SLOTS, slotXp, type MissionProgress } from '@/lib/types';
import { AvatarView } from '@/components/avatar';
import { Button, Card } from '@/components/ui';
import { ReviewModal } from '@/views/shared';

export function ToValidate() {
  const { state, account, salon, can } = useSession();
  const [review, setReview] = useState<MissionProgress | null>(null);
  const pending = state.progress.filter((p) => p.salonId === salon?.id && p.status === 'pending');
  const rewards = state.purchases.filter((p) => p.salonId === salon?.id && p.status === 'pending').length;
  const kids = state.children.filter((c) => pending.some((p) => p.childId === c.id));
  const accept = (p: MissionProgress) => {
    const res = reviewProgress(p.id, 'accept', '');
    if (!res.ok) toast.error('Validation impossible', res.error);
  };
  return (
    <Card className="p-6 sm:p-10">
      <h2 className="text-3xl font-extrabold">{pending.length ? `À valider : ${pending.length}` : 'Tout est à jour 🎉'}</h2>
      {!pending.length && <p className="mt-2 text-[var(--ink-soft)]">Aucune mission n’attend ta réponse.</p>}
      {kids.map((child) => {
        const list = pending.filter((p) => p.childId === child.id);
        return (
          <section key={child.id} className="mt-10">
            <div className="flex flex-wrap items-center gap-3">
              <AvatarView config={child.avatar} size={48} />
              <h3 className="mr-auto text-xl font-bold">{child.firstName}</h3>
              {list.length > 1 && can('validateMissions') && <Button variant="secondary" onClick={() => list.forEach(accept)}>Tout valider ({list.length})</Button>}
            </div>
            <ul className="mt-4 space-y-4">
              {list.map((p) => {
                const mission = state.missions.find((m) => m.id === p.missionId);
                if (!mission) return null;
                return (
                  <li key={p.id} className="fq-card-flat flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="text-lg font-bold">{mission.title}</p>
                      <p className="text-[var(--ink-soft)]">{p.slot ? `${SLOTS[p.slot]} · ` : ''}{formatRelative(p.completedAt ?? p.reservedAt)} · {slotXp(mission, p.slot) || 'sans'} XP</p>
                      {p.comment && <p className="mt-2 italic">« {p.comment} »</p>}
                    </div>
                    {can('validateMissions') && (
                      <div className="flex gap-3">
                        <Button variant="teal" size="lg" icon={<Check className="h-5 w-5" />} onClick={() => accept(p)}>Valider</Button>
                        <Button variant="ghost" onClick={() => setReview(p)}>Corriger ou refuser</Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {rewards > 0 && (
        <Link href={`/${account?.role === 'educator' ? 'educateur' : 'parent'}/recompenses`} className="fq-btn fq-btn-secondary mt-10">
          <Gift className="h-5 w-5" /> Récompenses demandées : {rewards}
        </Link>
      )}
      <ReviewModal progress={review} onClose={() => setReview(null)} />
    </Card>
  );
}

/** Rappel visible sur les autres écrans parent. */
export function PendingPill({ path }: { path: string }) {
  const { state, account, salon } = useSession();
  const count = state.progress.filter((p) => p.salonId === salon?.id && p.status === 'pending').length;
  if (!count || path.split('/').filter(Boolean).length < 2) return null;
  return <Link href={`/${account?.role === 'educator' ? 'educateur' : 'parent'}`} className="fq-pending-pill">{count} à valider →</Link>;
}
