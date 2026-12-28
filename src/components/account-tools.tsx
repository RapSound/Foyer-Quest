'use client';
import { Download, KeyRound, Trash2, Upload } from 'lucide-react';
import { deleteAccount } from '@/lib/cloud';
import { forgetAccount } from '@/lib/known';
import { exportFamily, importFamily } from '@/lib/family-config';
import React, { useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useSession } from '@/lib/session';
import { setState } from '@/lib/store';
import { uid } from '@/lib/utils';
import { toast } from '@/lib/events';
import { Button, Card, Field, Input } from '@/components/ui';

export function PasswordCard() {
  return <div className="space-y-4"><PasswordForm /><DeleteAccount /></div>;
}

function DeleteAccount() {
  const [password, setPassword] = useState('');
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    const email = auth.currentUser?.email;
    try {
      await deleteAccount(password);
      if (email) forgetAccount(email);
    } catch {
      toast.error('Suppression impossible', 'Vérifie le mot de passe, puis recharge la page avant de réessayer.');
      setBusy(false);
    }
  };
  return (
    <Card className="space-y-4 border-red-400 p-6">
      <h2 className="text-lg font-bold">Supprimer mon compte</h2>
      <p className="text-sm">Définitif. Si tu as créé le foyer, le foyer entier est supprimé.</p>
      <Field label="Mot de passe actuel"><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={sure} onChange={(e) => setSure(e.target.checked)} />Je comprends que c’est irréversible.</label>
      <Button variant="secondary" icon={<Trash2 className="h-4 w-4" />} disabled={!sure || !password || busy} onClick={remove}>Supprimer définitivement</Button>
    </Card>
  );
}

function PasswordForm() {
  const [old, setOld] = useState('');
  const [next, setNext] = useState('');
  const change = async () => {
    const user = auth.currentUser;
    if (!user?.email) return toast.error('Mot de passe inchangé', 'Reconnecte-toi puis réessaie.');
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, old));
      await updatePassword(user, next);
      setOld(''); setNext('');
      toast.success('Mot de passe modifié');
    } catch {
      toast.error('Mot de passe inchangé', 'Vérifie ton mot de passe actuel et ta connexion.');
    }
  };
  return (
    <Card className="space-y-4 p-6">
      <h2 className="text-lg font-bold">Changer mon mot de passe</h2>
      <Field label="Mot de passe actuel"><Input type="password" autoComplete="current-password" value={old} onChange={(e) => setOld(e.target.value)} /></Field>
      <Field label="Nouveau (6 caractères minimum)"><Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
      <Button icon={<KeyRound className="h-4 w-4" />} disabled={!old || next.length < 6} onClick={change}>Changer le mot de passe</Button>
    </Card>
  );
}

export function FamilyConfig() {
  const { state, salon } = useSession();
  if (!salon) return null;
  const download = () => {
    const url = URL.createObjectURL(new Blob([exportFamily(state, salon.id)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'regles-famille.json'; a.click();
    URL.revokeObjectURL(url);
    toast.success('Fichier exporté', 'Envoie-le à l’autre famille.');
  };
  const load = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const json = await file.text();
      let added = 0;
      setState((draft) => { added = importFamily(draft, salon.id, json, (p) => uid(p), new Date().toLocaleDateString('en-CA')); });
      toast.success('Import terminé', `${added} élément(s) ajouté(s).`);
    } catch {
      toast.error('Import impossible', 'Choisis un fichier exporté avec « Exporter nos règles ».');
    }
    input.value = '';
  };
  return (
    <Card className="space-y-4 p-6">
      <h2 className="text-lg font-bold">Partager avec une autre famille</h2>
      <p className="text-sm">Missions, horaires, règles et récompenses, sans les enfants ni leurs XP. L’import complète les tiennes, sans doublons, et reprend leurs réglages.</p>
      <Button icon={<Download className="h-4 w-4" />} onClick={download}>Exporter nos règles</Button>
      <label className="fq-btn fq-btn-violet w-full"><Upload className="h-4 w-4" />Importer un fichier<input type="file" accept=".json" className="sr-only" onChange={(e) => load(e.target)} /></label>
    </Card>
  );
}
