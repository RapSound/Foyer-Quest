'use client';

import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, KeyRound, LogIn, Sparkles, Trash2, Upload, UserPlus, Users } from 'lucide-react';
import { importState, resetState, useAppState } from '@/lib/store';
import {
  attachChildToSalon,
  childProfilesForCode,
  demoLogin,
  findInvite,
  joinWithCode,
  loginAsChild,
  loginWithEmail,
  registerChild,
  registerChildAccount,
  registerParent,
  selectProfile,
  type Profile,
} from '@/lib/domain';
import { ROLE_LABELS, type AvatarConfig, type ID } from '@/lib/types';
import { levelFromXp } from '@/lib/levels';
import { toast } from '@/lib/events';
import { AvatarPicker, AvatarView, DEFAULT_AVATAR, randomAvatar } from './avatar';
import { Illustration, Logo } from './illustrations';
import { Badge, Button, ConfirmDialog, Divider, Field, Input, Modal } from './ui';

type RoleChoice = 'parent' | 'child';
type ActionChoice = 'signup' | 'login';

function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return <p className="fq-anim-pop rounded-2xl bg-[#fdeaea] px-4 py-3 text-sm font-medium text-[#c22d32]">{message}</p>;
}

function BrandPanel() {
  const features = [
    { icon: 'flag', title: 'Des missions pour chaque jour', text: 'Les tâches du foyer deviennent des défis à relever.' },
    { icon: 'chart', title: 'Des XP, des niveaux, des badges', text: 'Chaque effort est reconnu et fait progresser l’enfant.' },
    { icon: 'gift', title: 'Des récompenses en famille', text: 'Une boutique de privilèges et de surprises, définie par les parents.' },
  ];
  return (
    <div className="hidden lg:block">
      <Logo size={52} />
      <h1 className="mt-8 text-4xl leading-tight font-extrabold xl:text-5xl">
        Les missions du foyer deviennent <span className="text-[var(--violet)]">une aventure</span>.
      </h1>
      <p className="mt-4 max-w-md text-lg text-[var(--ink-soft)]">Parents, enfants et éducateurs : organisez la vie de la maison dans un salon playful, clair et apaisé.</p>
      <div className="mt-9 space-y-5">
        {features.map((f, i) => (
          <div key={f.title} className="fq-anim-rise flex items-center gap-4" style={{ animationDelay: `${i * 0.08}s` }}>
            <Illustration name={f.icon} size={60} className="shrink-0" />
            <div>
              <p className="font-bold">{f.title}</p>
              <p className="text-sm text-[var(--ink-soft)]">{f.text}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-9 text-xs text-[var(--ink-faint)]">Version locale : les données sont enregistrées sur cet appareil, sans base de données ni synchronisation entre appareils.</p>
    </div>
  );
}

/** Étape 1 — Qui es-tu ? Parent ou enfant. Les comptes de test restent accessibles ici. */
function RoleChoice({ onSelect }: { onSelect: (role: RoleChoice) => void }) {
  const state = useAppState();
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const demoAccounts = state.accounts.filter((a) => a.demo);

  const startDemo = (id: ID) => {
    const res = demoLogin(id);
    if (!res.ok) toast.error('Connexion impossible', res.error);
  };

  return (
    <div className="fq-anim-rise">
      <div className="mb-6 flex justify-center lg:hidden">
        <Logo size={44} />
      </div>
      <h2 className="text-2xl font-extrabold sm:text-3xl">Bienvenue !</h2>
      <p className="mt-2 text-[var(--ink-soft)]">Pour commencer, dis-nous qui tu es.</p>
      <div className="mt-7 grid gap-3 sm:grid-cols-2">
        <button onClick={() => onSelect('parent')} className="fq-card fq-card-hover fq-btn-press flex flex-col items-start gap-3 p-5 text-left">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--violet-soft)] text-[var(--violet)]">
            <Users className="h-6 w-6" />
          </span>
          <span>
            <span className="block text-lg font-bold">Parent</span>
            <span className="text-sm text-[var(--ink-soft)]">J’organise l’espace familial</span>
          </span>
        </button>
        <button onClick={() => onSelect('child')} className="fq-card fq-card-hover fq-btn-press flex flex-col items-start gap-3 p-5 text-left">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--teal-soft)] text-[var(--teal)]">
            <Sparkles className="h-6 w-6" />
          </span>
          <span>
            <span className="block text-lg font-bold">Enfant</span>
            <span className="text-sm text-[var(--ink-soft)]">Je vis l’aventure</span>
          </span>
        </button>
      </div>

      {demoAccounts.length > 0 && (
        <>
          <Divider label="Comptes de test" />
          <p className="mb-3 text-sm text-[var(--ink-soft)]">Teste l’application en un clic avec un profil préchargé (ils restent disponibles) :</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {demoAccounts.map((a, i) => {
              const child = a.childId ? state.children.find((c) => c.id === a.childId) : undefined;
              return (
                <button
                  key={a.id}
                  onClick={() => startDemo(a.id)}
                  className="fq-anim-pop flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-white p-3 text-left transition hover:border-[var(--violet)] hover:bg-[var(--violet-soft)]/40"
                  style={{ animationDelay: `${i * 0.05}s` }}
                >
                  <AvatarView config={a.avatar ?? DEFAULT_AVATAR} size={42} />
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{a.firstName}</span>
                    <span className="text-xs text-[var(--ink-soft)]">
                      {a.role === 'parent' ? 'Administratrice' : a.role === 'educator' ? 'Éducatrice' : `Enfant · niveau ${child ? levelFromXp(child.xpTotal) : 1}`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <button onClick={() => setConfirmReset(true)} className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-faint)] hover:text-[var(--danger)]">
            <Trash2 className="h-3.5 w-3.5" /> Effacer les données de démonstration
          </button>
        </>
      )}

      <div className="mt-4 text-center">
        <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-faint)] hover:text-[var(--violet)]">
          <Upload className="h-3.5 w-3.5" /> Importer une sauvegarde JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Importer une sauvegarde JSON"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            const res = importState(await file.text());
            if (res.ok) toast.success('Données importées', 'La sauvegarde a remplacé les données locales.');
            else toast.error('Import impossible', res.error);
          }}
        />
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Tout effacer ?"
        description="Le foyer de démonstration et toutes les données locales seront supprimés. Tu repartiras d’un espace vide."
        confirmLabel="Tout effacer"
        tone="danger"
        onConfirm={() => {
          resetState();
          toast.success('Données effacées');
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  );
}

