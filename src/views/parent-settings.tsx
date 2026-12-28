'use client';

import { PasswordCard, FamilyConfig } from '@/components/account-tools';
import { Members } from '@/components/members';
import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import { exportState, importState, loadDemoState, resetState, storageSizeKb } from '@/lib/store';
import { useSession } from '@/lib/session';
import { updateAccount, updateSalon } from '@/lib/domain';
import { AvatarPicker, AvatarView } from '@/components/avatar';
import { Badge, Button, Card, ConfirmDialog, Field, Input, SectionHeader, Select, Switch } from '@/components/ui';
import { toast } from '@/lib/events';
import type { SalonSettings } from '@/lib/types';

export function ParentSettings() {
  const { state, account, salon, isEducator } = useSession();
  const fileRef = useRef<HTMLInputElement>(null);
  const [firstName, setFirstName] = useState(account?.firstName ?? '');
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  if (!account || !salon) return null;

  const isParent = !isEducator;
  const settings = salon.settings;
  const setSettings = (patch: Partial<SalonSettings>) => {
    const res = updateSalon(salon.id, { settings: patch });
    if (!res.ok) toast.error('Modification impossible', res.error);
  };

  const download = () => {
    const blob = new Blob([exportState()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `foyer-quest-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Export JSON téléchargé');
  };

  const onImport = async (file: File) => {
    const text = await file.text();
    const res = importState(text);
    if (res.ok) toast.success('Données importées', 'La sauvegarde a remplacé les données locales.');
    else toast.error('Import impossible', res.error);
  };

  const counts = {
    missions: state.missions.filter((m) => m.salonId === salon.id).length,
    progress: state.progress.filter((p) => p.salonId === salon.id).length,
    rewards: state.rewards.filter((r) => r.salonId === salon.id).length,
    notifications: state.notifications.filter((n) => n.salonId === salon.id).length,
  };

  return (
    <div>
      <div className="mb-6 grid gap-6 lg:grid-cols-2"><PasswordCard />{!isEducator && <FamilyConfig />}</div>
      <SectionHeader eyebrow="Réglages" title="Paramètres" subtitle="Ton compte, les règles du espace et la gestion des données locales." />

      <Members />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6 sm:p-7">
          <h2 className="text-lg font-bold">Mon compte</h2>
          <div className="mt-5 flex items-center gap-4">
            <AvatarView config={account.avatar ?? { skin: 1, hair: 0, hairColor: 1, eyes: 0, mouth: 1, extra: 0, bg: 1 }} size={72} ring />
            <div className="min-w-0 flex-1">
              <Field label="Prénom">
                <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </Field>
            </div>
          </div>
          <p className="mt-3 text-sm text-[var(--ink-soft)]">{account.email}</p>
          <Button
            className="mt-4"
            variant="secondary"
            onClick={() => {
              const res = updateAccount({ firstName });
              if (res.ok) toast.success('Profil mis à jour');
              else toast.error('Mise à jour impossible', res.error);
            }}
          >
            Enregistrer mon prénom
          </Button>
          <div className="mt-6 border-t border-[var(--line)] pt-5">
            <p className="mb-4 text-sm font-bold">Mon avatar</p>
            <AvatarPicker
              value={account.avatar ?? { skin: 1, hair: 0, hairColor: 1, eyes: 0, mouth: 1, extra: 0, bg: 1 }}
              onChange={(avatar) => {
                const res = updateAccount({ avatar });
                if (res.ok) toast.success('Avatar mis à jour');
                else toast.error('Mise à jour impossible', res.error);
              }}
            />
          </div>
        </Card>

        <div className="space-y-6">
          {isParent && (
            <Card className="p-6 sm:p-7">
              <h2 className="text-lg font-bold">Règles de l’espace « {salon.name} »</h2>
              <div className="mt-5 space-y-4">
                <div className="fq-card-flat p-4">
                  <Switch checked={settings.leaderboard} onChange={(v) => setSettings({ leaderboard: v })} label="Classement familial" description="Un classement bienveillant, désactivable à tout moment." />
                </div>
                {settings.leaderboard && (
                  <Field label="Période du classement">
                    <Select value={settings.leaderboardPeriod} onChange={(e) => setSettings({ leaderboardPeriod: e.target.value as SalonSettings['leaderboardPeriod'] })}>
                      <option value="week">Cette semaine</option>
                      <option value="month">Ce mois-ci</option>
                      <option value="all">Depuis toujours</option>
                    </Select>
                  </Field>
                )}
                <Field label="Validation par défaut des nouvelles missions">
                  <Select value={settings.defaultValidation} onChange={(e) => setSettings({ defaultValidation: e.target.value as SalonSettings['defaultValidation'] })}>
                    <option value="parent">Validation parentale</option>
                    <option value="auto">Validation automatique</option>
                  </Select>
                </Field>
              </div>
            </Card>
          )}

          {isParent && (
            <Card className="p-6 sm:p-7">
              <h2 className="text-lg font-bold">Rappels</h2>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">Un rappel push est envoyé aux enfants abonnés aux horaires choisis.</p>
              <div className="mt-4 space-y-4">
                <div className="fq-card-flat p-4">
                  <Switch checked={settings.reminders.enabled} onChange={(v) => setSettings({ reminders: { ...settings.reminders, enabled: v } })} label="Activer les rappels" />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  {(
                    [
                      ['morning', 'Matin'],
                      ['afternoon', 'Après-midi'],
                      ['evening', 'Soir'],
                    ] as const
                  ).map(([key, label]) => (
                    <Field key={key} label={label}>
                      <Input type="time" value={settings.reminders[key]} onChange={(e) => setSettings({ reminders: { ...settings.reminders, [key]: e.target.value } })} />
                    </Field>
                  ))}
                </div>
              </div>
            </Card>
          )}

          <Card className="p-6 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">Notifications</h2>
              <Link href={`/${isEducator ? 'educateur' : 'parent'}/notifications`} className="text-sm font-semibold text-[var(--violet)] hover:underline">
                Configurer
              </Link>
            </div>
            <p className="mt-2 text-sm text-[var(--ink-soft)]">Active le push, règle tes préférences par type d’événement et accède au mode démonstration.</p>
          </Card>
        </div>
      </div>

      <Card className="mt-6 p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Données locales</h2>
            <p className="mt-1 max-w-2xl text-sm text-[var(--ink-soft)]">
              Toutes les données sont enregistrées dans ce navigateur (localStorage). Il ne s’agit pas d’une synchronisation entre appareils : utilise l’export JSON pour une sauvegarde ou un transfert.
            </p>
          </div>
          <Badge tone="gray">≈ {storageSizeKb()} Ko</Badge>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-sm text-[var(--ink-soft)]">
          <Badge tone="violet">{counts.missions} missions</Badge>
          <Badge tone="teal">{counts.progress} progressions</Badge>
          <Badge tone="gold">{counts.rewards} récompenses</Badge>
          <Badge tone="sky">{counts.notifications} notifications</Badge>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={download}>
            Exporter en JSON
          </Button>
          <Button variant="secondary" icon={<Upload className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>
            Importer un JSON
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onImport(file);
              e.target.value = '';
            }}
          />
          <Button variant="ghost" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setConfirmDemo(true)}>
            Charger la démo
          </Button>
          <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmReset(true)}>
            Tout réinitialiser
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmDemo}
        title="Charger le foyer de démonstration ?"
        description="Les données actuelles seront remplacées par le foyer fictif (Sophie, Lucas, Emma, Noah et Camille)."
        confirmLabel="Charger la démo"
        onConfirm={() => {
          loadDemoState();
          toast.success('Foyer de démonstration chargé');
        }}
        onClose={() => setConfirmDemo(false)}
      />
      <ConfirmDialog
        open={confirmReset}
        title="Tout réinitialiser ?"
        description="Tous les espaces, comptes, missions et historiques de cet appareil seront supprimés. Pense à exporter tes données avant."
        confirmLabel="Tout effacer"
        tone="danger"
        onConfirm={() => {
          resetState();
          toast.success('Données réinitialisées');
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  );
}
