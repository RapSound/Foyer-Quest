'use client';
import React, { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useSession } from '@/lib/session';
import { setState } from '@/lib/store';
import { toast } from '@/lib/events';
import { forgetAccount, hiddenMembers, saveHiddenMembers } from '@/lib/known';
import { defaultRestrictions, type Role } from '@/lib/types';
import { Button, Card } from './ui';

const LABELS = { parent: 'Parent', child: 'Enfant', educator: 'Éducateur' };

export function Members() {
  const { state, salon } = useSession();
  const [asked, setAsked] = useState('');
  const [hidden, setHidden] = useState(hiddenMembers);
  const [showHidden, setShowHidden] = useState(false);
  if (!salon || state.session?.role !== 'parent') return null;
  const others = state.accounts.filter((a) => !a.demo && a.id !== state.session!.accountId && a.id !== salon.id);
  const count = others.filter((a) => hidden.includes(a.id)).length;
  const shown = others.filter((a) => showHidden || !hidden.includes(a.id));

  const toggle = (id: string, email: string) => {
    const next = hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id];
    if (next.includes(id)) forgetAccount(email);
    saveHiddenMembers(next);
    setHidden(next);
  };
  const restore = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'families', salon.id, 'revoked', id));
      setState((s) => {
        const a = s.accounts.find((x) => x.id === id);
        if (a) a.memberships.push({ salonId: salon.id, role: a.role });
      });
    } catch {
      toast.error('Rétablissement impossible', 'Vérifie la connexion et les règles Firestore.');
    }
  };
  const changeRole = async (id: string, role: Role) => {
    try {
      await updateDoc(doc(db, 'users', id), { role });
    } catch {
      toast.error('Rôle inchangé', 'Publie les nouvelles règles Firestore puis réessaie.');
      return;
    }
    setState((s) => {
      const a = s.accounts.find((x) => x.id === id);
      if (!a) return;
      a.role = role;
      a.memberships.forEach((m) => { if (m.salonId === salon.id) m.role = role; });
      if (role === 'child' && !s.children.some((c) => c.accountId === id)) s.children.push({
        id: `ch_${id}`, salonId: salon.id, accountId: id, firstName: a.firstName,
        avatar: { skin: 1, hair: 0, hairColor: 1, eyes: 0, mouth: 1, extra: 0, bg: 1 },
        xpTotal: 0, xpBalance: 0, restrictions: defaultRestrictions(), createdAt: new Date().toISOString(),
      });
    });
    toast.success('Rôle modifié', 'Il s’applique à sa prochaine connexion.');
  };
  const destroy = async (id: string, email: string) => {
    setAsked('');
    try {
      await setDoc(doc(db, 'families', salon.id, 'revoked', id), { at: serverTimestamp() });
      await deleteDoc(doc(db, 'users', id));
    } catch {
      toast.error('Suppression impossible', 'Publie les nouvelles règles Firestore puis réessaie.');
      return;
    }
    forgetAccount(email);
    setState((s) => {
      const gone = new Set(s.children.filter((c) => c.accountId === id).map((c) => c.id));
      s.accounts = s.accounts.filter((a) => a.id !== id);
      s.educatorAccess = s.educatorAccess.filter((e) => e.accountId !== id);
      s.children = s.children.filter((c) => !gone.has(c.id));
      s.progress = s.progress.filter((p) => !gone.has(p.childId));
      s.purchases = s.purchases.filter((p) => !gone.has(p.childId));
      s.xpLedger = s.xpLedger.filter((e) => !gone.has(e.childId));
      s.missions.forEach((m) => { m.assignedChildIds = m.assignedChildIds.filter((c) => !gone.has(c)); });
      s.rewards.forEach((r) => { r.allowedChildIds = r.allowedChildIds.filter((c) => !gone.has(c)); });
    });
  };

  return (
    <Card className="mb-6 space-y-3 p-5">
      <h2 className="text-lg font-bold">Membres du foyer</h2>
      <p className="text-sm">Masquer garde le compte actif. Supprimer est définitif : XP et historique sont effacés.</p>
      <ul className="fq-stagger space-y-3">
        {shown.map((a) => {
          const active = a.memberships.some((m) => m.salonId === salon.id);
          return (
            <li key={a.id} className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 flex-1"><strong>{a.firstName}</strong> <span className="text-sm">{LABELS[a.role]}{active ? '' : ', accès retiré'}</span></span>
              {asked === a.id ? (
                <>
                  <Button variant="danger" size="sm" onClick={() => destroy(a.id, a.email)}>Supprimer {a.firstName}</Button>
                  <Button variant="ghost" size="sm" onClick={() => setAsked('')}>Annuler</Button>
                </>
              ) : (
                <>
                  {active && <select aria-label={`Rôle de ${a.firstName}`} value={a.role} onChange={(e) => changeRole(a.id, e.target.value as Role)} className="rounded-xl border border-[var(--line)] bg-transparent px-3">
                    {Object.entries(LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>}
                  {!active && <Button variant="ghost" size="sm" onClick={() => restore(a.id)}>Rétablir</Button>}
                  <Button variant="secondary" size="sm" onClick={() => toggle(a.id, a.email)}>{hidden.includes(a.id) ? 'Afficher' : 'Masquer'}</Button>
                  <Button variant="ghost" size="sm" onClick={() => setAsked(a.id)}>Supprimer</Button>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {count > 0 && <Button variant="ghost" size="sm" onClick={() => setShowHidden(!showHidden)}>{showHidden ? 'Cacher les masqués' : `Voir les masqués (${count})`}</Button>}
    </Card>
  );
}