/** Étape 2 — Créer ou se connecter ? */
function ActionChoice({ role, onSelect }: { role: RoleChoice; onSelect: (action: ActionChoice) => void }) {
  const isParent = role === 'parent';
  return (
    <div className="fq-anim-rise space-y-4">
      <div>
        <Badge tone={isParent ? 'violet' : 'teal'}>{isParent ? 'Parent' : 'Enfant'}</Badge>
        <h2 className="mt-2 text-2xl font-extrabold">{isParent ? 'Ton compte parent' : 'Ton profil enfant'}</h2>
        <p className="mt-1 text-sm text-[var(--ink-soft)]">Crée ton compte ou connecte-toi.</p>
      </div>
      <button onClick={() => onSelect('login')} className="fq-card fq-card-hover fq-btn-press flex w-full items-center gap-4 p-5 text-left">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--violet-soft)] text-[var(--violet)]">
          <LogIn className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold">Se connecter</span>
          <span className="text-sm text-[var(--ink-soft)]">{isParent ? 'Avec ton e-mail et ton mot de passe.' : 'Avec le code de ton espace.'}</span>
        </span>
        <ArrowRight className="h-5 w-5 text-[var(--ink-faint)]" />
      </button>
      <button onClick={() => onSelect('signup')} className="fq-card fq-card-hover fq-btn-press flex w-full items-center gap-4 p-5 text-left">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--teal-soft)] text-[var(--teal)]">
          <UserPlus className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold">Créer un compte</span>
          <span className="text-sm text-[var(--ink-soft)]">{isParent ? 'Et ton premier espace familial.' : 'Ton prénom, ton avatar, et c’est parti.'}</span>
        </span>
        <ArrowRight className="h-5 w-5 text-[var(--ink-faint)]" />
      </button>
      {!isParent && <p className="text-center text-xs text-[var(--ink-faint)]">Le code de l’espace reste optionnel : tu pourras le saisir juste après.</p>}
    </div>
  );
}

