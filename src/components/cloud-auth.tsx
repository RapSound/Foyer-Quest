'use client';
import { forgetAccount, knownAccounts } from '@/lib/known';
import { useState } from 'react';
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
  const [chosen, setMode] = useState<Mode>('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState('');
  const [known, setKnown] = useState(knownAccounts);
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
  return (
    <main className="fq-stagger mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-bold">Foyer Quest</h1>
      <div aria-hidden className="flex justify-center gap-6 text-4xl">
        {['🧙', '🦸', '🧚'].map((e, i) => <span key={e} className="fq-bob" style={{ animationDelay: `${i * 0.6}s` }}>{e}</span>)}
      </div>
      {status === 'error' ? (
        <p role="alert">Synchronisation impossible. Vérifie la connexion et les règles Firestore, puis recharge la page.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-4 text-sm">
            {([['login', 'Se connecter'], ['create', 'Créer un foyer'], ['join', 'Rejoindre']] as const)
              .filter(([m]) => !(incomplete && m === 'login'))
              .map(([m, label]) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                  className={mode === m ? 'font-bold underline underline-offset-4' : ''}>{label}</button>
              ))}
          </div>
          {mode === 'login' && known.length > 0 && (
            <ul aria-label="Comptes sur cet appareil" className="fq-stagger space-y-2">
              {known.map((k) => (
                <li key={k.email} className="flex items-center gap-2 rounded-xl border border-black/10 p-2">
                  <button type="button" onClick={() => setPicked(k.email)} aria-pressed={picked === k.email} className="min-w-0 flex-1 text-left">
                    <strong className="block">{k.name}</strong><span className="block truncate text-xs">{k.email}</span>
                  </button>
                  <button type="button" className="p-2 text-sm underline" onClick={() => { forgetAccount(k.email); setKnown(knownAccounts()); if (picked === k.email) setPicked(''); }}>Masquer</button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={submit} className="flex flex-col gap-3">
            {mode !== 'login' && <input name="firstName" placeholder="Prénom" required className={field} />}
            {mode === 'create' && <input name="familyName" placeholder="Nom du foyer" required className={field} />}
            {mode === 'join' && <input name="code" placeholder="Code d’invitation" required className={field} />}
            {!incomplete && <input key={picked} defaultValue={picked} name="email" type="email" placeholder="E-mail" required className={field} />}
            {!incomplete && <input name="password" type="password" placeholder="Mot de passe" minLength={6} required className={field} />}
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button disabled={busy} className="rounded-xl bg-indigo-600 py-3 font-bold text-white disabled:opacity-50">
              {busy ? 'Un instant…' : mode === 'login' ? 'Se connecter' : mode === 'create' ? 'Créer mon foyer' : 'Rejoindre le foyer'}
            </button>
          </form>
          {mode === 'login' && (
            <button type="button" className="text-sm underline" onClick={(e) => {
              const email = (e.currentTarget.parentElement?.querySelector('input[name=email]') as HTMLInputElement | null)?.value;
              if (!email) return setError('Saisis d’abord ton e-mail.');
              sendPasswordResetEmail(auth, email)
                .then(() => setError('Si un compte existe, un e-mail de réinitialisation est envoyé.'))
                .catch(() => setError('Envoi impossible. Vérifie l’adresse.'));
            }}>Mot de passe oublié</button>
          )}
        </>
      )}
      {(incomplete || status === 'error') && <button onClick={() => cloudLogout()} className="text-sm underline">Se déconnecter</button>}
    </main>
  );
}
