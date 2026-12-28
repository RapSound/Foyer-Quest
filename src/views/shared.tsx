'use client';

import { slotXp } from '@/lib/types';
import React, { useState } from 'react';
import { Check, Clock, Sparkles, Star, Users } from 'lucide-react';
import { AvatarPicker, AvatarView } from '@/components/avatar';
import { Illustration, IllustrationPicker, MISSION_ILLUSTRATIONS, REWARD_ILLUSTRATIONS } from '@/components/illustrations';
import { Badge, Button, Field, Input, Modal, Pill, Select, Switch, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { reviewProgress, saveChild, saveMission, saveReward, type MissionInput, type RewardInput, type ReviewDecision } from '@/lib/domain';
import { toast } from '@/lib/events';
import { xpForDifficulty } from '@/lib/levels';
import { toDateKey } from '@/lib/utils';
import {
  CATEGORY_LABELS,
  SLOTS,
  Slot,
  categoriesOf,
  categoryLabel,
  DIFFICULTY_LABELS,
  FREQUENCY_LABELS,
  MODE_LABELS,
  VALIDATION_LABELS,
  defaultRestrictions,
  type AvatarConfig,
  type Child,
  type Difficulty,
  type Frequency,
  type AssignMode,
  type Mission,
  type MissionCategory,
  type MissionProgress,
  type ProgressStatus,
  type Reward,
  type ValidationMode,
  type ChildRestrictions,
} from '@/lib/types';

export function XpPill({ amount, size = 'sm' }: { amount: number; size?: 'sm' | 'lg' }) {
  if (!amount) return <span className="font-bold">Obligation</span>;
  return (
    <span className={`fq-badge fq-badge-gold ${size === 'lg' ? 'px-4 py-2 text-base' : ''}`}>
      <Star className={`${size === 'lg' ? 'h-5 w-5' : 'h-3.5 w-3.5'} fill-[var(--gold)] text-[var(--gold)]`} />
      {amount} XP
    </span>
  );
}

export const STATUS_LABELS: Record<ProgressStatus, string> = {
  reserved: 'En cours',
  pending: 'En attente',
  to_correct: 'À corriger',
  validated: 'Validée',
  refused: 'Refusée',
};

export function StatusBadge({ status }: { status: ProgressStatus }) {
  const tone = status === 'validated' ? 'green' : status === 'pending' ? 'gold' : status === 'to_correct' ? 'rose' : status === 'refused' ? 'red' : 'violet';
  return <Badge tone={tone}>{STATUS_LABELS[status]}</Badge>;
}

export function DifficultyStars({ level }: { level: Difficulty }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={DIFFICULTY_LABELS[level]}>
      {[1, 2, 3].map((i) => (
        <Star key={i} className={`h-3.5 w-3.5 ${i <= level ? 'fill-[var(--gold)] text-[var(--gold)]' : 'text-[#d9dcea]'}`} />
      ))}
    </span>
  );
}

export function ModeBadge({ mission }: { mission: Mission }) {
  const tone = mission.mode === 'auto' ? 'teal' : mission.mode === 'direct' ? 'violet' : mission.mode === 'limited' ? 'sky' : 'gray';
  return <Badge tone={tone}>{MODE_LABELS[mission.mode]}</Badge>;
}

