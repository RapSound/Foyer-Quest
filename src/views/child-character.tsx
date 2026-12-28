'use client';

import { PasswordCard } from '@/components/account-tools';
import React, { useState } from 'react';
import { Award, Crown, Lock, Pencil, Star, Trophy } from 'lucide-react';
import { useSession } from '@/lib/session';
import { badgeProgressFor, childStats, updateAccount } from '@/lib/domain';
import { BADGES, levelFromXp, levelProgress, xpSince } from '@/lib/levels';
import { formatRelative, startOfMonth, startOfWeek } from '@/lib/utils';
import { AvatarPicker, AvatarView } from '@/components/avatar';
import { Illustration } from '@/components/illustrations';
import { Badge, Button, Card, EmptyState, ProgressBar, Tabs } from '@/components/ui';
import { toast } from '@/lib/events';
import { ChildAvatarStack, StatusBadge } from './shared';

export function ChildCharacter() {
  const { state, child } = useSession();
  const [tab, setTab] = useState<'badges' | 'history' | 'avatar'>('badges');
  if (!child) return null;

  const lp = levelProgress(child.xpTotal);
  const stats = childStats(state, child.id);
  const ctx = { child, completed: stats.completed, onTime: stats.onTime, streak: stats.streak, categories: stats.categories, rewards: stats.rewards, xpWeek: stats.xpWeek, level: lp.level };
  const ledger = state.xpLedger.filter((e) => e.childId === child.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const history = state.progress.filter((p) => p.childId === child.id).sort((a, b) => b.reservedAt.localeCompare(a.reservedAt));
  const customBadges = state.badges.filter((b) => b.salonId === child.salonId);
  const earnedCustom = customBadges.filter((b) => badgeProgressFor(state, b, child.id).earned);
  const earnedCount = BADGES.filter((b) => b.test(ctx)).length + earnedCustom.length;
  const totalBadges = BADGES.length + customBadges.length;

  return (
    <div>
      <section className="fq-card relative overflow-hidden p-6 sm:p-9">
        <div className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-[var(--violet-soft)]" />
        <div className="relative flex flex-col items-center gap-6 md:flex-row">
          <div className="relative">
            <AvatarView config={child.avatar} size={150} className="fq-float rounded-full ring-8 ring-[var(--violet-soft)]" />
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#ffd470] to-[#e9a93a] px-5 py-1.5 text-base font-extrabold text-[#3d2a00] shadow">
              Niveau {lp.level}
            </span>
          </div>
          <div className="min-w-0 flex-1 text-center md:text-left">
            <p className="text-xs font-bold tracking-[0.16em] text-[var(--violet)] uppercase">Mon personnage</p>
            <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">{child.firstName}</h1>
            <p className="mt-1 text-lg font-semibold text-[var(--ink-soft)]">{lp.title}</p>
            <div className="mx-auto mt-5 max-w-lg md:mx-0">
              <div className="mb-1.5 flex justify-between text-sm font-bold text-[var(--ink-soft)]">
                <span>
                  {lp.current} / {lp.needed} XP
                </span>
                <span>Encore {lp.needed - lp.current} XP avant le niveau {lp.level + 1}</span>
              </div>
              <ProgressBar value={lp.current} max={lp.needed} className="h-4" />
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 md:justify-start">
              <span className="fq-badge fq-badge-gold px-4 py-2 text-base">
                <Star className="h-4 w-4 fill-[var(--gold)] text-[var(--gold)]" /> {child.xpBalance} XP à dépenser
              </span>
              <Badge tone="blue">{child.xpTotal} XP cumulés</Badge>
              <Badge tone="violet">
                {earnedCount}/{totalBadges} badges
              </Badge>
              <Button variant="secondary" size="sm" icon={<Pencil className="h-4 w-4" />} onClick={() => setTab('avatar')}>
                Changer d’avatar
              </Button>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Missions validées', value: stats.completed },
          { label: 'Jours de suite', value: stats.streak },
          { label: 'XP cette semaine', value: stats.xpWeek },
          { label: 'Récompenses gagnées', value: stats.rewards },
        ].map((s) => (
          <div key={s.label} className="fq-card p-5 text-center">
            <p className="text-3xl font-extrabold">{s.value}</p>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-soft)]">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <Tabs
          tabs={[
            { id: 'badges', label: 'Badges', count: earnedCount },
            { id: 'history', label: 'Historique', count: history.length },
            { id: 'avatar', label: 'Avatar' },
          ]}
          value={tab}
          onChange={(v) => setTab(v as typeof tab)}
        />
      </div>

      {tab === 'badges' && (
        <div className="mt-6 space-y-8">
          {customBadges.length > 0 && (
            <div>
              <h2 className="mb-3 text-lg font-extrabold">Badges de la famille</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {customBadges.map((badge, i) => {
                  const p = badgeProgressFor(state, badge, child.id);
                  return (
                    <div key={badge.id} className={`fq-card fq-badge-shine flex items-center gap-4 p-5 transition ${p.earned ? '' : 'opacity-70'}`} style={p.earned ? { animation: `fq-pop .5s cubic-bezier(.2,.9,.3,1.2) ${i * 0.05}s both` } : undefined}>
                      <Illustration name={badge.illustration} size={76} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-extrabold">{badge.name}</p>
                          {p.earned ? <Award className="h-4 w-4 text-[var(--gold)]" /> : <Lock className="h-4 w-4 text-[var(--ink-faint)]" />}
                        </div>
                        <p className="mt-1 text-sm text-[var(--ink-soft)]">{badge.description || 'Badge créé par tes parents.'}</p>
                        {!p.earned && (
                          <div className="mt-2">
                            <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--ink-soft)]">
                              <span>{p.value}/{p.threshold}</span>
                              <span>{Math.round(p.ratio * 100)} %</span>
                            </div>
                            <ProgressBar value={p.value} max={p.threshold} gold />
                          </div>
                        )}
                        {p.earned && <Badge tone="gold" className="mt-2">Gagné</Badge>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <div>
            <h2 className="mb-3 text-lg font-extrabold">Badges d’aventure</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {BADGES.map((badge, i) => {
                const earned = badge.test(ctx);
                return (
                  <div key={badge.id} className={`fq-card flex items-center gap-4 p-5 transition ${earned ? '' : 'opacity-60 grayscale'}`} style={earned ? { animation: `fq-pop .5s cubic-bezier(.2,.9,.3,1.2) ${i * 0.05}s both` } : undefined}>
                    <Illustration name={badge.illustration} size={76} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-extrabold">{badge.name}</p>
                        {earned ? <Award className="h-4 w-4 text-[var(--gold)]" /> : <Lock className="h-4 w-4 text-[var(--ink-faint)]" />}
                      </div>
                      <p className="mt-1 text-sm text-[var(--ink-soft)]">{badge.description}</p>
                      {earned && <Badge tone="gold" className="mt-2">Gagné</Badge>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <h2 className="mb-4 text-lg font-extrabold">Mes XP</h2>
            {ledger.length === 0 ? (
              <EmptyState illustration="star" title="Pas encore d’XP" description="Termine une mission pour gagner tes premiers XP." />
            ) : (
              <div className="space-y-3">
                {ledger.slice(0, 25).map((e) => (
                  <div key={e.id} className="flex items-center gap-3">
                    <Illustration name={e.kind === 'reward' ? 'gift' : e.kind === 'bonus' ? 'star' : 'flag'} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{e.label}</p>
                      <p className="text-xs text-[var(--ink-faint)]">{formatRelative(e.createdAt)}</p>
                    </div>
                    <span className={`text-base font-extrabold ${e.amount > 0 ? 'text-[#0b8275]' : 'text-[var(--ink-soft)]'}`}>
                      {e.amount > 0 ? '+' : ''}
                      {e.amount} XP
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card className="p-6">
            <h2 className="mb-4 text-lg font-extrabold">Mes missions</h2>
            {history.length === 0 ? (
              <EmptyState illustration="flag" title="Aucune mission" description="Réserve ta première mission." />
            ) : (
              <div className="space-y-3">
                {history.slice(0, 25).map((p) => {
                  const mission = state.missions.find((m) => m.id === p.missionId);
                  if (!mission) return null;
                  return (
                    <div key={p.id} className="fq-card-flat flex items-center gap-3 p-3">
                      <Illustration name={mission.illustration} size={46} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{mission.title}</p>
                        <p className="text-xs text-[var(--ink-faint)]">{formatRelative(p.reservedAt)}</p>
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

      {tab === 'avatar' && (
        <Card className="mt-6 p-6 sm:p-8">
          <h2 className="mb-5 text-lg font-extrabold">Mon avatar</h2>
          <AvatarPicker
            value={child.avatar}
            onChange={(avatar) => {
              const res = updateAccount({ avatar });
              if (res.ok) toast.success('Avatar mis à jour');
              else toast.error('Mise à jour impossible', res.error);
            }}
          />
        </Card>
      )}
      <details className="mt-10"><summary className="cursor-pointer font-bold">Mon compte</summary><div className="mt-4"><PasswordCard /></div></details>
    </div>
  );
}

export function ChildLeaderboard() {
  const { state, child, salon } = useSession();
  const [period, setPeriod] = useState<'week' | 'month' | 'all'>(salon?.settings.leaderboardPeriod ?? 'week');
  if (!child || !salon) return null;

  if (!salon.settings.leaderboard || !child.restrictions.canSeeLeaderboard) {
    return (
      <Card>
        <EmptyState illustration="heart" title="Classement désactivé" description="Tes parents ont choisi de ne pas afficher le classement. L’important, c’est de progresser à ton rythme !" />
      </Card>
    );
  }

  const rows = state.children
    .filter((c) => c.salonId === salon.id && c.restrictions.canSeeLeaderboard)
    .map((c) => ({
      child: c,
      level: levelFromXp(c.xpTotal),
      xp: period === 'week' ? xpSince(state, c.id, startOfWeek()) : period === 'month' ? xpSince(state, c.id, startOfMonth()) : c.xpTotal,
    }))
    .sort((a, b) => b.xp - a.xp);
  const max = Math.max(1, ...rows.map((r) => r.xp));

  return (
    <div>
      <div className="mb-6">
        <p className="text-xs font-bold tracking-[0.16em] text-[var(--violet)] uppercase">Esprit d’équipe</p>
        <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Classement de la famille</h1>
        <p className="mt-2 text-[var(--ink-soft)]">Chacun progresse à son rythme : bravo à toute la famille !</p>
      </div>

      <Tabs
        tabs={[
          { id: 'week', label: 'Cette semaine' },
          { id: 'month', label: 'Ce mois-ci' },
          { id: 'all', label: 'Depuis toujours' },
        ]}
        value={period}
        onChange={(v) => setPeriod(v as typeof period)}
      />

      {rows.length >= 3 && (
        <div className="mt-8 flex items-end justify-center gap-3 sm:gap-8">
          {[rows[1], rows[0], rows[2]].map((row, idx) => {
            const rank = idx === 0 ? 2 : idx === 1 ? 1 : 3;
            const height = rank === 1 ? 'h-36 sm:h-44' : rank === 2 ? 'h-28 sm:h-32' : 'h-24 sm:h-28';
            return (
              <div key={row.child.id} className="flex w-24 flex-col items-center sm:w-32">
                <div className="relative">
                  <AvatarView config={row.child.avatar} size={rank === 1 ? 84 : 68} className="rounded-full ring-4 ring-white shadow-md" />
                  {rank === 1 && <Crown className="absolute -top-6 left-1/2 h-8 w-8 -translate-x-1/2 text-[var(--gold)]" />}
                </div>
                <p className="mt-2 truncate font-extrabold">{row.child.firstName}</p>
                <p className="text-sm font-bold text-[#96650c]">{row.xp} XP</p>
                <div className={`mt-3 flex w-full ${height} flex-col items-center justify-start rounded-t-3xl bg-gradient-to-b from-[var(--violet)] to-[var(--blue)] pt-4 text-white`}>
                  <span className="text-2xl font-extrabold">{rank}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Card className="mt-8 p-6">
        <div className="space-y-3">
          {rows.map((row, i) => (
            <div key={row.child.id} className={`fq-card-flat flex items-center gap-4 p-4 ${row.child.id === child.id ? 'border-[var(--violet)] bg-[var(--violet-soft)]/40' : ''}`}>
              <span className="w-7 text-center text-xl font-extrabold text-[var(--ink-soft)]">{i + 1}</span>
              <AvatarView config={row.child.avatar} size={52} />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold">
                  {row.child.firstName}
                  {row.child.id === child.id ? ' (toi)' : ''}
                </p>
                <p className="text-xs font-semibold text-[var(--ink-soft)]">Niveau {row.level}</p>
                <ProgressBar value={row.xp} max={max} className="mt-2" />
              </div>
              <span className="fq-badge fq-badge-gold px-3 py-1.5 text-sm">
                <Trophy className="h-3.5 w-3.5" /> {row.xp} XP
              </span>
            </div>
          ))}
        </div>
        <p className="mt-5 text-center text-sm text-[var(--ink-soft)]">Le classement est là pour s’encourager, pas pour se comparer. Continue comme ça !</p>
      </Card>

      <div className="mt-6 flex justify-center">
        <ChildAvatarStack ids={rows.map((r) => r.child.id)} />
      </div>
    </div>
  );
}
