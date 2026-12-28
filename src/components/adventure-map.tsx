'use client';
import React from 'react';
import { levelFromXp, xpForLevel } from '@/lib/levels';
import { Card, ProgressBar } from './ui';

const REGIONS = [
  { level: 1, icon: '🏡', name: 'Village des Apprentis' },
  { level: 3, icon: '🌲', name: 'Forêt des Héros' },
  { level: 5, icon: '⛰️', name: 'Montagnes des Défis' },
  { level: 7, icon: '👑', name: 'Royaume des Légendes' },
  { level: 10, icon: '🏰', name: 'Château des Maîtres' },
];

/** Carte calculée à partir des XP cumulés : rien de plus à enregistrer. */
export function AdventureMap({ xp }: { xp: number }) {
  const level = levelFromXp(xp);
  const current = REGIONS.filter((r) => level >= r.level).length - 1;
  const next = REGIONS[current + 1];
  return (
    <Card className="p-5">
      <h2 className="mb-3 text-lg font-bold">Ma carte d’aventure</h2>
      <ol>
        {REGIONS.map((r, i) => (
          <li key={r.name} aria-current={i === current ? 'step' : undefined} className="relative flex gap-3 pb-4 last:pb-0">
            {i < REGIONS.length - 1 && <span aria-hidden className={`absolute top-11 bottom-0 left-[21px] border-l-4 ${i < current ? 'border-solid border-[var(--gold)]' : 'border-dotted border-black/15'}`} />}
            <span aria-hidden className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 text-xl ${i === current ? 'fq-bob' : ''} ${i <= current ? 'border-[var(--gold)]' : 'border-black/15 grayscale opacity-50'}`}>{r.icon}</span>
            <span className={i <= current ? '' : 'opacity-60'}>
              <strong className="block">{r.name}</strong>
              <span className="text-sm">{i === current ? 'Tu es ici' : i < current ? 'Explorée' : `Niveau ${r.level}`}</span>
            </span>
          </li>
        ))}
      </ol>
      {next ? (
        <div className="mt-4 space-y-2">
          <ProgressBar value={xp} max={xpForLevel(next.level)} gold />
          <p className="text-sm">Encore {xpForLevel(next.level) - xp} XP pour atteindre : {next.name}.</p>
        </div>
      ) : <p className="mt-4 font-bold">Tu as exploré toute la carte !</p>}
    </Card>
  );
}
