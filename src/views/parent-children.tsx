'use client';
import { categoryLabel } from '@/lib/types';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Award, Check, Flame, Gift, KeyRound, Pencil, Plus, Sparkles, Star, Trash2, TrendingUp } from 'lucide-react';
import { useSession } from '@/lib/session';
import { badgeProgressFor, childStats, createChildAccess, deleteChild, giveBonus, saveChild } from '@/lib/domain';
import { earnedBadges, levelProgress } from '@/lib/levels';
import { BADGE_METRIC_LABELS } from '@/lib/types';
import { BadgeFormModal } from './parent-badges';
import { formatDate, formatRelative } from '@/lib/utils';
import { AvatarPicker, AvatarView } from '@/components/avatar';
import { Illustration } from '@/components/illustrations';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, ProgressBar, SectionHeader, Tabs } from '@/components/ui';
import { toast } from '@/lib/events';
import { CATEGORY_LABELS } from '@/lib/types';
import { ChildFormModal, StatusBadge, XpPill } from './shared';

export function ParentChildren() {
  const { state, children, can, isEducator } = useSession();
  const [open, setOpen] = useState(false);
  const base = isEducator ? '/educateur' : '/parent';

  return (
    <div>
      <SectionHeader
        eyebrow="Famille"
        title="Enfants"
        subtitle="Consulte les XP, le niveau, les statistiques et l’historique de chaque enfant."
        action={
          can('manageChildren') ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
              Ajouter un enfant
            </Button>
          ) : undefined
        }
      />
      {children.length === 0 ? (
        <Card>
          <EmptyState
            illustration="rocket"
            title="Aucun enfant dans ce espace"
            description="Ajoute un premier enfant pour lui confier des missions et suivre sa progression."
            action={
              can('manageChildren') ? (
                <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
                  Ajouter un enfant
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {children.map((child) => {
            const lp = levelProgress(child.xpTotal);
            const stats = childStats(state, child.id);
            return (
              <Card key={child.id} hover className="p-6">
                <Link href={`${base}/enfants/${child.id}`} className="block">
                  <div className="flex items-center gap-4">
                    <AvatarView config={child.avatar} size={76} ring />
                    <div className="min-w-0">
                      <h2 className="truncate text-xl font-extrabold">{child.firstName}</h2>
                      <p className="text-sm text-[var(--ink-soft)]">
                        Niveau {lp.level} · {lp.title}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <XpPill amount={child.xpBalance} />
                        {stats.pending > 0 && <Badge tone="gold">{stats.pending} à valider</Badge>}
                        {stats.toCorrect > 0 && <Badge tone="rose">{stats.toCorrect} à corriger</Badge>}
                      </div>
                    </div>
                  </div>
                  <div className="mt-5">
                    <div className="mb-1.5 flex justify-between text-xs font-semibold text-[var(--ink-soft)]">
                      <span>
                        {lp.current} / {lp.needed} XP
                      </span>
                      <span>Encore {lp.needed - lp.current} XP</span>
                    </div>
                    <ProgressBar value={lp.current} max={lp.needed} />
                  </div>
                  <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-2xl bg-[var(--muted)] p-3">
                      <p className="text-lg font-extrabold">{stats.completed}</p>
                      <p className="text-[11px] font-semibold text-[var(--ink-soft)]">Validées</p>
                    </div>
                    <div className="rounded-2xl bg-[var(--muted)] p-3">
                      <p className="text-lg font-extrabold">{stats.reserved}</p>
                      <p className="text-[11px] font-semibold text-[var(--ink-soft)]">En cours</p>
                    </div>
                    <div className="rounded-2xl bg-[var(--muted)] p-3">
                      <p className="text-lg font-extrabold">{stats.xpWeek}</p>
                      <p className="text-[11px] font-semibold text-[var(--ink-soft)]">XP semaine</p>
                    </div>
                  </div>
                  <p className="mt-5 text-center text-sm font-semibold text-[var(--violet)]">Voir le profil →</p>
                </Link>
              </Card>
            );
          })}
        </div>
      )}
      <ChildFormModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

export function ParentChildDetail({ id }: { id: string }) {
  const { state, can, isEducator } = useSession();
  const router = useRouter();
  const [tab, setTab] = useState<'stats' | 'history' | 'badges' | 'restrictions' | 'avatar'>('stats');
  const [editOpen, setEditOpen] = useState(false);
  const [bonusOpen, setBonusOpen] = useState(false);
  const [bonusAmount, setBonusAmount] = useState(25);
  const [bonusLabel, setBonusLabel] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [badgeOpen, setBadgeOpen] = useState(false);
  const [editingBadge, setEditingBadge] = useState<Parameters<typeof BadgeFormModal>[0]['badge']>(undefined);
  const base = isEducator ? '/educateur' : '/parent';

  const child = state.children.find((c) => c.id === id);
  if (!child) {
    return (
      <Card>
        <EmptyState illustration="rocket" title="Enfant introuvable" description="Ce profil n’existe plus dans ce espace." action={<Link href={`${base}/enfants`} className="fq-btn fq-btn-secondary">Retour aux enfants</Link>} />
      </Card>
    );
  }
  const lp = levelProgress(child.xpTotal);
  const stats = childStats(state, child.id);
  const badges = earnedBadges({ child, completed: stats.completed, onTime: stats.onTime, streak: stats.streak, categories: stats.categories, rewards: stats.rewards, xpWeek: stats.xpWeek, level: lp.level });
  const customBadges = state.badges.filter((b) => b.salonId === child.salonId);
  const earnedCustom = customBadges.filter((b) => badgeProgressFor(state, b, child.id).earned);
  const ledger = state.xpLedger.filter((e) => e.childId === child.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const history = state.progress.filter((p) => p.childId === child.id).sort((a, b) => b.reservedAt.localeCompare(a.reservedAt));
  const manage = can('manageChildren');

  const submitBonus = (e: React.FormEvent) => {
    e.preventDefault();
    const res = giveBonus(child.id, Number(bonusAmount), bonusLabel);
    if (!res.ok) return toast.error('Bonus impossible', res.error);
    toast.success(`+${bonusAmount} XP pour ${child.firstName}`);
    setBonusLabel('');
    setBonusOpen(false);
  };

  return (
    <div>
      <Link href={`${base}/enfants`} className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-soft)] hover:text-[var(--ink)]">
        <ArrowLeft className="h-4 w-4" /> Tous les enfants
      </Link>

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-6">
          <AvatarView config={child.avatar} size={112} ring />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold sm:text-3xl">{child.firstName}</h1>
              <Badge tone="violet">Niveau {lp.level}</Badge>
              <Badge tone="gray">{lp.title}</Badge>
            </div>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">Membre depuis le {formatDate(child.createdAt)}</p>
            <div className="mt-4 max-w-md">
              <div className="mb-1.5 flex justify-between text-xs font-semibold text-[var(--ink-soft)]">
                <span>
                  {lp.current} / {lp.needed} XP
                </span>
                <span>Niveau {lp.level + 1} à {lp.nextAt} XP</span>
              </div>
              <ProgressBar value={lp.current} max={lp.needed} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <XpPill amount={child.xpBalance} size="lg" />
              <Badge tone="blue">{child.xpTotal} XP cumulés</Badge>
            </div>
          </div>
        </div>
        {manage && (
          <div className="mt-6 flex flex-wrap gap-2.5 border-t border-[var(--line)] pt-5">
            <Button variant="secondary" size="sm" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditOpen(true)}>
              Modifier
            </Button>
            <Button variant="gold" size="sm" icon={<Sparkles className="h-4 w-4" />} onClick={() => setBonusOpen(true)}>
              Donner un bonus XP
            </Button>
            {!child.accountId && (
              <Button
                variant="secondary"
                size="sm"
                icon={<KeyRound className="h-4 w-4" />}
                onClick={() => {
                  const res = createChildAccess(child.id);
                  if (res.ok) toast.success('Accès créé', `${child.firstName} peut se connecter avec le code enfant du espace.`);
                  else toast.error('Création impossible', res.error);
                }}
              >
                Créer un accès de connexion
              </Button>
            )}
            <Button variant="danger" size="sm" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmDelete(true)}>
              Supprimer
            </Button>
          </div>
        )}
      </Card>

      <div className="mt-6">
        <Tabs
          tabs={[
            { id: 'stats', label: 'Statistiques' },
            { id: 'history', label: 'Historique', count: history.length },
            { id: 'badges', label: 'Badges', count: badges.length + earnedCustom.length },
            { id: 'restrictions', label: 'Restrictions' },
            { id: 'avatar', label: 'Avatar' },
          ]}
          value={tab}
          onChange={(v) => setTab(v as typeof tab)}
        />
      </div>

      {tab === 'stats' && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              { label: 'Missions validées', value: stats.completed, icon: <Check className="h-4 w-4" />, tone: 'teal' as const },
              { label: 'En attente de validation', value: stats.pending, icon: <Star className="h-4 w-4" />, tone: 'gold' as const },
              { label: 'À corriger', value: stats.toCorrect, icon: <TrendingUp className="h-4 w-4" />, tone: 'rose' as const },
              { label: 'Série de jours actifs', value: `${stats.streak} j`, icon: <Flame className="h-4 w-4" />, tone: 'rose' as const },
              { label: 'Missions dans les temps', value: stats.onTime, icon: <Award className="h-4 w-4" />, tone: 'violet' as const },
              { label: 'Récompenses obtenues', value: stats.rewards, icon: <Gift className="h-4 w-4" />, tone: 'gold' as const },
            ].map((s) => (
              <div key={s.label} className="fq-card flex items-center gap-4 p-5">
                <span className={`fq-badge fq-badge-${s.tone} p-3`}>{s.icon}</span>
                <div>
                  <p className="text-2xl font-extrabold">{s.value}</p>
                  <p className="text-sm text-[var(--ink-soft)]">{s.label}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="mb-4 text-lg font-bold">Répartition des missions</h2>
              {stats.byCategory.length === 0 ? (
                <p className="text-sm text-[var(--ink-soft)]">Aucune mission validée pour le moment.</p>
              ) : (
                <div className="space-y-3">
                  {stats.byCategory.map((c) => (
                    <div key={c.category}>
                      <div className="mb-1 flex justify-between text-sm font-semibold">
                        <span>{categoryLabel(c.category)}</span>
                        <span className="text-[var(--ink-soft)]">{c.count}</span>
                      </div>
                      <ProgressBar value={c.count} max={stats.completed} />
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <Card className="p-6">
              <h2 className="mb-4 text-lg font-bold">Badges obtenus</h2>
              {badges.length === 0 && earnedCustom.length === 0 ? (
                <p className="text-sm text-[var(--ink-soft)]">Les badges apparaîtront après les premières missions.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {earnedCustom.map((b) => (
                    <div key={b.id} className="fq-card-flat fq-badge-shine flex flex-col items-center gap-2 p-3 text-center">
                      <Illustration name={b.illustration} size={52} />
                      <p className="text-xs font-bold">{b.name}</p>
                      <Badge tone="gold">Famille</Badge>
                    </div>
                  ))}
                  {badges.map((b) => (
                    <div key={b.id} className="fq-card-flat flex flex-col items-center gap-2 p-3 text-center">
                      <Illustration name={b.illustration} size={52} />
                      <p className="text-xs font-bold">{b.name}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <h2 className="mb-4 text-lg font-bold">Journal des XP</h2>
            {ledger.length === 0 ? (
              <p className="text-sm text-[var(--ink-soft)]">Aucun gain d’XP pour le moment.</p>
            ) : (
              <div className="space-y-3">
                {ledger.slice(0, 30).map((e) => (
                  <div key={e.id} className="flex items-center gap-3">
                    <Illustration name={e.kind === 'reward' ? 'gift' : e.kind === 'bonus' ? 'star' : 'flag'} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{e.label}</p>
                      <p className="text-xs text-[var(--ink-faint)]">{formatRelative(e.createdAt)}</p>
                    </div>
                    <span className={`text-sm font-bold ${e.amount > 0 ? 'text-[#0b8275]' : 'text-[var(--ink-soft)]'}`}>
                      {e.amount > 0 ? '+' : ''}
                      {e.amount} XP
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card className="p-6">
            <h2 className="mb-4 text-lg font-bold">Missions récentes</h2>
            {history.length === 0 ? (
              <p className="text-sm text-[var(--ink-soft)]">Aucune mission pour le moment.</p>
            ) : (
              <div className="space-y-3">
                {history.slice(0, 30).map((p) => {
                  const mission = state.missions.find((m) => m.id === p.missionId);
                  if (!mission) return null;
                  return (
                    <div key={p.id} className="fq-card-flat flex items-center gap-3 p-3">
                      <Illustration name={mission.illustration} size={44} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{mission.title}</p>
                        <p className="text-xs text-[var(--ink-faint)]">{formatRelative(p.reservedAt)}</p>
                        {p.comment && <p className="mt-1 text-xs italic text-[var(--ink-soft)]">« {p.comment} »</p>}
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

      {tab === 'restrictions' && (
        <Card className="mt-6 p-6">
          <h2 className="mb-4 text-lg font-bold">Restrictions de {child.firstName}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="fq-card-flat p-4">
              <p className="text-sm text-[var(--ink-soft)]">Missions maximum par jour</p>
              <p className="text-lg font-bold">{child.restrictions.maxDailyMissions > 0 ? child.restrictions.maxDailyMissions : 'Illimité'}</p>
            </div>
            <div className="fq-card-flat p-4">
              <p className="text-sm text-[var(--ink-soft)]">Prix maximum d’une récompense</p>
              <p className="text-lg font-bold">{child.restrictions.maxRewardPrice > 0 ? `${child.restrictions.maxRewardPrice} XP` : 'Illimité'}</p>
            </div>
            <div className="fq-card-flat p-4">
              <p className="text-sm text-[var(--ink-soft)]">Boutique</p>
              <p className="text-lg font-bold">{child.restrictions.canBuyRewards ? 'Autorisée' : 'Désactivée'}</p>
            </div>
            <div className="fq-card-flat p-4">
              <p className="text-sm text-[var(--ink-soft)]">Classement</p>
              <p className="text-lg font-bold">{child.restrictions.canSeeLeaderboard ? 'Visible' : 'Masqué'}</p>
            </div>
          </div>
          <div className="mt-4">
            <p className="text-sm text-[var(--ink-soft)]">Catégories masquées</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {child.restrictions.hiddenCategories.length === 0 ? <Badge tone="gray">Aucune</Badge> : child.restrictions.hiddenCategories.map((c) => <Badge key={c} tone="rose">{categoryLabel(c)}</Badge>)}
            </div>
          </div>
          {manage && (
            <Button variant="secondary" className="mt-5" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditOpen(true)}>
              Modifier les restrictions
            </Button>
          )}
        </Card>
      )}

      {tab === 'badges' && (
        <Card className="mt-6 p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Badges de {child.firstName}</h2>
            {manage && (
              <Button size="sm" variant="gold" icon={<Plus className="h-4 w-4" />} onClick={() => { setEditingBadge(undefined); setBadgeOpen(true); }}>
                Nouveau badge
              </Button>
            )}
          </div>
          {customBadges.length === 0 ? (
            <EmptyState
              illustration="star"
              title="Aucun badge personnalisé"
              description="Crée des badges liés à un palier mesurable : XP, missions validées, récompenses… Ils se débloquent automatiquement."
              action={manage ? <Button variant="gold" onClick={() => { setEditingBadge(undefined); setBadgeOpen(true); }}>Créer un badge</Button> : undefined}
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {customBadges.map((b, i) => {
                const p = badgeProgressFor(state, b, child.id);
                return (
                  <div key={b.id} className={`fq-card-flat fq-anim-pop p-4 ${p.earned ? 'fq-badge-shine' : ''}`} style={{ animationDelay: `${i * 0.05}s` }}>
                    <div className="flex items-center gap-3">
                      <Illustration name={b.illustration} size={56} />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">{b.name}</p>
                        <p className="text-xs text-[var(--ink-soft)]">{BADGE_METRIC_LABELS[b.metric]} · palier {b.threshold}</p>
                      </div>
                      {p.earned ? <Badge tone="gold">Gagné</Badge> : <Badge tone="gray">{p.value}/{p.threshold}</Badge>}
                    </div>
                    {!p.earned && <ProgressBar value={p.value} max={p.threshold} gold className="mt-3" />}
                    {b.description && <p className="mt-2 text-xs text-[var(--ink-soft)]">{b.description}</p>}
                    {manage && (
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => { setEditingBadge(b); setBadgeOpen(true); }}>
                          Modifier
                        </Button>
                        <Link href={`${base}/badges`} className="fq-btn fq-btn-ghost fq-btn-sm">
                          Tout gérer
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {badges.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-3 font-bold">Badges d’aventure gagnés ({badges.length})</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {badges.map((b) => (
                  <div key={b.id} className="fq-card-flat flex flex-col items-center gap-2 p-3 text-center">
                    <Illustration name={b.illustration} size={52} />
                    <p className="text-xs font-bold">{b.name}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {tab === 'avatar' && (
        <Card className="mt-6 p-6">
          <h2 className="mb-4 text-lg font-bold">Avatar de {child.firstName}</h2>
          {manage ? (
            <AvatarPicker
              value={child.avatar}
              onChange={(avatar) => {
                const res = saveChild({ firstName: child.firstName, avatar, restrictions: child.restrictions }, child.id);
                if (res.ok) toast.success('Avatar mis à jour');
                else toast.error('Mise à jour impossible', res.error);
              }}
            />
          ) : (
            <div className="flex justify-center">
              <AvatarView config={child.avatar} size={160} />
            </div>
          )}
        </Card>
      )}

      <ChildFormModal open={editOpen} onClose={() => setEditOpen(false)} child={child} />
      <BadgeFormModal open={badgeOpen} onClose={() => { setBadgeOpen(false); setEditingBadge(undefined); }} badge={editingBadge} />
      <Modal open={bonusOpen} onClose={() => setBonusOpen(false)} title={`Bonus XP pour ${child.firstName}`} size="sm" illustration="star">
        <form onSubmit={submitBonus} className="space-y-4">
          <Field label="Montant en XP" required>
            <Input type="number" min={1} max={1000} value={bonusAmount} onChange={(e) => setBonusAmount(Number(e.target.value))} required />
          </Field>
          <Field label="Motif">
            <Input value={bonusLabel} onChange={(e) => setBonusLabel(e.target.value)} placeholder="Coup de main spontané" />
          </Field>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => setBonusOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" variant="gold">
              Attribuer
            </Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={confirmDelete}
        title={`Supprimer ${child.firstName} ?`}
        description="Ses missions, son historique et ses XP seront supprimés de ce espace. Cette action est irréversible."
        confirmLabel="Supprimer"
        tone="danger"
        onConfirm={() => {
          const res = deleteChild(child.id);
          if (res.ok) {
            toast.success('Profil supprimé');
            router.push(`${base}/enfants`);
          } else toast.error('Suppression impossible', res.error);
        }}
        onClose={() => setConfirmDelete(false)}
      />
    </div>
  );
}
