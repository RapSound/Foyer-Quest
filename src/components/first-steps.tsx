'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from '@/lib/session';
import { Card } from '@/components/ui';

/** Guide de prise en main : disparaît une fois les étapes faites ou masqué. */
export function FirstSteps() {
  const { state, salon } = useSession();
  const [hidden, setHidden] = useState(true);
  const me = state.session?.accountId;
  const key = `fq-guide-${me}`;
  useEffect(() => {
    try { setHidden(localStorage.getItem(key) === '1'); } catch { setHidden(false); }
  }, [key]);
  if (!salon || hidden) return null;
  const mine = <T extends { salonId: string }>(list: T[]) => list.filter((x) => x.salonId === salon.id);
  const child = state.children.find((c) => c.accountId === me);
  const done = state.progress.filter((p) => p.childId === child?.id);
  const role = state.session?.role;
  if (role !== 'parent' && role !== 'child') return null;
  const steps = role === 'parent'
    ? [
        { title: 'Invite ton enfant', hint: 'Copie le lien et envoie-le-lui.', href: '/salons', done: mine(state.children).some((c) => c.accountId) },
        { title: 'Crée une mission', hint: 'Une tâche simple pour commencer.', href: '/missions', done: mine(state.missions).length > 0 },
        { title: 'Ajoute une récompense', hint: 'Ce que les XP permettent d’obtenir.', href: '/recompenses', done: mine(state.rewards).length > 0 },
      ]
    : [
        { title: 'Choisis une mission', hint: 'Appuie sur « Réserver ».', href: '/missions', done: done.length > 0 },
        { title: 'Fais-la, puis dis-le', hint: 'Signale que tu as terminé.', href: '/missions', done: done.some((p) => p.status === 'pending' || p.status === 'validated') },
        { title: 'Découvre la boutique', hint: 'Échange tes XP contre une récompense.', href: '/boutique', done: state.purchases.some((p) => p.childId === child?.id) },
      ];
  if (steps.every((s) => s.done)) return null;
  const current = steps.findIndex((s) => !s.done);
  return (
    <Card className="mb-10 p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-extrabold">Pour bien démarrer</h2>
        <button className="text-sm underline" onClick={() => { try { localStorage.setItem(key, '1'); } catch {} setHidden(true); }}>Masquer le guide</button>
      </div>
      <ol className="mt-6 grid gap-4 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title}>
            <Link href={`/${role === 'child' ? 'enfant' : 'parent'}${s.href}`} className={`block h-full rounded-3xl border-2 p-5 ${i === current ? 'border-[var(--violet)]' : 'border-[var(--line)]'}`}>
              <span className="text-2xl font-extrabold text-[var(--violet)]">{s.done ? '✓' : i + 1}</span>
              <strong className="mt-2 block text-lg">{s.title}</strong>
              <span className="text-sm text-[var(--ink-soft)]">{s.done ? 'C’est fait.' : s.hint}</span>
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  );
}
