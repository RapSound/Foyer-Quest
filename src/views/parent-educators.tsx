'use client';

import React, { useState } from 'react';
import { Copy, GraduationCap, Plus, Trash2 } from 'lucide-react';
import { useSession } from '@/lib/session';
import { inviteEducator, removeEducatorAccess, updateEducatorAccess } from '@/lib/domain';
import { formatDate, toDateKey } from '@/lib/utils';
import { AvatarView, DEFAULT_AVATAR } from '@/components/avatar';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, SectionHeader, Switch } from '@/components/ui';
import { toast } from '@/lib/events';
import { defaultEducatorPermissions, type EducatorPermissions } from '@/lib/types';

export const PERMISSION_LABELS: Record<keyof EducatorPermissions, { label: string; description: string }> = {
  createMissions: { label: 'Créer des missions', description: 'Ajouter de nouvelles missions au espace.' },
  editMissions: { label: 'Modifier les missions', description: 'Changer le contenu, les XP ou l’attribution.' },
  deleteMissions: { label: 'Supprimer les missions', description: 'Retirer des missions du espace.' },
  validateMissions: { label: 'Valider les missions', description: 'Accepter, refuser ou demander une correction.' },
  manageRewards: { label: 'Gérer la boutique', description: 'Créer des récompenses et traiter les demandes.' },
  viewChildren: { label: 'Voir les enfants', description: 'Consulter les profils, XP et historiques.' },
  manageChildren: { label: 'Gérer les enfants', description: 'Ajouter, modifier ou supprimer un enfant.' },
  sendNotifications: { label: 'Envoyer des notifications', description: 'Écrire un message à la famille.' },
};

