'use client';
import { forgetAccount, knownAccounts } from '@/lib/known';
import React, { useState } from 'react';
import { House, KeyRound } from 'lucide-react';
import { Card } from '@/components/ui';
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { cloudLogout, useCloudStatus } from '@/lib/cloud';

const field = 'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900';
const messages: Record<string, string> = {
  'auth/email-already-in-use': 'Cette adresse a déjà un compte : connecte-toi.',
  'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
  'auth/weak-password': 'Mot de passe : 6 caractères minimum.',
  'auth/invalid-email': 'Adresse e-mail invalide.',
  'auth/network-request-failed': 'Pas de connexion. Réessaie.',
};
type Mode = 'login' | 'create' | 'join';

export function CloudAuth() {
  const status = useCloudStatus();
  const [chosen, setMode] = useState<Mode>(() => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('code') ? 'join' : 'login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState('');
  const [known, setKnown] = useState(knownAccounts);
  const [show, setShow] = useState(false);
  const incomplete = status === 'noprofile';
  const mode: Mode = incomplete && chosen === 'login' ? 'create' : chosen;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError('');
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, v.email, v.password);
      } else {
        const user = auth.currentUser ?? (await createUserWithEmailAndPassword(auth, v.email, v.password)).user;
        const base = { firstName: v.firstName.trim(), email: user.email ?? '' };
        if (mode === 'create') {
          await setDoc(doc(db, 'users', user.uid), { ...base, role: 'parent', familyId: user.uid, familyName: v.familyName.trim() });
        } else {
          const code = v.code.trim().toUpperCase();
          const invite = (await getDoc(doc(db, 'invites', code.replace(/\//g, '')))).data();
          if (!invite) throw new Error('Code d’invitation introuvable.');
          await setDoc(doc(db, 'users', user.uid), { ...base, role: invite.role, familyId: invite.familyId, code });
        }
      }
    } catch (err) {
      const { code, message } = err as { code?: string; message: string };
      setError((code && messages[code]) || message);
    } finally {
      setBusy(false);
    }
  }

  if (status === 'loading') return <p className="p-10 text-center">Chargement du foyer…</p>;
  const signup = mode !== 'login';
  const tab = (on: boolean) => `rounded-xl py-3 font-bold transition ${on ? 'bg-indigo-600 text-white shadow' : 'text-[var(--ink-soft)]'}`;
  const input = (label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="block text-sm font-bold">{label}<input {...props} required className={`${field} mt-1.5 font-normal`} /></label>
  );
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
      <header className="text-center">
        <h1 className="text-4xl font-extrabold">Foyer Quest</h1>
        <p className="mt-2 text-[var(--ink-soft)]">Les tâches de la maison, en équipe.</p>
      </header>
      {status === 'error' ? (
        <p role="alert">Synchronisation impossible. Vérifie la connexion et les règles Firestore, puis recharge la page.</p>
      ) : (
        <Card className="space-y-6 p-6 sm:p-8">
          {!incomplete && (
            <div className="grid grid-cols-2 gap-1 rounded-2xl border border-[var(--line)] p-1">
              <button type="button" aria-pressed={!signup} className={tab(!signup)} onClick={() => { setMode('login'); setError(''); }}>Se connecter</button>
              <button type="button" aria-pressed={signup} className={tab(signup)} onClick={() => { setMode('create'); setError(''); }}>S’inscrire</button>
            </div>
          )}
          {signup && (
            <div className="grid gap-3 sm:grid-cols-2">
              {([['create', 'Créer un foyer', 'Je suis parent et je démarre.', House], ['join', 'Rejoindre un foyer', 'J’ai un code ou un lien.', KeyRound]] as const).map(([m, title, hint, Icon]) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                  className={`rounded-2xl border-2 p-4 text-left transition hover:-translate-y-0.5 ${mode === m ? 'border-indigo-600' : 'border-[var(--line)]'}`}>
                  <Icon className="h-6 w-6 text-indigo-500" /><strong className="mt-2 block">{title}</strong><span className="text-sm text-[var(--ink-soft)]">{hint}</span>
                </button>
              ))}
            </div>
          )}
          {!signup && known.length > 0 && (
            <ul aria-label="Comptes sur cet appareil" className="space-y-2">
              {known.map((k) => (
                <li key={k.email} className="flex items-center gap-2 rounded-xl border border-[var(--line)] p-2">
                  <button type="button" onClick={() => setPicked(k.email)} aria-pressed={picked === k.email} className="min-w-0 flex-1 text-left">
                    <strong className="block">{k.name}</strong><span className="block truncate text-xs">{k.email}</span>
                  </button>
                  <button type="button" className="p-2 text-sm underline" onClick={() => { forgetAccount(k.email); setKnown(knownAccounts()); if (picked === k.email) setPicked(''); }}>Masquer</button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={submit} className="space-y-4">
            {signup && input('Prénom', { name: 'firstName', autoComplete: 'given-name' })}
            {mode === 'create' && input('Nom du foyer', { name: 'familyName' })}
            {mode === 'join' && input('Code d’invitation', { name: 'code', defaultValue: typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('code') ?? '' : '' })}
            {!incomplete && <div key={picked}>{input('E-mail', { name: 'email', type: 'email', autoComplete: 'email', defaultValue: picked })}</div>}
            {!incomplete && (
              <div>
                {input('Mot de passe', { name: 'password', type: show ? 'text' : 'password', minLength: 6, autoComplete: signup ? 'new-password' : 'current-password' })}
                <button type="button" className="mt-1 text-sm underline" onClick={() => setShow(!show)}>{show ? 'Cacher' : 'Afficher'} le mot de passe</button>
              </div>
            )}
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button disabled={busy} className="fq-btn fq-btn-violet w-full">
              {busy ? 'Un instant…' : mode === 'login' ? 'Se connecter' : mode === 'create' ? 'Créer mon foyer' : 'Rejoindre le foyer'}
            </button>
          </form>
          {!signup && (
            <button type="button" className="text-sm underline" onClick={(ev) => {
              const email = (ev.currentTarget.parentElement?.querySelector('input[name=email]') as HTMLInputElement | null)?.value;
              if (!email) return setError('Saisis d’abord ton e-mail.');
              sendPasswordResetEmail(auth, email)
                .then(() => setError('Si un compte existe, un e-mail de réinitialisation est envoyé.'))
                .catch(() => setError('Envoi impossible. Vérifie l’adresse.'));
            }}>Mot de passe oublié</button>
          )}
        </Card>
      )}
      {(incomplete || status === 'error') && <button onClick={() => cloudLogout()} className="text-sm underline">Se déconnecter</button>}
    </main>
  );
}