function ChildMultiSelect({ selected, onChange }: { selected: string[]; onChange: (next: string[]) => void }) {
  const { children } = useSession();
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <div className="flex flex-wrap gap-2">
      {children.map((child) => {
        const active = selected.includes(child.id);
        return (
          <button
            key={child.id}
            type="button"
            onClick={() => toggle(child.id)}
            className={`flex items-center gap-2 rounded-full border py-1.5 pr-3.5 pl-1.5 text-sm font-semibold transition ${active ? 'border-[var(--violet)] bg-[var(--violet-soft)] text-[#5a3fd6]' : 'border-[var(--line)] bg-white text-[var(--ink-soft)]'}`}
          >
            <AvatarView config={child.avatar} size={28} />
            {child.firstName}
            {active && <Check className="h-3.5 w-3.5" />}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mission
// ---------------------------------------------------------------------------

function MissionForm({ mission, onClose }: { mission?: Mission; onClose: () => void }) {
  const { salon } = useSession();
  const [title, setTitle] = useState(mission?.title ?? '');
  const [description, setDescription] = useState(mission?.description ?? '');
  const [illustration, setIllustration] = useState(mission?.illustration ?? 'bed');
  const [category, setCategory] = useState<MissionCategory>(mission?.category ?? 'chambre');
  const [difficulty, setDifficulty] = useState<Difficulty>(mission?.difficulty ?? 1);
  const [mandatory, setMandatory] = useState(!!(mission as { mandatory?: boolean } | undefined)?.mandatory);
  const [xp, setXp] = useState(mission?.xp ?? 40);
  const [duration, setDuration] = useState(mission?.durationMinutes ?? 15);
  const [startDate, setStartDate] = useState(mission?.startDate ?? toDateKey());
  const [dueDate, setDueDate] = useState(mission?.dueDate ?? '');
  const [frequency, setFrequency] = useState<Frequency>(mission?.frequency ?? 'daily');
  const [mode, setMode] = useState<AssignMode>(mission?.mode ?? 'first_come');
  const [maxParticipants, setMaxParticipants] = useState(mission?.maxParticipants ?? 2);
  const [assignedChildIds, setAssignedChildIds] = useState<string[]>(mission?.assignedChildIds ?? []);
  const [validation, setValidation] = useState<ValidationMode>(mission?.validation ?? salon?.settings.defaultValidation ?? 'parent');
  const [error, setError] = useState('');
  const [slots, setSlots] = useState<Slot[]>(mission?.slots ?? []);
  const [slotConfig, setSlotConfig] = useState(mission?.slotConfig ?? {});
  const tune = (x: Slot, key: 'places' | 'xp', value: string, max: number) =>
    setSlotConfig((c) => ({ ...c, [x]: { ...c[x], [key]: Math.min(max, Math.max(0, Math.round(Number(value)))) || undefined } }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: MissionInput = {
      title,
      description,
      illustration,
      category,
      slots,
      slotConfig,
      difficulty,
      xp: mandatory ? 0 : Number(xp),
      mandatory,
      durationMinutes: Number(duration),
      startDate,
      dueDate: dueDate || undefined,
      frequency,
      mode,
      maxParticipants: mode === 'limited' ? Number(maxParticipants) : 1,
      assignedChildIds: mode === 'direct' ? assignedChildIds : mode === 'auto' ? assignedChildIds : [],
      validation,
    };
    const res = saveMission(input, mission?.id);
    if (!res.ok) return setError(res.error);
    toast.success(mission ? 'Mission mise à jour' : 'Mission créée', res.value.title);
    onClose();
  };

  const modeDescriptions: Record<AssignMode, string> = {
    first_come: 'Le premier enfant qui réserve obtient la mission.',
    limited: 'Le parent fixe le nombre maximum de participants.',
    auto: 'Distribution aléatoire pondérée selon les XP et les missions déjà attribuées.',
    direct: 'Attribuée directement à un ou plusieurs enfants.',
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {error && <p className="rounded-2xl bg-[#fdeaea] px-4 py-3 text-sm font-medium text-[#c22d32]">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom de la mission" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ranger ma chambre" required />
        </Field>
        <Field label="Créneaux (facultatif)">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(SLOTS) as Slot[]).map((x) => (
              <label key={x} className="flex items-center gap-1.5 text-sm font-semibold">
                <input type="checkbox" checked={slots.includes(x)}
                  onChange={() => setSlots((Object.keys(SLOTS) as Slot[]).filter((y) => (y === x) !== slots.includes(y)))} />
                {SLOTS[x]}
              </label>
            ))}
          </div>
          {slots.map((x) => (
            <div key={x} className="mt-2 flex items-center gap-2 text-sm">
              <span className="w-24 font-semibold">{SLOTS[x]}</span>
              {(['places', 'xp'] as const).map((key) => (
                <input key={key} type="number" min={1} inputMode="numeric" aria-label={`${key === 'xp' ? 'XP' : 'Places'} ${SLOTS[x]}`}
                  placeholder={key === 'xp' ? 'XP' : 'Places'} value={slotConfig[x]?.[key] ?? ''}
                  onChange={(e) => tune(x, key, e.target.value, key === 'xp' ? 1000 : 20)}
                  className="w-20 rounded-xl border border-black/15 bg-transparent px-3 py-2" />
              ))}
            </div>
          ))}
          {slots.length > 0 && <p className="mt-2 text-xs">Case vide : valeur de la mission.</p>}
        </Field>
        <Field label="Catégorie">
          <Select value={category} onChange={(e) => setCategory(e.target.value as MissionCategory)}>
            {categoriesOf(salon).map((c) => (
              <option key={c} value={c}>
                {categoryLabel(c)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Description">
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ce qu’il faut faire pour réussir la mission." />
      </Field>
      <div>
        <p className="fq-label">Illustration</p>
        <IllustrationPicker options={MISSION_ILLUSTRATIONS} value={illustration} onChange={setIllustration} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <p className="fq-label">Difficulté</p>
          <div className="flex gap-2">
            {([1, 2, 3] as Difficulty[]).map((d) => (
              <Pill key={d} active={difficulty === d} onClick={() => setDifficulty(d)}>
                {DIFFICULTY_LABELS[d]}
              </Pill>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-3 font-bold"><input type="checkbox" className="h-5 w-5" checked={mandatory} onChange={(e) => { setMandatory(e.target.checked); if (!e.target.checked && xp < 5) setXp(10); }} />Obligation (à faire, sans XP)</label>
        {!mandatory && <Field label="XP attribués" hint={`Suggestion : ${xpForDifficulty(difficulty)} XP`} required>
          <Input type="number" min={5} max={1000} value={xp} onChange={(e) => setXp(Number(e.target.value))} required />
        </Field>}
        <Field label="Durée estimée (min)" required>
          <Input type="number" min={1} max={480} value={duration} onChange={(e) => setDuration(Number(e.target.value))} required />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Fréquence">
          <Select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
            {(Object.keys(FREQUENCY_LABELS) as Frequency[]).map((f) => (
              <option key={f} value={f}>
                {FREQUENCY_LABELS[f]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date de début" required>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        </Field>
        <Field label="Échéance" hint={frequency === 'once' ? 'Date limite de la mission' : 'Optionnel'}>
          <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </Field>
      </div>
      <div>
        <p className="fq-label">Mode d’attribution</p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {(Object.keys(MODE_LABELS) as AssignMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-2xl border p-4 text-left transition ${mode === m ? 'border-[var(--violet)] bg-[var(--violet-soft)]' : 'border-[var(--line)] hover:border-[#cfd4e6]'}`}
            >
              <span className="block font-bold">{MODE_LABELS[m]}</span>
              <span className="mt-1 block text-xs text-[var(--ink-soft)]">{modeDescriptions[m]}</span>
            </button>
          ))}
        </div>
      </div>
      {mode === 'limited' && (
        <Field label="Nombre maximum de participants" required>
          <Input type="number" min={1} max={20} value={maxParticipants} onChange={(e) => setMaxParticipants(Number(e.target.value))} required />
        </Field>
      )}
      {(mode === 'direct' || mode === 'auto') && (
        <div>
          <p className="fq-label">{mode === 'direct' ? 'Enfants concernés' : 'Limiter à certains enfants (optionnel)'}</p>
          <ChildMultiSelect selected={assignedChildIds} onChange={setAssignedChildIds} />
        </div>
      )}
      <div>
        <p className="fq-label">Validation</p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {(['auto', 'parent'] as ValidationMode[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setValidation(v)}
              className={`rounded-2xl border p-4 text-left transition ${validation === v ? 'border-[var(--violet)] bg-[var(--violet-soft)]' : 'border-[var(--line)] hover:border-[#cfd4e6]'}`}
            >
              <span className="block font-bold">{VALIDATION_LABELS[v]}</span>
              <span className="mt-1 block text-xs text-[var(--ink-soft)]">
                {v === 'auto' ? 'Les XP sont attribués dès que l’enfant signale la mission terminée.' : 'Le parent reçoit une demande et peut accepter, refuser ou demander une correction.'}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" size="lg">
          {mission ? 'Enregistrer' : 'Créer la mission'}
        </Button>
      </div>
    </form>
  );
}

export function MissionFormModal({ open, onClose, mission }: { open: boolean; onClose: () => void; mission?: Mission }) {
  return (
    <Modal open={open} onClose={onClose} title={mission ? 'Modifier la mission' : 'Nouvelle mission'} subtitle="Les XP sont attribués une seule fois, après validation." size="xl" illustration={mission?.illustration ?? 'flag'}>
      {open && <MissionForm key={mission?.id ?? 'new'} mission={mission} onClose={onClose} />}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Validation parentale
// ---------------------------------------------------------------------------

export function ReviewModal({ progress, onClose }: { progress: MissionProgress | null; onClose: () => void }) {
  const { state } = useSession();
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  if (!progress) return null;
  const mission = state.missions.find((m) => m.id === progress.missionId);
  const child = state.children.find((c) => c.id === progress.childId);
  if (!mission || !child) return null;

  const decide = (decision: ReviewDecision) => {
    setError('');
    const res = reviewProgress(progress.id, decision, comment);
    if (!res.ok) return setError(res.error);
    if (decision === 'accept') toast.success('Mission validée', `${child.firstName} reçoit ${slotXp(mission, progress.slot)} XP.`);
    if (decision === 'correct') toast.show('Correction demandée', 'info', `Commentaire envoyé à ${child.firstName}.`);
    if (decision === 'refuse') toast.show('Mission refusée', 'info', `${child.firstName} est informé.`);
    setComment('');
    onClose();
  };

  return (
    <Modal open={!!progress} onClose={onClose} title="Valider la mission" subtitle={`${child.firstName} · ${mission.title}`} illustration={mission.illustration}>
      <div className="space-y-4">
        {error && <p className="rounded-2xl bg-[#fdeaea] px-4 py-3 text-sm font-medium text-[#c22d32]">{error}</p>}
        <div className="fq-card-flat flex items-center gap-4 p-4">
          <AvatarView config={child.avatar} size={56} />
          <div className="min-w-0 flex-1">
            <p className="font-bold">{mission.title}</p>
            <p className="text-sm text-[var(--ink-soft)]">{mission.description || 'Aucune description.'}</p>
          </div>
          <XpPill amount={slotXp(mission, progress.slot)} />
        </div>
        {progress.childNote && (
          <div className="rounded-2xl bg-[var(--violet-soft)] p-4">
            <p className="text-xs font-bold tracking-wider text-[#5a3fd6] uppercase">Message de {child.firstName}</p>
            <p className="mt-1 text-sm">{progress.childNote}</p>
          </div>
        )}
        <Field label="Commentaire (obligatoire pour demander une correction)">
          <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Bravo, c’est impeccable !" />
        </Field>
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="danger" onClick={() => decide('refuse')}>
            Refuser
          </Button>
          <Button variant="secondary" onClick={() => decide('correct')}>
            Demander une correction
          </Button>
          <Button variant="teal" icon={<Check className="h-4 w-4" />} onClick={() => decide('accept')}>
            Accepter et attribuer {slotXp(mission, progress.slot)} XP
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Enfant
// ---------------------------------------------------------------------------

function ChildForm({ child, onClose }: { child?: Child; onClose: () => void }) {
  const { salon } = useSession();
  const [firstName, setFirstName] = useState(child?.firstName ?? '');
  const [avatar, setAvatar] = useState<AvatarConfig>(child?.avatar ?? { skin: 1, hair: 0, hairColor: 1, eyes: 0, mouth: 1, extra: 0, bg: 1 });
  const [restrictions, setRestrictions] = useState<ChildRestrictions>(child?.restrictions ?? defaultRestrictions());
  const [error, setError] = useState('');
  const set = (patch: Partial<ChildRestrictions>) => setRestrictions({ ...restrictions, ...patch });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveChild({ firstName, avatar, restrictions }, child?.id);
    if (!res.ok) return setError(res.error);
    toast.success(child ? 'Profil mis à jour' : 'Enfant ajouté', res.value.firstName);
    onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      {error && <p className="rounded-2xl bg-[#fdeaea] px-4 py-3 text-sm font-medium text-[#c22d32]">{error}</p>}
      <Field label="Prénom" required>
        <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Lucas" required />
      </Field>
      <div>
        <p className="fq-label">Avatar</p>
        <AvatarPicker value={avatar} onChange={setAvatar} />
      </div>
      <div className="space-y-4 rounded-2xl bg-[var(--muted)] p-5">
        <p className="font-bold">Restrictions</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Missions maximum par jour" hint="0 = illimité">
            <Input type="number" min={0} max={20} value={restrictions.maxDailyMissions} onChange={(e) => set({ maxDailyMissions: Number(e.target.value) })} />
          </Field>
          <Field label="Prix maximum d’une récompense" hint="0 = illimité">
            <Input type="number" min={0} value={restrictions.maxRewardPrice} onChange={(e) => set({ maxRewardPrice: Number(e.target.value) })} />
          </Field>
        </div>
        <Switch checked={restrictions.canBuyRewards} onChange={(v) => set({ canBuyRewards: v })} label="Accès à la boutique" description="Autorise les achats et demandes de récompenses." />
        <Switch checked={restrictions.canSeeLeaderboard} onChange={(v) => set({ canSeeLeaderboard: v })} label="Accès au classement" description="L’enfant peut voir le classement familial." />
        <div>
          <p className="fq-label">Catégories de missions masquées</p>
          <div className="flex flex-wrap gap-2">
            {categoriesOf(salon).map((c) => (
              <Pill
                key={c}
                active={restrictions.hiddenCategories.includes(c)}
                onClick={() => set({ hiddenCategories: restrictions.hiddenCategories.includes(c) ? restrictions.hiddenCategories.filter((x) => x !== c) : [...restrictions.hiddenCategories, c] })}
              >
                {categoryLabel(c)}
              </Pill>
            ))}
          </div>
        </div>
      </div>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" size="lg">
          {child ? 'Enregistrer' : 'Ajouter l’enfant'}
        </Button>
      </div>
    </form>
  );
}

export function ChildFormModal({ open, onClose, child }: { open: boolean; onClose: () => void; child?: Child }) {
  return (
    <Modal open={open} onClose={onClose} title={child ? `Modifier ${child.firstName}` : 'Ajouter un enfant'} size="lg" illustration="rocket">
      {open && <ChildForm key={child?.id ?? 'new'} child={child} onClose={onClose} />}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Récompense
// ---------------------------------------------------------------------------

function RewardForm({ reward, onClose }: { reward?: Reward; onClose: () => void }) {
  const [name, setName] = useState(reward?.name ?? '');
  const [illustration, setIllustration] = useState(reward?.illustration ?? 'gift');
  const [description, setDescription] = useState(reward?.description ?? '');
  const [price, setPrice] = useState(reward?.price ?? 100);
  const [unlimited, setUnlimited] = useState(reward ? reward.quantity < 0 : true);
  const [quantity, setQuantity] = useState(reward && reward.quantity > 0 ? reward.quantity : 3);
  const [conditions, setConditions] = useState(reward?.conditions ?? '');
  const [allowedChildIds, setAllowedChildIds] = useState<string[]>(reward?.allowedChildIds ?? []);
  const [validation, setValidation] = useState<ValidationMode>(reward?.validation ?? 'parent');
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: RewardInput = {
      name,
      illustration,
      description,
      price: Number(price),
      quantity: unlimited ? -1 : Number(quantity),
      conditions,
      allowedChildIds,
      validation,
    };
    const res = saveReward(input, reward?.id);
    if (!res.ok) return setError(res.error);
    toast.success(reward ? 'Récompense mise à jour' : 'Récompense ajoutée', res.value.name);
    onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {error && <p className="rounded-2xl bg-[#fdeaea] px-4 py-3 text-sm font-medium text-[#c22d32]">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Soirée cinéma" required />
        </Field>
        <Field label="Prix en XP" required>
          <Input type="number" min={1} max={100000} value={price} onChange={(e) => setPrice(Number(e.target.value))} required />
        </Field>
      </div>
      <Field label="Description">
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ce que la récompense permet." />
      </Field>
      <div>
        <p className="fq-label">Illustration</p>
        <IllustrationPicker options={REWARD_ILLUSTRATIONS} value={illustration} onChange={setIllustration} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-3">
          <Switch checked={unlimited} onChange={setUnlimited} label="Quantité illimitée" />
          {!unlimited && (
            <Field label="Quantité disponible">
              <Input type="number" min={0} max={999} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
            </Field>
          )}
        </div>
        <div>
          <p className="fq-label">Gestion des achats</p>
          <div className="flex flex-wrap gap-2">
            <Pill active={validation === 'auto'} onClick={() => setValidation('auto')}>
              Automatique
            </Pill>
            <Pill active={validation === 'parent'} onClick={() => setValidation('parent')}>
              Validation parentale
            </Pill>
          </div>
        </div>
      </div>
      <Field label="Conditions" hint="Par exemple : pas plus d’une fois par semaine">
        <Input value={conditions} onChange={(e) => setConditions(e.target.value)} placeholder="Selon la météo" />
      </Field>
      <div>
        <p className="fq-label">Enfants autorisés (aucune sélection = tous les enfants)</p>
        <ChildMultiSelect selected={allowedChildIds} onChange={setAllowedChildIds} />
      </div>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" size="lg" variant="gold">
          {reward ? 'Enregistrer' : 'Ajouter à la boutique'}
        </Button>
      </div>
    </form>
  );
}

export function RewardFormModal({ open, onClose, reward }: { open: boolean; onClose: () => void; reward?: Reward }) {
  return (
    <Modal open={open} onClose={onClose} title={reward ? 'Modifier la récompense' : 'Nouvelle récompense'} size="xl" illustration={reward?.illustration ?? 'gift'}>
      {open && <RewardForm key={reward?.id ?? 'new'} reward={reward} onClose={onClose} />}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Petits blocs partagés
// ---------------------------------------------------------------------------

export function MissionMeta({ mission }: { mission: Mission }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge tone="blue">{categoryLabel(mission.category)}</Badge>
      <Badge tone="gray">
        <Clock className="h-3 w-3" /> {mission.durationMinutes} min
      </Badge>
      <DifficultyStars level={mission.difficulty} />
    </div>
  );
}

export function ChildAvatarStack({ ids }: { ids: string[] }) {
  const { state } = useSession();
  const children = ids.map((id) => state.children.find((c) => c.id === id)).filter((c): c is Child => !!c);
  if (children.length === 0) return <span className="text-xs text-[var(--ink-faint)]">Aucun enfant</span>;
  return (
    <span className="flex items-center">
      {children.slice(0, 5).map((c, i) => (
        <AvatarView key={c.id} config={c.avatar} size={30} className="-ml-2 rounded-full ring-2 ring-white first:ml-0" />
      ))}
      {children.length > 5 && <span className="ml-1 text-xs font-semibold text-[var(--ink-soft)]">+{children.length - 5}</span>}
    </span>
  );
}

export function ChildMini({ child, subtitle }: { child: Child; subtitle?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <AvatarView config={child.avatar} size={44} />
      <div className="min-w-0">
        <p className="truncate font-bold">{child.firstName}</p>
        {subtitle && <p className="truncate text-xs text-[var(--ink-soft)]">{subtitle}</p>}
      </div>
    </div>
  );
}

export function SlotsInfo({ taken, slots }: { taken: number; slots: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-soft)]">
      <Users className="h-3.5 w-3.5" /> {taken}/{slots} place{slots > 1 ? 's' : ''}
    </span>
  );
}

export function SparkleBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="fq-badge fq-badge-violet">
      <Sparkles className="h-3 w-3" />
      {children}
    </span>
  );
}

export function IllustrationTile({ name, size = 72 }: { name: string; size?: number }) {
  return <Illustration name={name} size={size} />;
}