function ParentLoginPanel({ onProfiles, onSuccess }: { onProfiles: (accountId: ID, profiles: Profile[]) => void; onSuccess: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = loginWithEmail(email, password);
    if (!res.ok) return setError(res.error);
    if (res.value.profiles.length === 1) {
      const only = res.value.profiles[0];
      const sel = selectProfile(res.value.accountId, only.salonId);
      if (!sel.ok) return setError(sel.error);
      onSuccess();
    } else {
      onProfiles(res.value.accountId, res.value.profiles);
    }
  };

  return (
    <form onSubmit={submit} className="fq-anim-rise space-y-4">
      <div>
        <Badge tone="violet">Parent</Badge>
        <h2 className="mt-2 text-2xl font-extrabold">Se connecter</h2>
        <p className="mt-1 text-sm text-[var(--ink-soft)]">Avec les informations de ton compte parent ou éducateur.</p>
      </div>
      <ErrorBanner message={error} />
      <Field label="Adresse e-mail" required>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="sophie@foyer-quest.fr" autoComplete="email" required />
      </Field>
      <Field label="Mot de passe" required>
        <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
      </Field>
      <Button type="submit" size="lg" className="w-full">
        Se connecter
      </Button>
      <button
        type="button"
        onClick={() => {
          setEmail('sophie@foyer-quest.fr');
          setPassword('demo1234');
        }}
        className="w-full text-center text-xs font-semibold text-[var(--ink-faint)] hover:text-[var(--violet)]"
      >
        Remplir avec le compte de test (sophie@foyer-quest.fr / demo1234)
      </button>
    </form>
  );
}

function ChildLoginPanel({ onSuccess }: { onSuccess: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ salonName: string; children: { id: ID; firstName: string; avatar: AvatarConfig }[] } | null>(null);

  const lookup = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const found = childProfilesForCode(code);
    if (!found) return setError('Code d’espace introuvable. Demande le code à un parent.');
    if (found.children.length === 0) return setError(`Aucun profil enfant avec un accès dans « ${found.salon.name} ».`);
    setResult({ salonName: found.salon.name, children: found.children });
  };

  const login = (childId: ID) => {
    const res = loginAsChild(code, childId);
    if (!res.ok) return setError(res.error);
    onSuccess();
  };

  return (
    <div className="fq-anim-rise space-y-4">
      <div>
        <Badge tone="teal">Enfant</Badge>
        <h2 className="mt-2 text-2xl font-extrabold">Se connecter</h2>
        <p className="mt-1 text-sm text-[var(--ink-soft)]">Entre le code de ton salon puis choisis ton profil.</p>
      </div>
      <ErrorBanner message={error} />
      {!result ? (
        <form onSubmit={lookup} className="space-y-4">
          <Field label="Code de l’espace" hint="Exemple : MARTIN-ENF" required>
            <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="MARTIN-ENF" required />
          </Field>
          <Button type="submit" size="lg" className="w-full">
            Continuer
          </Button>
        </form>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-[var(--ink-soft)]">
            Salon : <strong className="text-[var(--ink)]">{result.salonName}</strong>. Qui es-tu ?
          </p>
          {result.children.map((child, i) => (
            <button key={child.id} onClick={() => login(child.id)} className="fq-anim-pop flex w-full items-center gap-4 rounded-2xl border border-[var(--line)] bg-white p-4 text-left transition hover:border-[var(--violet)] hover:bg-[var(--violet-soft)]/40" style={{ animationDelay: `${i * 0.05}s` }}>
              <AvatarView config={child.avatar} size={56} />
              <span className="text-lg font-bold">{child.firstName}</span>
            </button>
          ))}
          <Button variant="ghost" onClick={() => setResult(null)}>
            Changer de code
          </Button>
        </div>
      )}
    </div>
  );
}

function ParentSignupForm({ onSuccess }: { onSuccess: () => void }) {
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [espaceName, setEspaceName] = useState('');
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) return setError('Les deux mots de passe ne correspondent pas.');
    const res = registerParent({ firstName, email, password, salonName: espaceName });
    if (!res.ok) return setError(res.error);
    toast.success('Bienvenue !', `Ton espace « ${espaceName.trim()} » est prêt.`);
    onSuccess();
  };

  return (
    <form onSubmit={submit} className="fq-anim-rise space-y-4">
      <div>
        <Badge tone="violet">Parent · administrateur</Badge>
        <h2 className="mt-2 text-2xl font-extrabold">Créer mon compte</h2>
      </div>
      <ErrorBanner message={error} />
      <Field label="Prénom" required>
        <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Sophie" required />
      </Field>
      <Field label="Adresse e-mail" required>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="sophie@exemple.fr" autoComplete="email" required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mot de passe" hint="6 caractères minimum" required>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
        </Field>
        <Field label="Confirmation" required>
          <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
        </Field>
      </div>
      <Field label="Nom de ton premier espace familial" hint="Par exemple : Foyer Martin" required>
        <Input value={espaceName} onChange={(e) => setEspaceName(e.target.value)} placeholder="Foyer Martin" required />
      </Field>
      <Button type="submit" size="lg" className="w-full" variant="violet">
        Créer mon espace
      </Button>
    </form>
  );
}

