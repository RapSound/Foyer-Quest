'use client';
import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { Button, Card } from './ui';

const loading = () => <p className="p-10 text-center text-white">Chargement de la 3D…</p>;
// Chaque scène n'est téléchargée qu'au toucher, et une seule tourne à la fois.
const SCENES = {
  Badge: dynamic(() => import('@/three/BadgeScene'), { ssr: false, loading }),
  Coffre: dynamic(() => import('@/three/ChestScene'), { ssr: false, loading }),
  Cadeau: dynamic(() => import('@/three/GiftScene'), { ssr: false, loading }),
};

class Safe extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p className="p-10 text-center text-white">La 3D n’est pas disponible sur cet appareil.</p> : this.props.children; }
}

export function Scene3D() {
  const [open, setOpen] = useState<keyof typeof SCENES | null>(null);
  const Scene = open ? SCENES[open] : null;
  return (
    <Card className="space-y-4 p-6">
      <h2 className="text-xl font-bold">Mes surprises 3D</h2>
      <div className="flex flex-wrap gap-3">
        {(Object.keys(SCENES) as (keyof typeof SCENES)[]).map((k) => <Button key={k} onClick={() => setOpen(k)}>{k}</Button>)}
      </div>
      {Scene && (
        <div role="dialog" aria-modal="true" aria-label={open!} className="fixed inset-0 z-[100] overflow-hidden bg-[#05030a] text-white">
          <Safe key={open}><Scene /></Safe>
          <button type="button" onClick={() => setOpen(null)} className="absolute bottom-6 right-4 z-50 rounded-full bg-white px-5 py-3 font-bold text-black">Fermer</button>
        </div>
      )}
    </Card>
  );
}
