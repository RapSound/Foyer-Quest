'use client';
import React, { useState } from 'react';
/** Coffre cadeau en 3D CSS : aucune bibliothèque, aucun canvas. */
export function Gift3D() {
  const [open, setOpen] = useState(false);
  return (
    <button type="button" className={`fq-scene ${open ? 'is-open' : ''}`} aria-pressed={open} aria-label="Ouvrir le cadeau" onClick={() => setOpen(!open)}>
      <span className="fq-cube">
        {['f', 'b', 'l', 'r', 'd'].map((f) => <span key={f} className={`fq-face fq-${f}`} />)}
        <span className="fq-lid" />
        <span className="fq-prize">⭐</span>
      </span>
      {open && Array.from({ length: 16 }, (_, i) => <i key={i} className="fq-spark" style={{ '--a': `${i * 22.5}deg`, background: ['#ffb020', '#7c5cff', '#18b887', '#ff5c8a'][i % 4] } as React.CSSProperties} />)}
    </button>
  );
}