function ChildSignupForm({ onDone }: { onDone: (opts: { pendingChildId?: ID }) => void }) {
  const state = useAppState();
  const [firstName, setFirstName] = useState('');
  const [avatar, setAvatar] = useState<AvatarConfig>(randomAvatar());
  const [code, setCode] = useState('');
  const [showAvatar, setShowAvatar] = useState(false);
  const [error, setError] = useState('');

  const found = findInvite(state, code);
  const validChildCode = found?.role === 'child' ? found : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    // Avec un code : création directe dans l’espace. Sans code : compte créé, code à saisir juste après (optionnel).
    if (validChildCode) {
      const res = registerChild({ firstName, avatar, code });
      if (!res.ok) return setError(res.error);
      toast.success('Profil créé !', `Bienvenue dans « ${found?.salon.name ?? 'l’espace'} ».`);
      onDone({});
      return;
    }
    if (code.trim()) {
      if (!found) return setError('Code d’espace introuvable. Vérifie le code ou laisse le champ vide.');
      return setError('Ce code n’est pas un code enfant.');
    }
    const res = registerChildAccount({ firstName, avatar });
    if (!res.ok) return setError(res.error);
    toast.success('Compte créé !', 'Saisis maintenant ton code d’espace (ou passe cette étape).');
    onDone({ pendingChildId: res.value.accountId });
  };

  return (
    <form onSubmit={submit} className="fq-anim-rise space-y-4">
      <div>
        <Badge tone="teal">Enfant</Badge>
        <h2 className="mt-2 text-2xl font-extrabold">Créer mon profil</h2>
      </div>
      <ErrorBanner message={error} />
      <div className="flex items-center gap-4">
        <AvatarView config={avatar} size={84} ring />
        <div className="min-w-0 flex-1">
          <Field label="Prénom" required>
            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Lucas" required />
          </Field>
        </div>
      </div>
      <button type="button" onClick={() => setShowAvatar(!showAvatar)} className="text-sm font-semibold text-[var(--violet)] hover:underline">
        {showAvatar ? 'Masquer les options d’avatar' : 'Personnaliser mon avatar'}
      </button>
      {showAvatar && (
        <div className="rounded-2xl bg-[var(--muted)] p-4">
          <AvatarPicker value={avatar} onChange={setAvatar} />
        </div>
      )}
      <Field label="Code de l’espace (optionnel)" hint="Demande le code enfant à un parent (exemple : MARTIN-ENF). Tu pourras aussi le saisir juste après.">
        <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="MARTIN-ENF" />
      </Field>
      {validChildCode && (
        <p className="fq-anim-pop flex items-center gap-2 rounded-2xl bg-[var(--teal-soft)] px-4 py-3 text-sm font-semibold text-[#0b8275]">
          <Check className="h-4 w-4" /> Tu vas rejoindre « {validChildCode.salon.name} »
        </p>
      )}
      {code.trim().length > 3 && found && found.role !== 'child' && <p className="text-sm text-[var(--danger)]">Ce code n’est pas un code enfant.</p>}
      <Button type="submit" size="lg" className="w-full" variant="teal">
        {validChildCode ? 'Rejoindre l’espace' : 'Créer mon compte'}
      </Button>
    </form>
  );
}

/** Marqueur (sessionStorage) : propose le code d’espace après une connexion / création. */
export const ESPACE_PROMPT_KEY = 'fq-espace-prompt';

export function requestEspacePrompt() {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(ESPACE_PROMPT_KEY, '1');
}

function clearEspacePrompt() {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(ESPACE_PROMPT_KEY);
}

