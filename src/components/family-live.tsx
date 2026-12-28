'use client';
import React, { useState } from 'react';
import { useSession } from '@/lib/session';
import { updateSalon } from '@/lib/domain';
import { activeRule } from '@/lib/rule';
import { SLOTS } from '@/lib/types';
import { AvatarView } from './avatar';
import { Button, Card } from './ui';

const STATUS: Record<string, string> = { reserved: 'réservé', pending: 'à valider', to_correct: 'à corriger' };

export function WhoBoard() {
  const { state, salon } = useSession();
  if (!salon) return null;
  const rows = state.progress.filter((p) => p.salonId === salon.id && STATUS[p.status]);
  return (
    <Card className="space-y-4 p-6">
      <h2 className="text-xl font-bold">Qui a réservé quoi</h2>
      {!rows.length && <p>Aucune réservation en cours.</p>}
      <ul className="space-y-3">
        {rows.map((p) => {
          const child = state.children.find((c) => c.id === p.childId);
          const mission = state.missions.find((m) => m.id === p.missionId);
          if (!child || !mission) return null;
          return (
            <li key={p.id} className="fq-tilt flex items-center gap-4 rounded-3xl border border-black/10 p-4">
              <AvatarView config={child.avatar} size={52} />
              <span><strong className="block">{child.firstName}</strong>{mission.title} {p.slot && SLOTS[p.slot]} · {STATUS[p.status]}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function TempRule() {
  const { state, salon } = useSession();
  const [message, setMessage] = useState('');
  const [hours, setHours] = useState(24);
  const [xp, setXp] = useState(1);
  const [daily, setDaily] = useState(0);
  const [pause, setPause] = useState(false);
  const [check, setCheck] = useState(false);
  if (!salon) return null;
  const parent = state.session?.role === 'parent';
  const rule = activeRule(state, salon.id);
  if (!rule && !parent) return null;
  const save = (tempRule: typeof salon.settings.tempRule) => updateSalon(salon.id, { settings: { tempRule } });
  if (rule) {
    return (
      <Card className="space-y-2 border-2 border-[var(--gold)] p-6">
        <h2 className="text-xl font-bold">⚡ {rule.message || 'Règle spéciale'}</h2>
        <p>{[rule.pause && 'Réservations en pause', rule.xp !== 1 && `XP × ${rule.xp}`, rule.check && 'Validation par un parent', rule.daily > 0 && `${rule.daily} mission(s) par jour`].filter(Boolean).join(', ')}</p>
        <p className="text-sm">Jusqu’au {new Date(rule.until).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</p>
        {parent && <Button variant="ghost" onClick={() => save(undefined)}>Arrêter la règle</Button>}
      </Card>
    );
  }
  const field = 'mt-1 block w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3';
  return (
    <Card className="p-6">
      <details>
        <summary className="cursor-pointer text-xl font-bold">⚡ Règle temporaire (toutes les tâches)</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">Message aux enfants<input className={field} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Week-end double XP" /></label>
          <label>Durée en heures<input className={field} type="number" min={1} value={hours} onChange={(e) => setHours(Number(e.target.value))} /></label>
          <label>Multiplicateur d’XP<input className={field} type="number" min={0} max={5} step={0.5} value={xp} onChange={(e) => setXp(Number(e.target.value))} /></label>
          <label>Missions par jour (0 = libre)<input className={field} type="number" min={0} value={daily} onChange={(e) => setDaily(Number(e.target.value))} /></label>
          <div className="space-y-3">
            <label className="flex gap-2"><input type="checkbox" checked={pause} onChange={(e) => setPause(e.target.checked)} />Bloquer les réservations</label>
            <label className="flex gap-2"><input type="checkbox" checked={check} onChange={(e) => setCheck(e.target.checked)} />Tout valider par un parent</label>
          </div>
          <Button disabled={!(hours > 0) || !(xp >= 0 && xp <= 5)} onClick={() => save({ message: message.trim(), until: new Date(Date.now() + hours * 3600000).toISOString(), xp, daily, pause, check })}>Appliquer</Button>
        </div>
      </details>
    </Card>
  );
}
