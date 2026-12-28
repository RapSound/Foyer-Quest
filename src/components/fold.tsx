import React from 'react';

/** Section repliée : le détail reste là, sans encombrer l’écran. */
export function Fold({ title, icon, count, children }: { title: string; icon: React.ReactNode; count?: number; children: React.ReactNode }) {
  return (
    <details className="fq-fold">
      <summary>{icon}{title}{!!count && <span className="text-[var(--ink-faint)]">· {count}</span>}</summary>
      <div className="fq-fold-body">{children}</div>
    </details>
  );
}
