'use client';

import { FirstSteps } from '@/components/first-steps';
import { TempRule, WhoBoard } from '@/components/family-live';
import { slotXp } from '@/lib/types';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Clock, Gift, Plus, Sparkles, Star, Target, TrendingUp } from 'lucide-react';
import { FamilyChallenge } from '@/components/challenge';
import { useSession } from '@/lib/session';
import { childStats, missionProgressSummary } from '@/lib/domain';
import { levelProgress } from '@/lib/levels';
import { formatRelative, startOfWeek, toDateKey } from '@/lib/utils';
import { AvatarView } from '@/components/avatar';
import { Illustration } from '@/components/illustrations';
import { Badge, Button, Card, EmptyState, ProgressBar, SectionHeader, Stat } from '@/components/ui';
import { MissionFormModal, ReviewModal, StatusBadge, XpPill } from './shared';
import type { MissionProgress } from '@/lib/types';

const DAY_LABELS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export function ParentHome() {
  const { state, account, salon, children, can } = useSession();
  const [createOpen, setCreateOpen] = useState(false);
  const [review, setReview] = useState<MissionProgress | null>(null);

  const missions = state.missions.filter((m) => m.salonId === salon?.id && !m.archived);
  const missionById = (id: string) => state.missions.find((m) => m.id === id);
  const progress = state.progress.filter((p) => p.salonId === salon?.id);
  const pending = progress.filter((p) => p.status === 'pending').sort((a, b) => (b.completedAt ?? b.reservedAt).localeCompare(a.completedAt ?? a.reservedAt));
  const inProgress = progress.filter((p) => p.status === 'reserved' || p.status === 'to_correct').sort((a, b) => b.reservedAt.localeCompare(a.reservedAt));
  const pendingPurchases = state.purchases.filter((p) => p.salonId === salon?.id && p.status === 'pending');
  const weekStart = startOfWeek();
  const weekXp = state.xpLedger.filter((e) => e.salonId === salon?.id && e.amount > 0 && new Date(e.createdAt) >= weekStart).reduce((s, e) => s + e.amount, 0);

  const weekBars = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      return { key: toDateKey(d), label: DAY_LABELS[i], xp: 0, future: d.getTime() > Date.now() };
    });
    state.xpLedger
      .filter((e) => e.salonId === salon?.id && e.amount > 0)
      .forEach((e) => {
        const day = days.find((d) => d.key === toDateKey(new Date(e.createdAt)));
        if (day) day.xp += e.amount;
      });
    return days;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.xpLedger, salon?.id]);
  const maxBar = Math.max(60, ...weekBars.map((d) => d.xp));

  const activity = useMemo(() => {
    const items: { id: string; at: string; childId: string; text: string; amount?: number; icon: string }[] = [];
    state.xpLedger
      .filter((e) => e.salonId === salon?.id)
      .forEach((e) => items.push({ id: e.id, at: e.createdAt, childId: e.childId, text: e.label, amount: e.amount, icon: e.kind === 'reward' ? 'gift' : e.kind === 'bonus' ? 'star' : 'flag' }));
    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 7);
  }, [state.xpLedger, salon?.id]);

  if (!account || !salon) return null;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';
  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div>
      <FirstSteps />
      <SectionHeader
        eyebrow={today}
        title={`${greeting}, ${account.firstName}`}
        subtitle={`Voici ce qui se passe dans « ${salon.name} » aujourd’hui.`}
        action={
          can('createMissions') ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              Nouvelle mission
            </Button>
          ) : undefined
        }
      />
      <div className="my-8"><TempRule /></div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Missions actives" value={missions.length} hint={`${inProgress.length} en cours`} icon={<Target className="h-4 w-4" />} tone="violet" />
        <Stat label="À valider" value={pending.length} hint="Missions terminées par les enfants" icon={<CheckCircle2 className="h-4 w-4" />} tone="gold" />
        <Stat label="XP distribués cette semaine" value={weekXp} hint="Depuis lundi" icon={<TrendingUp className="h-4 w-4" />} tone="teal" />
        <Stat label="Récompenses demandées" value={pendingPurchases.length} hint="En attente de ta décision" icon={<Gift className="h-4 w-4" />} tone="rose" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Missions à valider</h2>
                <p className="text-sm text-[var(--ink-soft)]">Les XP sont attribués une seule fois, après ton accord.</p>
              </div>
              {pending.length > 0 && <Badge tone="gold">{pending.length}</Badge>}
            </div>
            {pending.length === 0 ? (
              <EmptyState illustration="star" title="Rien à valider" description="Toutes les missions terminées ont été examinées." />
            ) : (
              <div className="space-y-3">
                {pending.slice(0, 5).map((p) => {
                  const mission = missionById(p.missionId);
                  const child = state.children.find((c) => c.id === p.childId);
                  if (!mission || !child) return null;
                  return (
                    <div key={p.id} className="fq-card-flat flex flex-wrap items-center gap-4 p-4">
                      <AvatarView config={child.avatar} size={48} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">
                          {child.firstName} · {mission.title}
                        </p>
                        <p className="text-xs text-[var(--ink-soft)]">Terminée {formatRelative(p.completedAt ?? p.reservedAt)}</p>
                      </div>
                      <XpPill amount={slotXp(mission, p.slot)} />
                      {can('validateMissions') && (
                        <Button size="sm" variant="teal" onClick={() => setReview(p)}>
                          Examiner
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-6 sm:p-7">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Missions en cours</h2>
                <p className="text-sm text-[var(--ink-soft)]">Réservées ou en attente de correction.</p>
              </div>
              <Link href={`/${account.role === 'educator' ? 'educateur' : 'parent'}/missions`} className="text-sm font-semibold text-[var(--violet)] hover:underline">
                Tout voir
              </Link>
            </div>
            {inProgress.length === 0 ? (
              <EmptyState illustration="flag" title="Aucune mission en cours" description="Crée une mission ou lance une attribution automatique." />
            ) : (
              <div className="space-y-3">
                {inProgress.slice(0, 6).map((p) => {
                  const mission = missionById(p.missionId);
                  const child = state.children.find((c) => c.id === p.childId);
                  if (!mission || !child) return null;
                  return (
                    <div key={p.id} className="fq-card-flat flex items-center gap-4 p-3.5">
                      <Illustration name={mission.illustration} size={52} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{mission.title}</p>
                        <p className="truncate text-xs text-[var(--ink-soft)]">
                          {child.firstName} · {p.assignedBy === 'auto' ? 'attribution automatique' : p.assignedBy === 'parent' ? 'attribuée par un parent' : 'réservée'} {formatRelative(p.reservedAt)}
                        </p>
                      </div>
                      <StatusBadge status={p.status} />
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-6 sm:p-7">
            <h2 className="mb-5 text-lg font-bold">Activité récente</h2>
            {activity.length === 0 ? (
              <EmptyState illustration="clock" title="Pas encore d’activité" description="Les XP et les récompenses apparaîtront ici." />
            ) : (
              <div className="space-y-3">
                {activity.map((item) => {
                  const child = state.children.find((c) => c.id === item.childId);
                  if (!child) return null;
                  return (
                    <div key={item.id} className="flex items-center gap-3.5">
                      <AvatarView config={child.avatar} size={38} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">
                          <strong>{child.firstName}</strong> · {item.text}
                        </p>
                        <p className="text-xs text-[var(--ink-faint)]">{formatRelative(item.at)}</p>
                      </div>
                      {typeof item.amount === 'number' && (
                        <span className={`text-sm font-bold ${item.amount > 0 ? 'text-[#0b8275]' : 'text-[var(--ink-soft)]'}`}>
                          {item.amount > 0 ? '+' : ''}
                          {item.amount} XP
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold">Progression des enfants</h2>
              <Sparkles className="h-5 w-5 text-[var(--gold)]" />
            </div>
            {children.length === 0 ? (
              <EmptyState illustration="rocket" title="Aucun enfant" description="Ajoute un enfant pour suivre sa progression." />
            ) : (
              <div className="space-y-5">
                {children.map((child) => {
                  const lp = levelProgress(child.xpTotal);
                  const stats = childStats(state, child.id);
                  return (
                    <Link key={child.id} href={`/${account.role === 'educator' ? 'educateur' : 'parent'}/enfants/${child.id}`} className="block rounded-2xl p-2 transition hover:bg-[var(--muted)]">
                      <div className="flex items-center gap-3.5">
                        <AvatarView config={child.avatar} size={56} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate font-bold">{child.firstName}</p>
                            <Badge tone="violet">Niveau {lp.level}</Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--ink-soft)]">
                            {lp.current} / {lp.needed} XP · {stats.completed} mission{stats.completed > 1 ? 's' : ''} validée{stats.completed > 1 ? 's' : ''}
                          </p>
                          <ProgressBar value={lp.current} max={lp.needed} className="mt-2" />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-6 sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">XP de la semaine</h2>
                <p className="text-sm text-[var(--ink-soft)]">{weekXp} XP gagnés par les enfants</p>
              </div>
              <Star className="h-5 w-5 fill-[var(--gold)] text-[var(--gold)]" />
            </div>
            <div className="flex h-40 items-end justify-between gap-2">
              {weekBars.map((day) => (
                <div key={day.key} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[11px] font-semibold text-[var(--ink-soft)]">{day.xp > 0 ? day.xp : ''}</span>
                  <div className="flex h-28 w-full items-end rounded-2xl bg-[var(--muted)] p-1">
                    <div
                      className="w-full rounded-xl bg-gradient-to-t from-[var(--violet)] to-[var(--teal)] transition-all duration-700"
                      style={{ height: `${day.future ? 0 : Math.max(day.xp > 0 ? 8 : 0, (day.xp / maxBar) * 100)}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-[var(--ink-faint)]">{day.label}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 sm:p-7">
            <h2 className="mb-4 text-lg font-bold">Accès rapide</h2>
            <div className="grid gap-2.5">
              {missions.slice(0, 3).map((m) => {
                const summary = missionProgressSummary(state, m);
                return (
                  <div key={m.id} className="fq-card-flat flex items-center gap-3 p-3">
                    <Illustration name={m.illustration} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{m.title}</p>
                      <p className="text-xs text-[var(--ink-soft)]">
                        {summary.taken}/{summary.slots} place{summary.slots > 1 ? 's' : ''} · {m.xp} XP
                      </p>
                    </div>
                    <Clock className="h-4 w-4 text-[var(--ink-faint)]" />
                  </div>
                );
              })}
              <Link href={`/${account.role === 'educator' ? 'educateur' : 'parent'}/missions`} className="fq-btn fq-btn-secondary mt-1">
                Gérer les missions <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-10 space-y-8"><WhoBoard /><FamilyChallenge /></div>
      <MissionFormModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <ReviewModal progress={review} onClose={() => setReview(null)} />
    </div>
  );
}
