'use client';

import { Anim2D } from '@/components/anim2d';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Info, Sparkles, Star } from 'lucide-react';
import { celebrate, toast, type Celebration, type ToastItem } from '@/lib/events';
import { levelTitle } from '@/lib/levels';
import { Illustration } from './illustrations';
import { Button } from './ui';

const CONFETTI_COLORS = ['#7B61FF', '#10B9A7', '#F2B544', '#F0658A', '#6FA8FF', '#1D2A6B'];

function Confetti({ burstKey }: { burstKey: number }) {
  const [pieces, setPieces] = useState<{ id: number; left: number; w: number; h: number; color: string; duration: number; delay: number }[]>([]);
  useEffect(() => {
    const next = Array.from({ length: 42 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      w: 7 + Math.random() * 7,
      h: 9 + Math.random() * 9,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      duration: 2.2 + Math.random() * 1.6,
      delay: Math.random() * 0.7,
    }));
    setPieces(next);
    const timer = setTimeout(() => setPieces([]), 4600);
    return () => clearTimeout(timer);
  }, [burstKey]);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <>
      {pieces.map((p) => (
        <span
          key={`${burstKey}-${p.id}`}
          className="fq-confetti-piece"
          style={{ left: `${p.left}vw`, width: p.w, height: p.h, background: p.color, animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s` }}
        />
      ))}
    </>,
    document.body,
  );
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    // Les portails ne sont montés qu'après l'hydratation (évite un écart serveur/client).
    setMounted(true);
    return toast.on((item) => {
      setItems((prev) => [...prev.slice(-3), item]);
      setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== item.id)), 4500);
    });
  }, []);
  if (!mounted || typeof document === 'undefined') return null;
  const toneStyles: Record<ToastItem['tone'], { bg: string; icon: React.ReactNode }> = {
    success: { bg: 'border-[#bfe9d6] bg-white', icon: <CheckCircle2 className="h-5 w-5 text-[var(--success)]" /> },
    error: { bg: 'border-[#f5d0d2] bg-white', icon: <AlertCircle className="h-5 w-5 text-[var(--danger)]" /> },
    info: { bg: 'border-[var(--line)] bg-white', icon: <Info className="h-5 w-5 text-[var(--violet)]" /> },
    gold: { bg: 'border-[#f3dcab] bg-[#fffaf0]', icon: <Star className="h-5 w-5 fill-[var(--gold)] text-[var(--gold)]" /> },
  };
  return createPortal(
    <div className="pointer-events-none fixed top-4 right-4 z-[100] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5">
      {items.map((item) => (
        <div key={item.id} className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-lg ${toneStyles[item.tone].bg}`} style={{ animation: 'fq-pop .3s cubic-bezier(.2,.9,.3,1.15) both' }}>
          <span className="mt-0.5 shrink-0">{toneStyles[item.tone].icon}</span>
          <div className="min-w-0">
            <p className="text-sm font-bold">{item.title}</p>
            {item.description && <p className="mt-0.5 text-sm text-[var(--ink-soft)]">{item.description}</p>}
          </div>
        </div>
      ))}
    </div>,
    document.body,
  );
}

export function CelebrationLayer() {
  const [xp, setXp] = useState<{ key: number; amount: number; label: string } | null>(null);
  const [anim, setAnim] = useState(0);
  const [modal, setModal] = useState<Celebration | null>(null);
  const [burst, setBurst] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return celebrate.on((c) => {
      if (c.kind === 'mission') { setAnim(Date.now()); setTimeout(() => setAnim(0), 2600); }
      if (c.kind === 'xp') {
        setXp({ key: Date.now(), amount: c.amount, label: c.label });
        setBurst(Date.now());
        setTimeout(() => setXp(null), 2600);
      } else if (c.kind === 'level' || c.kind === 'reward' || c.kind === 'badge') {
        setModal(c);
        setBurst(Date.now());
      } else {
        toast.success('Mission réservée !', c.name);
      }
    });
  }, []);

  if (!mounted || typeof document === 'undefined') return null;
  return createPortal(
    <>
      {burst > 0 && <Confetti burstKey={burst} />}
      {xp && (
        <div key={xp.key} className="fq-xp-chip flex items-center gap-3 rounded-full border-2 border-[#f3dcab] bg-white px-6 py-3 shadow-xl">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#ffd470] to-[#e9a93a] text-white">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xl font-extrabold text-[#96650c]">+{xp.amount} XP</p>
            <p className="text-xs font-semibold text-[var(--ink-soft)]">{xp.label}</p>
          </div>
        </div>
      )}
      {!!anim && <Anim2D key={anim} moment="mission" />}
      {modal && modal.kind === 'badge' && (
        <div className="fq-backdrop" onClick={() => setModal(null)}>
          <div className="fq-modal max-w-md items-center px-8 py-10 text-center">
            <span aria-hidden className="pop">🏅</span>
            <h2 className="text-2xl font-extrabold">Badge débloqué</h2>
            <p className="mt-2 text-lg">{modal.name}</p>
            <button className="mt-6 font-bold underline">Continuer</button>
          </div>
        </div>
      )}
      {modal && modal.kind === 'level' && (
        <div className="fq-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
          <div className="fq-modal max-w-md items-center px-8 py-10 text-center">
            <div className="relative mb-4 flex h-36 w-36 items-center justify-center">
              <span aria-hidden className="fq-rays" />
              <span className="fq-logo-ring absolute inset-0 rounded-full border-4 border-[var(--gold)]" />
              <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-gradient-to-br from-[#ffd470] to-[#e9a93a] text-white shadow-xl" style={{ animation: 'fq-level-burst .7s cubic-bezier(.2,.9,.3,1.3) both' }}>
                <span className="text-xs font-bold tracking-widest uppercase">Niveau</span>
                <span className="text-5xl font-extrabold">{modal.level}</span>
              </div>
            </div>
            <h2 className="text-2xl font-extrabold">{modal.name ? `Bravo ${modal.name} !` : 'Niveau supérieur !'}</h2>
            <p className="mt-2 text-[var(--ink-soft)]">Tu es maintenant « {levelTitle(modal.level)} ».</p>
            <Button variant="gold" size="lg" className="mt-7" onClick={() => setModal(null)}>
              Continuer l’aventure
            </Button>
          </div>
        </div>
      )}
      {modal && modal.kind === 'reward' && (
        <div className="fq-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
          <div className="fq-modal max-w-md items-center px-8 py-10 text-center">
            <Illustration name="gift" size={140} className="fq-chest mb-4" />
            <h2 className="text-2xl font-extrabold">Récompense obtenue !</h2>
            <p className="mt-2 text-[var(--ink-soft)]">{modal.name ? `« ${modal.name} » est à toi.` : 'Ta récompense est débloquée.'}</p>
            <Button variant="gold" size="lg" className="mt-7" onClick={() => setModal(null)}>
              Super !
            </Button>
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}
