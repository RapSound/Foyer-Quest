'use client';

import { FirstSteps } from '@/components/first-steps';
import { TempRule, WhoBoard } from '@/components/family-live';
import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Award, Check, Flame, Gift, Sparkles, Star, Target, Trophy } from 'lucide-react';
import { FamilyChallenge } from '@/components/challenge';
import { AdventureMap } from '@/components/adventure-map';
import { useSession } from '@/lib/session';
import { availabilityFor, badgeProgressFor, childStats, completeMission } from '@/lib/domain';
import { BADGES, levelProgress } from '@/lib/levels';
import { formatRelative, isSameDay, toDateKey } from '@/lib/utils';
import { AvatarView } from '@/components/avatar';
import { Illustration } from '@/components/illustrations';
import { Badge, Button, Card, EmptyState, ProgressBar } from '@/components/ui';
import { toast } from '@/lib/events';
import { Fold } from '@/components/fold';
import { SlotGroups, slotFor } from '@/components/slot-groups';
import { StatusBadge, XpPill } from './shared';

export function ChildHome() {
  const { state, child, salon } = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  if (!child || !salon) return null;

  const lp = levelProgress(child.xpTotal);
  const stats = childStats(state, child.id);
  const todayKey = toDateKey();
  const missionOf = (id: string) => state.missions.find((m) => m.id === id);

  const today = state.progress
    .filter((p) => p.childId === child.id && p.status !== 'refused' && p.status !== 'validated' && (p.occurrence === `d:${todayKey}` || p.occurrence === 'once' || isSameDay(p.reservedAt)))
    .map((p) => ({ p, mission: missionOf(p.missionId) }))
    .filter((x) => x.mission)
    .sort((a, b) => (a.p.status === 'pending' ? 1 : 0) - (b.p.status === 'pending' ? 1 : 0));

  const successes = state.progress
    .filter((p) => p.childId === child.id && p.status === 'validated')
    .sort((a, b) => (b.validatedAt ?? b.reservedAt).localeCompare(a.validatedAt ?? a.reservedAt))
    .slice(0, 4)
    .map((p) => ({ p, mission: missionOf(p.missionId) }))
    .filter((x) => x.mission);

  const availableCount = state.missions.filter((m) => m.salonId === salon.id && !m.archived && availabilityFor(state, m, child).status === 'available').length;
  const earned = BADGES.filter((b) => b.test({ child, completed: stats.completed, onTime: stats.onTime, streak: stats.streak, categories: stats.categories, rewards: stats.rewards, xpWeek: stats.xpWeek, level: lp.level }));
  const customBadges = state.badges.filter((b) => b.salonId === child.salonId);
  const earnedCustom = customBadges.filter((b) => badgeProgressFor(state, b, child.id).earned);
  const badgesLabel = `${earned.length + earnedCustom.length}/${BADGES.length + customBadges.length}`;
  const showLeaderboard = salon.settings.leaderboard && child.restrictions.canSeeLeaderboard;
  const ranking = showLeaderboard
    ? state.children
        .filter((c) => c.salonId === salon.id && c.restrictions.canSeeLeaderboard)
        .map((c) => ({ child: c, xp: c.xpTotal }))
        .sort((a, b) => b.xp - a.xp)
    : [];

  const finish = (progressId: string) => {
    setBusy(progressId);
    const res = completeMission(progressId, child.id);
    setBusy(null);
    if (!res.ok) return toast.error('Oups', res.error);
    if (!res.value.auto) toast.success('Bien joué !', 'Ta mission attend la validation d’un parent.');
  };

  return (
    <div className="fq-stagger space-y-8">
      <FirstSteps />
      <section className="relative overflow-hidden rounded-[36px] bg-gradient-to-br from-[#1d2a6b] via-[#3b3fa8] to-[#7b61ff] p-6 text-white shadow-xl sm:p-10">
        <div className="pointer-events-none absolute -top-20 -right-20 h-72 w-72 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-[#10b9a7]/25" />
        <div className="relative flex flex-col items-center gap-6 md:flex-row md:gap-10">
          <div className="relative">
            <span className="fq-logo-ring absolute -inset-3 rounded-full border-4 border-white/30" />
            <AvatarView config={child.avatar} size={136} className="rounded-full ring-8 ring-white/25" />
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#ffd470] to-[#e9a93a] px-4 py-1 text-sm font-extrabold text-[#3d2a00] shadow">
              Niveau {lp.level}
            </span>
          </div>
          <div className="min-w-0 flex-1 text-center md:text-left">
            <p className="text-xs font-bold tracking-[0.2em] text-white/75 uppercase">Ton aventure continue</p>
            <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Bonjour {child.firstName} !</h1>
            <p className="mt-1 text-white/80">
              {lp.title} · encore <strong>{lp.needed - lp.current} XP</strong> avant le niveau {lp.level + 1}
            </p>
            <div className="mx-auto mt-5 max-w-md md:mx-0">
              <div className="mb-1.5 flex justify-between text-xs font-bold text-white/80">
                <span>
                  {lp.current} / {lp.needed} XP
                </span>
                <span>{Math.round(lp.ratio * 100)} %</span>
              </div>
              <div className="h-4 w-full overflow-hidden rounded-full bg-white/20">
                <span className="block h-full rounded-full bg-gradient-to-r from-[#ffd470] to-[#ffb347] transition-all duration-1000" style={{ width: `${lp.ratio * 100}%` }} />
              </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 md:justify-start">
              <Link href="/enfant/missions" className="fq-btn fq-btn-gold fq-btn-lg">
                <Target className="h-5 w-5" /> Mes missions
                {availableCount > 0 && <span className="rounded-full bg-[#3d2a00]/15 px-2 py-0.5 text-xs">{availableCount} disponible{availableCount > 1 ? 's' : ''}</span>}
              </Link>
              <Link href="/enfant/boutique" className="fq-btn fq-btn-lg border-white/30 bg-white/15 text-white hover:bg-white/25">
                <Gift className="h-5 w-5" /> Boutique
              </Link>
            </div>
          </div>
        </div>
      </section>
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-6 sm:p-7">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-extrabold">Missions du jour</h2>
              <p className="text-sm text-[var(--ink-soft)]">Termine-les pour gagner des XP.</p>
            </div>
            <Link href="/enfant/missions" className="text-sm font-bold text-[var(--violet)] hover:underline">
              Tout voir
            </Link>
          </div>
          {today.length === 0 ? (
            <EmptyState
              illustration="flag"
              title="Aucune mission en cours"
              description="Réserve une mission disponible pour commencer l’aventure."
              action={
                <Link href="/enfant/missions" className="fq-btn fq-btn-violet">
                  Découvrir les missions
                </Link>
              }
            />
          ) : (
            <SlotGroups items={today} slotOf={(x) => slotFor(x.p, x.mission!)} render={({ p, mission }) => (
                <div key={p.id} className="fq-card-flat flex flex-wrap items-center gap-4 p-4">
                  <Illustration name={mission!.illustration} size={72} />
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-bold">{mission!.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <StatusBadge status={p.status} />
                      <XpPill amount={mission!.xp} />
                    </div>
                    {p.status === 'to_correct' && p.comment && <p className="mt-2 rounded-xl bg-[var(--rose-soft)] px-3 py-2 text-sm text-[#c2335e]">À corriger : {p.comment}</p>}
                  </div>
                  {(p.status === 'reserved' || p.status === 'to_correct') && (
                    <Button variant="teal" size="lg" loading={busy === p.id} icon={<Sparkles className="h-5 w-5" />} onClick={() => finish(p.id)}>
                      {p.status === 'to_correct' ? 'C’est corrigé !' : 'J’ai terminé !'}
                    </Button>
                  )}
                </div>
              )} />
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <h2 className="mb-4 text-xl font-extrabold">Dernières réussites</h2>
            {successes.length === 0 ? (
              <p className="text-sm text-[var(--ink-soft)]">Tes premières missions validées apparaîtront ici.</p>
            ) : (
              <div className="space-y-3">
                {successes.map(({ p, mission }) => (
                  <div key={p.id} className="flex items-center gap-3.5">
                    <Illustration name={mission!.illustration} size={48} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{mission!.title}</p>
                      <p className="text-xs text-[var(--ink-faint)]">{formatRelative(p.validatedAt ?? p.reservedAt)}</p>
                    </div>
                    <span className="flex items-center gap-1 text-sm font-extrabold text-[#96650c]">
                      <Star className="h-4 w-4 fill-[var(--gold)] text-[var(--gold)]" />+{mission!.xp}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {showLeaderboard && ranking.length > 0 && (
            <Card className="p-6 sm:p-7">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-extrabold">Classement de la famille</h2>
                <Trophy className="h-5 w-5 text-[var(--gold)]" />
              </div>
              <div className="space-y-2.5">
                {ranking.slice(0, 3).map((row, i) => (
                  <div key={row.child.id} className={`flex items-center gap-3 rounded-2xl p-3 ${row.child.id === child.id ? 'bg-[var(--violet-soft)]' : 'bg-[var(--muted)]'}`}>
                    <span className="w-6 text-center text-lg font-extrabold text-[var(--ink-soft)]">{i + 1}</span>
                    <AvatarView config={row.child.avatar} size={40} />
                    <span className="min-w-0 flex-1 truncate font-bold">
                      {row.child.firstName}
                      {row.child.id === child.id ? ' (toi)' : ''}
                    </span>
                    <Badge tone="gold">{row.xp} XP</Badge>
                  </div>
                ))}
              </div>
              <Link href="/enfant/classement" className="fq-btn fq-btn-secondary mt-4 w-full">
                Voir le classement <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          )}

          <Card className="p-6">
            <div className="flex items-center gap-3">
              <Illustration name="gift" size={56} />
              <div className="min-w-0 flex-1">
                <p className="font-bold">Ta boutique</p>
                <p className="text-sm text-[var(--ink-soft)]">Tu as {child.xpBalance} XP à dépenser.</p>
              </div>
            </div>
            <ProgressBar value={child.xpBalance} max={Math.max(400, child.xpBalance)} gold className="mt-4" />
          </Card>
        </div>
      </div>
      <Fold title="Mon aventure" icon={<Target className="h-5 w-5" />}>
      <AdventureMap xp={child.xpTotal} />

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Missions validées', value: stats.completed, icon: <Check className="h-5 w-5" />, tone: 'bg-[var(--teal-soft)] text-[#0b8275]' },
          { label: 'Jours de suite actifs', value: stats.streak, icon: <Flame className="h-5 w-5" />, tone: 'bg-[var(--rose-soft)] text-[#c2335e]' },
          { label: 'Badges gagnés', value: badgesLabel, icon: <Award className="h-5 w-5" />, tone: 'bg-[var(--gold-soft)] text-[#96650c]' },
        ].map((s) => (
          <div key={s.label} className="fq-card flex items-center gap-4 p-5">
            <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${s.tone}`}>{s.icon}</span>
            <div>
              <p className="text-2xl font-extrabold">{s.value}</p>
              <p className="text-sm font-semibold text-[var(--ink-soft)]">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      </Fold>
      <Fold title="En famille" icon={<Gift className="h-5 w-5" />}>
      <TempRule />
      <WhoBoard />
      <FamilyChallenge />
      </Fold>
    </div>
  );
}