/** Fenêtre proposée après connexion : entrer un code d’espace (optionnel). */
export function EspacePrompt() {
  const state = useAppState();
  const [open, setOpen] = useState(() => typeof window !== 'undefined' && sessionStorage.getItem(ESPACE_PROMPT_KEY) === '1');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  if (!open) return null;
  const found = findInvite(state, code);
  const close = () => {
    clearEspacePrompt();
    setOpen(false);
  };
  const confirm = () => {
    setError('');
    const res = joinWithCode(code);
    if (!res.ok) return setError(res.error);
    toast.success(`Tu as rejoint « ${res.value.name} »`);
    close();
  };
  return (
    <Modal open={open} onClose={close} title="Un code d’espace ?" subtitle="Si un parent t’a donné un code, saisis-le. Sinon, passe cette étape." illustration="house">
      <div className="fq-anim-rise space-y-4">
        <ErrorBanner message={error} />
        <Field label="Code d’espace" hint="Exemple : MARTIN-ENF, MARTIN-EDU ou MARTIN-PAR">
          <Input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(''); }} placeholder="MARTIN-ENF" />
        </Field>
        {found && (
          <div className="fq-card-flat fq-anim-pop space-y-3 p-5">
            <div className="flex items-center gap-3">
              <Illustration name="house" size={60} />
              <div>
                <p className="text-xs font-bold tracking-wider text-[var(--ink-faint)] uppercase">Espace trouvé</p>
                <p className="text-lg font-extrabold">{found.salon.name}</p>
              </div>
            </div>
            <p className="text-sm text-[var(--ink-soft)]">
              Rôle autorisé : <Badge tone={found.role === 'child' ? 'teal' : found.role === 'educator' ? 'gold' : 'violet'}>{ROLE_LABELS[found.role]}</Badge>
            </p>
            <Button onClick={confirm} size="lg" className="w-full" icon={<KeyRound className="h-5 w-5" />}>
              Confirmer et rejoindre
            </Button>
          </div>
        )}
        {!found && code.trim().length > 3 && <p className="text-sm text-[var(--danger)]">Aucun espace ne correspond à ce code.</p>}
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={close}>
            Passer cette étape
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Étape 3 (enfant sans espace) — entrer le code de son espace pour le rejoindre. */
function EspaceStep({ pendingChildId }: { pendingChildId: ID }) {
  const state = useAppState();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const found = findInvite(state, code);

  const confirm = () => {
    setError('');
    const res = attachChildToSalon(pendingChildId, code);
    if (!res.ok) return setError(res.error);
    toast.success('Espace rejoint !');
  };

  return (
    <div className="fq-anim-rise space-y-4">
      <div>
        <Badge tone="gold">Dernière étape</Badge>
        <h2 className="mt-2 text-2xl font-extrabold">Ton code d’espace</h2>
        <p className="mt-1 text-sm text-[var(--ink-soft)]">
          Saisis le code enfant de ton espace pour le rejoindre. Sans lui, ton compte n’a encore accès à aucun espace — tu peux aussi le demander à un parent et revenir ici.
        </p>
      </div>
      <ErrorBanner message={error} />
      <Field label="Code d’espace" hint="Exemple : MARTIN-ENF" required>
        <Input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(''); }} placeholder="MARTIN-ENF" />
      </Field>
      {found && (
        <div className="fq-card-flat fq-anim-pop space-y-3 p-5">
          <div className="flex items-center gap-3">
            <Illustration name="house" size={60} />
            <div>
              <p className="text-xs font-bold tracking-wider text-[var(--ink-faint)] uppercase">Espace trouvé</p>
              <p className="text-lg font-extrabold">{found.salon.name}</p>
            </div>
          </div>
          <p className="text-sm text-[var(--ink-soft)]">
            Rôle autorisé : <Badge tone={found.role === 'child' ? 'teal' : found.role === 'educator' ? 'gold' : 'violet'}>{ROLE_LABELS[found.role]}</Badge>
          </p>
          <Button onClick={confirm} size="lg" className="w-full" icon={<KeyRound className="h-5 w-5" />}>
            Confirmer et rejoindre
          </Button>
        </div>
      )}
      {!found && code.trim().length > 3 && <p className="text-sm text-[var(--danger)]">Aucun espace ne correspond à ce code.</p>}
    </div>
  );
}

