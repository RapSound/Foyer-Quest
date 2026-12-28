'use client';
import React, { useState } from 'react';
import { useSession } from '@/lib/session';
import { updateSalon } from '@/lib/domain';
import { Button, Card, ProgressBar } from './ui';

/** Défi coopératif : somme des XP de missions validées pendant 7 jours. */
export function FamilyChallenge() {
  const { state, salon } = useSession();
  const [title, setTitle] = useState('');
  const [reward, setReward] = useState('');
  const [target, setTarget] = useState(500);
  const [error, setError] = useState('');
  if (!salon) return null;
  const parent = state.session?.role === 'parent';
  const c = salon.settings.challenge;
  const save = (challenge: typeof c) => {
    const r = updateSalon(salon.id, { settings: { challenge } });
    setError(r.ok ? '' : 'Impossible d’enregistrer le défi.');
  };

  if (!c) {
    if (!parent) return null;
    const field = 'w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3';
    return (
      <Card className="my-6 space-y-3 p-5">
        <h2 className="text-lg font-bold">Lancer un défi familial (7 jours)</h2>
        <input className={field} aria-label="Nom du défi" placeholder="Nom du défi" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className={field} aria-label="Récompense collective" placeholder="Récompense : soirée cinéma…" value={reward} onChange={(e) => setReward(e.target.value)} />
        <input className={field} aria-label="Objectif en XP" type="number" min={50} value={target} onChange={(e) => setTarget(Number(e.target.value))} />
        <Button disabled={!title.trim() || !reward.trim() || !(target >= 50)} onClick={() => save({ title: title.trim(), reward: reward.trim(), target, start: new Date().toISOString() })}>Lancer le défi</Button>
        {error && <p role="alert">{error}</p>}
      </Card>
    );
  }

  const start = Date.parse(c.start);
  const end = start + 7 * 86400000;
  const total = state.xpLedger
    .filter((e) => e.salonId === salon.id && e.kind === 'mission' && e.amount > 0 && Date.parse(e.createdAt) >= start && Date.parse(e.createdAt) < end)
    .reduce((s, e) => s + e.amount, 0);
  const status = total >= c.target ? `Objectif atteint ! Récompense : ${c.reward}` : Date.now() >= end ? 'Le défi est terminé.' : `À gagner ensemble : ${c.reward}. Fin le ${new Date(end).toLocaleDateString('fr-FR')}.`;
  return (
    <Card className="my-6 space-y-3 p-5">
      <h2 className="text-lg font-bold">{c.title}</h2>
      <ProgressBar value={Math.min(total, c.target)} max={c.target} gold />
      <p><strong>{total} / {c.target} XP</strong>. {status}</p>
      {parent && <Button variant="ghost" onClick={() => save(undefined)}>Retirer ce défi</Button>}
      {error && <p role="alert">{error}</p>}
    </Card>
  );
}
