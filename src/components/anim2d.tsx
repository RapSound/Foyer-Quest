import React from 'react';

/** Animations 2D en superposition, sans bloquer les clics. Un moment = un symbole. */
const SYMBOLS = { mission: '⭐', level: '🏆', reward: '🎁', badge: '🏅' };

export function Anim2D({ moment }: { moment: keyof typeof SYMBOLS }) {
  return (
    <div aria-hidden className="fq-anim2d">
      {Array.from({ length: 12 }, (_, i) => <span key={i} style={{ '--i': i } as React.CSSProperties}>{i % 2 ? SYMBOLS[moment] : '✨'}</span>)}
    </div>
  );
}