function ProfilesPanel({ profiles, onSelect }: { profiles: Profile[]; onSelect: (p: Profile) => void }) {
  return (
    <div className="fq-anim-rise space-y-4">
      <div>
        <h2 className="text-2xl font-extrabold">Choisis ton profil</h2>
        <p className="mt-1 text-sm text-[var(--ink-soft)]">Plusieurs espaces sont disponibles avec ce compte.</p>
      </div>
      {profiles.map((p, i) => (
        <button key={`${p.accountId}-${p.salonId}`} onClick={() => onSelect(p)} className="fq-card fq-card-hover fq-btn-press flex w-full items-center gap-4 p-5 text-left" style={{ animationDelay: `${i * 0.05}s` }}>
          <Illustration name={p.role === 'parent' ? 'house' : p.role === 'educator' ? 'book' : 'rocket'} size={60} />
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{p.salonName}</span>
            <span className="text-sm text-[var(--ink-soft)]">{ROLE_LABELS[p.role]}</span>
          </span>
          <ArrowRight className="h-5 w-5 text-[var(--ink-faint)]" />
        </button>
      ))}
    </div>
  );
}

type Step = 'role' | 'action' | 'form' | 'profiles' | 'espace';

export function AuthScreen() {
  const [role, setRole] = useState<RoleChoice | null>(null);
  const [action, setAction] = useState<ActionChoice | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [pendingChildId, setPendingChildId] = useState<ID | undefined>(undefined);

  // L’enfant sans espace reste ici jusqu’à la saisie de son code ; les autres
  // rejoignent l’application dès que leur session existe (le code d’espace
  // optionnel leur est proposé ensuite via une fenêtre).
  const step: Step = pendingChildId ? 'espace' : !role ? 'role' : !action ? 'action' : action === 'login' && profiles.length > 0 ? 'profiles' : 'form';

  const restart = () => {
    setRole(null);
    setAction(null);
    setProfiles([]);
    setPendingChildId(undefined);
  };

  let panel: React.ReactNode;
  if (step === 'role') {
    panel = <RoleChoice onSelect={(r) => setRole(r)} />;
  } else if (step === 'action' && role) {
    panel = <ActionChoice role={role} onSelect={(a) => setAction(a)} />;
  } else if (step === 'profiles') {
    panel = (
      <ProfilesPanel
        profiles={profiles}
        onSelect={(p) => {
          const res = selectProfile(p.accountId, p.salonId);
          if (!res.ok) return toast.error('Profil indisponible', res.error);
          requestEspacePrompt();
        }}
      />
    );
  } else if (step === 'espace' && pendingChildId) {
    panel = <EspaceStep pendingChildId={pendingChildId} />;
  } else if (role === 'parent' && action === 'login') {
    panel = (
      <ParentLoginPanel
        onProfiles={(_accountId, list) => setProfiles(list)}
        onSuccess={() => requestEspacePrompt()}
      />
    );
  } else if (role === 'parent') {
    panel = <ParentSignupForm onSuccess={() => requestEspacePrompt()} />;
  } else if (action === 'login') {
    panel = <ChildLoginPanel onSuccess={() => {}} />;
  } else {
    panel = <ChildSignupForm onDone={({ pendingChildId: pending }) => (pending ? setPendingChildId(pending) : undefined)} />;
  }

  const canGoBack = step === 'action' || step === 'form' || step === 'profiles';

  return (
    <div className="fq-intro-bg flex min-h-dvh items-center justify-center px-4 py-8 sm:px-6">
      <div className="grid w-full max-w-5xl items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        <BrandPanel />
        <div className="fq-card p-6 sm:p-9">
          <div className="mb-4 flex items-center justify-between gap-3">
            {canGoBack ? (
              <button
                onClick={() => {
                  if (step === 'action') setRole(null);
                  else if (step === 'form') setAction(null);
                  else if (step === 'profiles') setProfiles([]);
                }}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-soft)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-4 w-4" /> Retour
              </button>
            ) : (
              <span />
            )}
            {step !== 'role' && role && (
              <span className="text-xs font-semibold text-[var(--ink-faint)]">
                {role === 'parent' ? 'Parent' : 'Enfant'}
                {step === 'espace' ? ' · code d’espace (optionnel)' : action ? (action === 'signup' ? ' · création' : ' · connexion') : ''}
              </span>
            )}
          </div>
          {panel}
          {step === 'role' || (
            <button onClick={restart} className="mt-5 w-full text-center text-xs font-semibold text-[var(--ink-faint)] hover:text-[var(--violet)]">
              Recommencer depuis le début
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
