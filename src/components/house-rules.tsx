'use client';
import { Plus, ScrollText, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { useSession } from '@/lib/session';
import { updateSalon } from '@/lib/domain';
import { uid } from '@/lib/utils';
import { toast } from '@/lib/events';
import { Button, Card, Input } from '@/components/ui';
import type { HouseRule } from '@/lib/types';

export function HouseRules() {
  const { state, salon } = useSession();
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  if (!salon) return null;
  const parent = state.session?.role === 'parent';
  const rules = salon.settings.houseRules ?? [];
  const missions = state.missions.filter((m) => m.salonId === salon.id && !m.archived);
  if (!parent && !rules.length) return null;
  const save = (houseRules: HouseRule[]) => {
    const res = updateSalon(salon.id, { settings: { houseRules } });
    if (!res.ok) toast.error('Règle non enregistrée', res.error);
    return res.ok;
  };
  const names = (ids: string[]) => ids.length ? missions.filter((m) => ids.includes(m.id)).map((m) => m.title).join(', ') || 'Missions supprimées' : 'Toutes les missions';
  return (
    <Card className="house-rules mb-8 p-6 sm:p-8">
      <h2 className="flex items-center gap-3 text-2xl font-extrabold"><ScrollText className="h-7 w-7 text-[var(--violet)]" />Les règles de la maison</h2>
      {rules.map((r) => (
        <div key={r.id} className="mt-5">
          <p className="text-xl font-bold">{r.text}</p>
          <p className="text-sm text-[var(--ink-soft)]">{names(r.missionIds)}</p>
          {parent && <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => save(rules.filter((x) => x.id !== r.id))}>Retirer cette règle</Button>}
        </div>
      ))}
      {parent && (
        <details className="mt-6">
          <summary className="cursor-pointer font-bold">Ajouter une règle</summary>
          <div className="mt-3 space-y-3">
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ex. : on range avant les écrans" />
            <p className="text-sm">Coche les missions concernées (aucune cochée = toutes).</p>
            {missions.map((m) => (
              <label key={m.id} className="flex items-center gap-3 py-1">
                <input type="checkbox" className="h-5 w-5" checked={picked.includes(m.id)} onChange={() => setPicked(picked.includes(m.id) ? picked.filter((i) => i !== m.id) : [...picked, m.id])} />{m.title}
              </label>
            ))}
            <Button icon={<Plus className="h-4 w-4" />} disabled={!text.trim()} onClick={() => { if (save([...rules, { id: uid('r'), text: text.trim(), missionIds: picked }])) { setText(''); setPicked([]); } }}>Ajouter la règle</Button>
          </div>
        </details>
      )}
    </Card>
  );
}