export function ParentEducators() {
  const { state, salon } = useSession();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [permissions, setPermissions] = useState<EducatorPermissions>(defaultEducatorPermissions());
  const [expiresAt, setExpiresAt] = useState('');
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [toRemove, setToRemove] = useState<string | null>(null);
  if (!salon) return null;

  const accesses = state.educatorAccess.filter((e) => e.salonId === salon.id);
  const expired = (date?: string) => !!date && new Date(date).getTime() < Date.now();

  const submitInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const res = inviteEducator(salon.id, { firstName, email, permissions, expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:00`).toISOString() : undefined });
    if (!res.ok) return toast.error('Invitation impossible', res.error);
    toast.success('Éducateur invité', `${firstName} a accès au espace.`);
    if (res.value.temporaryPassword) setTempPassword(res.value.temporaryPassword);
    setFirstName('');
    setEmail('');
    setExpiresAt('');
    setPermissions(defaultEducatorPermissions());
    setInviteOpen(false);
  };

  return (
    <div>
      <SectionHeader
        eyebrow="Accompagnement"
        title="Éducateurs"
        subtitle="Donne un accès temporaire ou durable à un éducateur, espace par espace, avec des permissions sur mesure."
        action={
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => setInviteOpen(true)}>
            Inviter un éducateur
          </Button>
        }
      />

      {accesses.length === 0 ? (
        <Card>
          <EmptyState illustration="book" title="Aucun éducateur" description="Invite un éducateur pour qu’il puisse créer et valider des missions selon les permissions que tu choisis." action={<Button onClick={() => setInviteOpen(true)}>Inviter un éducateur</Button>} />
        </Card>
      ) : (
        <div className="space-y-6">
          {accesses.map((access) => {
            const account = state.accounts.find((a) => a.id === access.accountId);
            if (!account) return null;
            const isExpired = expired(access.expiresAt);
            const salonsOfEducator = state.educatorAccess.filter((e) => e.accountId === account.id).length;
            return (
              <Card key={access.id} className="p-6 sm:p-7">
                <div className="flex flex-wrap items-start gap-4">
                  <AvatarView config={account.avatar ?? DEFAULT_AVATAR} size={64} ring />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-extrabold">{account.firstName}</h2>
                      <Badge tone="gold">Éducateur</Badge>
                      {isExpired ? <Badge tone="red">Accès expiré</Badge> : <Badge tone="green">Actif</Badge>}
                    </div>
                    <p className="text-sm text-[var(--ink-soft)]">{account.email}</p>
                    <p className="mt-1 text-xs text-[var(--ink-faint)]">
                      Accès à {salonsOfEducator} espace{salonsOfEducator > 1 ? 's' : ''} · invité le {formatDate(access.createdAt)}
                    </p>
                  </div>
                  <Button variant="danger" size="sm" icon={<Trash2 className="h-4 w-4" />} onClick={() => setToRemove(access.id)}>
                    Retirer l’accès
                  </Button>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {(Object.keys(PERMISSION_LABELS) as (keyof EducatorPermissions)[]).map((key) => (
                    <div key={key} className="fq-card-flat p-4">
                      <Switch
                        checked={access.permissions[key]}
                        label={PERMISSION_LABELS[key].label}
                        description={PERMISSION_LABELS[key].description}
                        onChange={(value) => {
                          const res = updateEducatorAccess(access.id, { permissions: { ...access.permissions, [key]: value } });
                          if (!res.ok) toast.error('Modification impossible', res.error);
                        }}
                      />
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-end gap-3">
                  <div className="w-56">
                    <Field label="Fin de l’accès (optionnel)" hint="Laisser vide pour un accès durable">
                      <Input
                        type="date"
                        value={access.expiresAt ? toDateKey(new Date(access.expiresAt)) : ''}
                        onChange={(e) => {
                          const res = updateEducatorAccess(access.id, { expiresAt: e.target.value ? new Date(`${e.target.value}T23:59:00`).toISOString() : '' });
                          if (res.ok) toast.success('Durée d’accès mise à jour');
                          else toast.error('Modification impossible', res.error);
                        }}
                      />
                    </Field>
                  </div>
                  {access.expiresAt && (
                    <Button variant="ghost" size="sm" onClick={() => updateEducatorAccess(access.id, { expiresAt: '' })}>
                      Rendre l’accès durable
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Inviter un éducateur" subtitle={`Accès au espace « ${salon.name} »`} size="lg" illustration="book">
        <form onSubmit={submitInvite} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prénom" required>
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Camille" required />
            </Field>
            <Field label="Adresse e-mail" required>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="camille@exemple.fr" required />
            </Field>
          </div>
          <Field label="Fin de l’accès" hint="Laisser vide pour un accès durable">
            <Input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </Field>
          <div>
            <p className="fq-label">Actions autorisées</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(PERMISSION_LABELS) as (keyof EducatorPermissions)[]).map((key) => (
                <div key={key} className="fq-card-flat p-3.5">
                  <Switch checked={permissions[key]} label={PERMISSION_LABELS[key].label} onChange={(value) => setPermissions({ ...permissions, [key]: value })} />
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => setInviteOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" icon={<GraduationCap className="h-4 w-4" />}>
              Envoyer l’invitation
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!tempPassword} onClose={() => setTempPassword(null)} title="Compte éducateur créé" size="sm" illustration="key">
        <div className="space-y-4">
          <p className="text-sm text-[var(--ink-soft)]">Dans cette version locale, le compte est créé sur cet appareil. Transmets ces identifiants à l’éducateur :</p>
          <div className="fq-card-flat flex items-center justify-between gap-3 p-4">
            <code className="font-mono text-sm">{tempPassword}</code>
            <Button
              size="sm"
              variant="secondary"
              icon={<Copy className="h-3.5 w-3.5" />}
              onClick={() => {
                if (tempPassword) navigator.clipboard?.writeText(tempPassword).catch(() => undefined);
                toast.success('Mot de passe copié');
              }}
            >
              Copier
            </Button>
          </div>
          <p className="text-xs text-[var(--ink-faint)]">L’éducateur se connecte avec son e-mail et ce mot de passe provisoire.</p>
          <Button className="w-full" onClick={() => setTempPassword(null)}>
            Compris
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!toRemove}
        title="Retirer cet accès ?"
        description="L’éducateur ne pourra plus accéder à ce espace ni à ses missions."
        confirmLabel="Retirer"
        tone="danger"
        onConfirm={() => {
          if (!toRemove) return;
          const res = removeEducatorAccess(toRemove);
          if (res.ok) toast.success('Accès retiré');
          else toast.error('Action impossible', res.error);
        }}
        onClose={() => setToRemove(null)}
      />
    </div>
  );
}
