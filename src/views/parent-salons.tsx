'use client';

import { Link2 } from 'lucide-react';
import React, { useState } from 'react';
import { Copy, Home, Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import { useSession } from '@/lib/session';
import { createSalon, deleteSalon, findInvite, joinWithCode, regenerateInvite, switchSalon, updateSalon } from '@/lib/domain';
import { AvatarView } from '@/components/avatar';
import { Illustration } from '@/components/illustrations';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, SectionHeader } from '@/components/ui';
import { toast } from '@/lib/events';
import { ROLE_LABELS, type Role } from '@/lib/types';

const ROLE_HINTS: Record<Role, string> = {
  child: 'À donner aux enfants pour créer leur profil.',
  educator: 'À donner à un éducateur ou intervenant.',
  parent: 'À donner à un co-parent administrateur.',
};

export function ParentSalons() {
  const { state, account, salon, isEducator } = useSession();
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [salonName, setSalonName] = useState(salon?.name ?? '');
  const [joinCode, setJoinCode] = useState('');
  const [joinFound, setJoinFound] = useState<ReturnType<typeof findInvite>>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!account || !salon) return null;

  const isParent = !isEducator;
  const memberships = account.memberships.map((m) => ({ role: m.role, salon: state.salons.find((s) => s.id === m.salonId) })).filter((m) => m.salon);
  const members = state.accounts.filter((a) => a.memberships.some((m) => m.salonId === salon.id));
  const salonChildren = state.children.filter((c) => c.salonId === salon.id);
  const salonMissions = state.missions.filter((m) => m.salonId === salon.id);

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Code copié', code);
    } catch {
      toast.show('Code d’invitation', 'info', code);
    }
  };

  const lookup = (e: React.FormEvent) => {
    e.preventDefault();
    const found = findInvite(state, joinCode);
    setJoinFound(found);
    if (!found) toast.error('Code introuvable', 'Vérifie le code donné par un parent.');
  };

  const join = () => {
    if (!joinFound) return;
    const res = joinWithCode(joinCode);
    if (res.ok) {
      toast.success(`Tu as rejoint « ${res.value.name} »`);
      setJoinCode('');
      setJoinFound(null);
    } else toast.error('Impossible de rejoindre', res.error);
  };

  return (
    <div>
      <SectionHeader
        eyebrow="Foyers"
        title="Espaces"
        subtitle="Chaque espace possède ses propres membres, enfants, missions, XP, récompenses et paramètres."
        action={
          isParent ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              Créer un espace
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="flex flex-wrap items-start gap-4">
              <Illustration name="house" size={76} />
              <div className="min-w-0 flex-1">
                <Badge tone="violet">Salon actuel</Badge>
                <h2 className="mt-2 text-2xl font-extrabold">{salon.name}</h2>
                <p className="mt-1 text-sm text-[var(--ink-soft)]">
                  {members.length} membre{members.length > 1 ? 's' : ''} · {salonChildren.length} enfant{salonChildren.length > 1 ? 's' : ''} · {salonMissions.length} mission{salonMissions.length > 1 ? 's' : ''}
                </p>
              </div>
            </div>
            {isParent && (
              <form
                className="mt-5 flex flex-wrap items-end gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = updateSalon(salon.id, { name: salonName });
                  if (res.ok) toast.success('Nom du espace mis à jour');
                  else toast.error('Modification impossible', res.error);
                }}
              >
                <div className="min-w-[220px] flex-1">
                  <Field label="Nom du espace">
                    <Input value={salonName} onChange={(e) => setSalonName(e.target.value)} />
                  </Field>
                </div>
                <Button type="submit" variant="secondary">
                  Enregistrer
                </Button>
              </form>
            )}
            <div className="mt-6">
              <p className="mb-3 text-sm font-bold">Codes d’invitation</p>
              <div className="space-y-2.5">
                {salon.invites.map((invite) => (
                  <div key={invite.role} className="fq-card-flat flex flex-wrap items-center gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">
                        {ROLE_LABELS[invite.role]} <span className="ml-2 font-mono text-sm text-[var(--violet)]">{invite.code}</span>
                      </p>
                      <p className="text-xs text-[var(--ink-soft)]">{ROLE_HINTS[invite.role]}</p>
                    </div>
                    <Button size="sm" icon={<Link2 className="h-3.5 w-3.5" />} onClick={() => copy(`${window.location.origin}${window.location.pathname}?code=${invite.code}`)}>Copier le lien</Button>
                    <Button size="sm" variant="secondary" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => copy(invite.code)}>
                      Copier
                    </Button>
                    {isParent && (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<RefreshCw className="h-3.5 w-3.5" />}
                        onClick={() => {
                          const res = regenerateInvite(salon.id, invite.role);
                          if (res.ok) toast.success('Nouveau code généré', res.value);
                          else toast.error('Action impossible', res.error);
                        }}
                      >
                        Régénérer
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-6">
              <p className="mb-3 text-sm font-bold">Membres</p>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => (
                  <span key={m.id} className="flex items-center gap-2 rounded-full border border-[var(--line)] bg-white py-1.5 pr-3.5 pl-1.5 text-sm font-semibold">
                    <AvatarView config={m.avatar ?? { skin: 1, hair: 0, hairColor: 1, eyes: 0, mouth: 1, extra: 0, bg: 1 }} size={28} />
                    {m.firstName}
                    <span className="text-xs text-[var(--ink-faint)]">{ROLE_LABELS[m.role]}</span>
                  </span>
                ))}
              </div>
            </div>
          </Card>

          <Card className="p-6 sm:p-7">
            <h2 className="mb-4 text-lg font-bold">Mes salons</h2>
            <div className="space-y-3">
              {memberships.map((m) => (
                <div key={m.salon!.id} className="fq-card-flat flex flex-wrap items-center gap-3 p-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--violet-soft)] text-[var(--violet)]">
                    <Home className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{m.salon!.name}</p>
                    <p className="text-sm text-[var(--ink-soft)]">
                      {ROLE_LABELS[m.role]} · {state.children.filter((c) => c.salonId === m.salon!.id).length} enfant(s)
                    </p>
                  </div>
                  {m.salon!.id === salon.id ? (
                    <Badge tone="violet">Actuel</Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const res = switchSalon(m.salon!.id);
                        if (res.ok) toast.success('Espace changé', m.salon!.name);
                        else toast.error('Changement impossible', res.error);
                      }}
                    >
                      Ouvrir
                    </Button>
                  )}
                </div>
              ))}
            </div>
            {isParent && memberships.filter((m) => m.role === 'parent').length > 1 && (
              <Button variant="danger" size="sm" className="mt-5" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmDelete(true)}>
                Supprimer « {salon.name} »
              </Button>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--gold-soft)] text-[#96650c]">
                <Users className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-bold">Rejoindre un salon</h2>
                <p className="text-sm text-[var(--ink-soft)]">Avec un code d’invitation</p>
              </div>
            </div>
            <form onSubmit={lookup} className="space-y-3">
              <Field label="Code d’invitation">
                <Input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="VACANCES-PAR" />
              </Field>
              <Button type="submit" variant="secondary" className="w-full">
                Rechercher
              </Button>
            </form>
            {joinFound && (
              <div className="fq-card-flat mt-4 space-y-3 p-4">
                <p className="text-xs font-bold tracking-wider text-[var(--ink-faint)] uppercase">Salon trouvé</p>
                <p className="text-lg font-extrabold">{joinFound.salon.name}</p>
                <p className="text-sm text-[var(--ink-soft)]">
                  Rôle autorisé : <Badge tone="violet">{ROLE_LABELS[joinFound.role]}</Badge>
                </p>
                <Button className="w-full" onClick={join}>
                  Confirmer et rejoindre
                </Button>
              </div>
            )}
          </Card>

          <Card className="p-6">
            <h3 className="font-bold">À savoir</h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--ink-soft)]">
              <li>• Les espaces sont indépendants : XP, missions et récompenses ne se mélangent pas.</li>
              <li>• Un enfant peut appartenir à plusieurs espaces ; un changement d’espace demande toujours confirmation.</li>
              <li>• Les données sont locales à cet appareil : rejoindre un espace ne le synchronise pas avec un autre appareil.</li>
            </ul>
          </Card>
        </div>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Créer un espace" size="sm" illustration="house">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const res = createSalon(newName);
            if (!res.ok) return toast.error('Création impossible', res.error);
            toast.success('Espace créé', res.value.name);
            setNewName('');
            setCreateOpen(false);
          }}
        >
          <Field label="Nom du espace" required>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Maison de vacances" required />
          </Field>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Annuler
            </Button>
            <Button type="submit">Créer</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title={`Supprimer « ${salon.name} » ?`}
        description="Toutes les missions, récompenses et progressions de ce espace seront supprimées. Cette action est irréversible."
        confirmLabel="Supprimer le espace"
        tone="danger"
        onConfirm={() => {
          const res = deleteSalon(salon.id);
          if (res.ok) toast.success('Espace supprimé');
          else toast.error('Suppression impossible', res.error);
        }}
        onClose={() => setConfirmDelete(false)}
      />
      {memberships.length === 0 && <EmptyState illustration="house" title="Aucun espace" description="Crée ou rejoins un espace pour commencer." />}
    </div>
  );
}
