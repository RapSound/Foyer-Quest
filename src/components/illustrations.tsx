'use client';

import React from 'react';

// Illustrations vectorielles maison (aucune image externe) : style plat, palette FOYER QUEST.

type Draw = () => React.ReactNode;

const INK = '#1D2A6B';
const VIOLET = '#7B61FF';
const TEAL = '#10B9A7';
const GOLD = '#F2B544';
const ROSE = '#F0658A';
const SKY = '#6FA8FF';

const DRAWINGS: Record<string, Draw> = {
  bed: () => (
    <>
      <rect x="14" y="48" width="72" height="26" rx="6" fill={VIOLET} />
      <rect x="14" y="34" width="16" height="40" rx="6" fill={INK} />
      <rect x="27" y="41" width="26" height="14" rx="7" fill="#fff" />
      <rect x="49" y="44" width="37" height="14" rx="7" fill={TEAL} />
      <rect x="16" y="72" width="6" height="10" rx="2" fill={INK} />
      <rect x="78" y="72" width="6" height="10" rx="2" fill={INK} />
    </>
  ),
  dishes: () => (
    <>
      <circle cx="50" cy="58" r="25" fill="#fff" stroke={INK} strokeWidth="3.5" />
      <circle cx="50" cy="58" r="15" fill="none" stroke={SKY} strokeWidth="3" />
      <circle cx="73" cy="30" r="8" fill={TEAL} />
      <circle cx="60" cy="21" r="5" fill={SKY} />
      <circle cx="82" cy="45" r="4" fill={VIOLET} />
    </>
  ),
  table: () => (
    <>
      <circle cx="50" cy="50" r="19" fill="#fff" stroke={INK} strokeWidth="4" />
      <circle cx="50" cy="50" r="10" fill="none" stroke={TEAL} strokeWidth="3" />
      <path d="M22 30v40M17 30v14a5 5 0 0 0 10 0V30M78 30v40M78 30c-7 6-7 18 0 22" stroke={VIOLET} strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </>
  ),
  broom: () => (
    <>
      <rect x="47" y="12" width="6" height="50" rx="3" fill="#C98B4A" transform="rotate(18 50 40)" />
      <path d="M30 58h40l8 26H22z" fill={GOLD} />
      <path d="M36 62l-4 20M50 62v20M64 62l4 20" stroke="#C98B4A" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 84h64" stroke={INK} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  book: () => (
    <>
      <path d="M16 30c12-6 26-6 34 0v44c-8-6-22-6-34 0z" fill={VIOLET} />
      <path d="M84 30c-12-6-26-6-34 0v44c8-6 22-6 34 0z" fill={INK} />
      <path d="M24 42c6-2 12-2 18 0M24 52c6-2 12-2 18 0" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M58 42c6-2 12-2 18 0M58 52c6-2 12-2 18 0" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".7" />
    </>
  ),
  bag: () => (
    <>
      <rect x="26" y="30" width="48" height="52" rx="14" fill={TEAL} />
      <path d="M38 30c0-11 24-11 24 0" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
      <rect x="34" y="52" width="32" height="20" rx="8" fill="#fff" />
      <rect x="44" y="60" width="12" height="4" rx="2" fill={INK} />
      <circle cx="50" cy="42" r="4" fill={GOLD} />
    </>
  ),
  trash: () => (
    <>
      <path d="M30 34h40l-5 48H35z" fill={INK} />
      <rect x="26" y="26" width="48" height="8" rx="4" fill={VIOLET} />
      <rect x="44" y="19" width="12" height="9" rx="3" fill={VIOLET} />
      <path d="M42 48v24M50 48v24M58 48v24" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".75" />
    </>
  ),
  plant: () => (
    <>
      <path d="M36 60h28l-4 24H40z" fill="#E9A93A" />
      <rect x="33" y="54" width="34" height="8" rx="4" fill={GOLD} />
      <path d="M50 54V30" stroke="#0E8F82" strokeWidth="4" strokeLinecap="round" />
      <path d="M50 46c-16 0-22-10-22-18 14 0 22 8 22 18z" fill={TEAL} />
      <path d="M50 38c14 0 22-8 22-18-14 0-22 8-22 18z" fill="#3DD6C6" />
    </>
  ),
  dog: () => (
    <>
      <path d="M26 42c-10 2-12 16-6 22 6-4 8-12 6-22z" fill="#B9814A" />
      <path d="M74 42c10 2 12 16 6 22-6-4-8-12-6-22z" fill="#B9814A" />
      <ellipse cx="50" cy="56" rx="26" ry="24" fill="#E9B872" />
      <circle cx="40" cy="52" r="4" fill={INK} />
      <circle cx="60" cy="52" r="4" fill={INK} />
      <ellipse cx="50" cy="62" rx="6" ry="4" fill={INK} />
      <path d="M42 70c4 4 12 4 16 0" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  cooking: () => (
    <>
      <rect x="24" y="46" width="52" height="34" rx="10" fill={INK} />
      <rect x="20" y="40" width="60" height="10" rx="5" fill={VIOLET} />
      <rect x="44" y="32" width="12" height="9" rx="3" fill={INK} />
      <path d="M34 28c-4-6 4-8 0-14M50 28c-4-6 4-8 0-14M66 28c-4-6 4-8 0-14" stroke={TEAL} strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  phone: () => (
    <>
      <rect x="32" y="16" width="36" height="68" rx="10" fill={INK} />
      <rect x="36" y="22" width="28" height="50" rx="6" fill="#fff" />
      <circle cx="50" cy="78" r="3" fill={VIOLET} />
      <path d="M44 44c4-6 8-6 12 0M42 53c5-8 11-8 16 0" stroke={TEAL} strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  shirt: () => (
    <>
      <path d="M34 24l16 8 16-8 18 12-8 14-8-4v30H32V46l-8 4-8-14z" fill={SKY} />
      <path d="M40 26c4 6 16 6 20 0" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M44 52h12" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  pencil: () => (
    <g transform="rotate(45 50 50)">
      <rect x="44" y="18" width="12" height="52" fill={GOLD} />
      <path d="M44 70h12l-6 14z" fill={INK} />
      <rect x="44" y="18" width="12" height="9" rx="3" fill={ROSE} />
    </g>
  ),
  bike: () => (
    <>
      <circle cx="30" cy="62" r="14" fill="none" stroke={INK} strokeWidth="4" />
      <circle cx="70" cy="62" r="14" fill="none" stroke={INK} strokeWidth="4" />
      <path d="M30 62l14-24h20L54 62H30zm34-24l6 24" stroke={TEAL} strokeWidth="4" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M40 34h10M62 34h10" stroke={INK} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  music: () => (
    <>
      <path d="M40 66V30l30-8v36" stroke={INK} strokeWidth="5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="32" cy="68" r="10" fill={VIOLET} />
      <circle cx="62" cy="60" r="10" fill={TEAL} />
    </>
  ),
  icecream: () => (
    <>
      <path d="M36 50h28l-14 36z" fill="#E9B872" />
      <circle cx="50" cy="40" r="18" fill={ROSE} />
      <circle cx="38" cy="46" r="10" fill={VIOLET} />
      <circle cx="62" cy="46" r="10" fill={SKY} />
      <circle cx="50" cy="21" r="5" fill={GOLD} />
    </>
  ),
  gamepad: () => (
    <>
      <rect x="16" y="36" width="68" height="34" rx="16" fill={INK} />
      <path d="M34 47v12M28 53h12" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <circle cx="62" cy="49" r="4" fill={GOLD} />
      <circle cx="71" cy="57" r="4" fill={TEAL} />
      <circle cx="54" cy="57" r="4" fill={ROSE} />
    </>
  ),
  movie: () => (
    <>
      <rect x="20" y="42" width="60" height="36" rx="6" fill={INK} />
      <path d="M20 42l60-12 2 10-60 12z" fill={GOLD} />
      <path d="M30 40l8 8M44 37l8 8M58 34l8 8" stroke={INK} strokeWidth="4" />
      <path d="M44 52v14l14-7z" fill="#fff" />
    </>
  ),
  coin: () => (
    <>
      <circle cx="50" cy="50" r="28" fill={GOLD} />
      <circle cx="50" cy="50" r="21" fill="#FFD98A" />
      <path d="M50 34l4.5 9.5 10.5 1.5-7.6 7.4 1.8 10.6-9.2-4.9-9.2 4.9 1.8-10.6-7.6-7.4 10.5-1.5z" fill="#E9A93A" />
    </>
  ),
  moon: () => (
    <>
      <path d="M62 20a30 30 0 1 0 16 54A34 34 0 0 1 62 20z" fill="#FFD98A" />
      <circle cx="34" cy="28" r="3" fill={VIOLET} />
      <circle cx="76" cy="32" r="4" fill={TEAL} />
      <circle cx="24" cy="52" r="2.5" fill={GOLD} />
    </>
  ),
  pizza: () => (
    <>
      <path d="M50 86L18 30c20-12 44-12 64 0z" fill={GOLD} />
      <path d="M50 80L26 36c16-8 32-8 48 0z" fill="#FFD98A" />
      <circle cx="44" cy="46" r="5" fill="#E5484D" />
      <circle cx="58" cy="52" r="5" fill="#E5484D" />
      <circle cx="50" cy="63" r="4" fill={TEAL} />
    </>
  ),
  gift: () => (
    <>
      <path d="M50 34c-6-14-22-12-18-2 2 4 10 2 18 2zm0 0c6-14 22-12 18-2-2 4-10 2-18 2z" fill={GOLD} />
      <rect x="22" y="44" width="56" height="36" rx="6" fill={VIOLET} />
      <rect x="18" y="34" width="64" height="14" rx="5" fill={INK} />
      <rect x="45" y="34" width="10" height="46" fill={GOLD} />
    </>
  ),
  breakfast: () => (
    <>
      <path d="M68 46h6a10 10 0 0 1 0 20h-6" stroke={INK} strokeWidth="4" fill="none" />
      <path d="M26 40h42v20a20 20 0 0 1-20 20h-2a20 20 0 0 1-20-20z" fill="#fff" stroke={INK} strokeWidth="4" />
      <path d="M38 30c-3-5 3-7 0-12M52 30c-3-5 3-7 0-12" stroke="#E9A93A" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  park: () => (
    <>
      <rect x="45" y="56" width="10" height="28" rx="3" fill="#B9814A" />
      <circle cx="50" cy="40" r="22" fill={TEAL} />
      <circle cx="34" cy="48" r="14" fill="#3DD6C6" />
      <circle cx="66" cy="48" r="14" fill="#0E8F82" />
    </>
  ),
  ticket: () => (
    <>
      <path d="M18 36h64v10a6 6 0 0 0 0 12v10H18V58a6 6 0 0 0 0-12z" fill={GOLD} />
      <path d="M60 38v28" stroke="#fff" strokeWidth="3" strokeDasharray="4 4" />
      <path d="M30 48h20M30 57h14" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  star: () => <path d="M50 16l10 22 24 3-18 16 5 24-21-12-21 12 5-24-18-16 24-3z" fill={GOLD} />,
  bell: () => (
    <>
      <path d="M50 16a6 6 0 0 1 6 6v2a22 22 0 0 1 16 21v14l8 12H20l8-12V45a22 22 0 0 1 16-21v-2a6 6 0 0 1 6-6z" fill={VIOLET} />
      <path d="M40 76a10 10 0 0 0 20 0z" fill={INK} />
      <circle cx="72" cy="28" r="9" fill={ROSE} />
    </>
  ),
  key: () => (
    <>
      <circle cx="34" cy="50" r="16" fill="none" stroke={GOLD} strokeWidth="8" />
      <path d="M48 50h36M70 50v12M82 50v9" stroke={GOLD} strokeWidth="8" strokeLinecap="round" fill="none" />
    </>
  ),
  trophy: () => (
    <>
      <path d="M32 28H20a12 12 0 0 0 14 14M68 28h12a12 12 0 0 1-14 14" stroke={GOLD} strokeWidth="5" fill="none" />
      <path d="M32 22h36v20a18 18 0 0 1-36 0z" fill={GOLD} />
      <rect x="45" y="58" width="10" height="12" fill="#E9A93A" />
      <rect x="34" y="70" width="32" height="10" rx="4" fill={INK} />
    </>
  ),
  crown: () => (
    <>
      <path d="M18 70l-4-34 18 14 18-26 18 26 18-14-4 34z" fill={GOLD} />
      <rect x="18" y="70" width="64" height="10" rx="4" fill="#E9A93A" />
      <circle cx="50" cy="36" r="5" fill={VIOLET} />
      <circle cx="22" cy="46" r="4" fill={TEAL} />
      <circle cx="78" cy="46" r="4" fill={ROSE} />
    </>
  ),
  rocket: () => (
    <>
      <path d="M36 52l-12 14h14zM64 52l12 14H62z" fill={VIOLET} />
      <path d="M42 64l8 20 8-20z" fill={GOLD} />
      <path d="M50 14c14 12 18 30 14 50H36C32 44 36 26 50 14z" fill="#fff" stroke={INK} strokeWidth="4" />
      <circle cx="50" cy="38" r="8" fill={SKY} />
    </>
  ),
  medal: () => (
    <>
      <path d="M36 16l10 26h8l10-26" stroke={VIOLET} strokeWidth="8" fill="none" />
      <circle cx="50" cy="60" r="22" fill={GOLD} />
      <path d="M50 46l4 9 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1z" fill="#fff" />
    </>
  ),
  flame: () => (
    <>
      <path d="M50 14c16 18 24 30 24 44a24 24 0 0 1-48 0c0-10 6-16 10-24 4 8 8 8 8 8 0-10 2-18 6-28z" fill={ROSE} />
      <path d="M50 52c8 8 12 14 12 20a12 12 0 0 1-24 0c0-6 6-12 12-20z" fill={GOLD} />
    </>
  ),
  clock: () => (
    <>
      <circle cx="50" cy="52" r="28" fill="#fff" stroke={INK} strokeWidth="5" />
      <path d="M50 36v16l10 8" stroke={VIOLET} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  compass: () => (
    <>
      <circle cx="50" cy="50" r="30" fill="#fff" stroke={INK} strokeWidth="5" />
      <path d="M66 34L57 57 34 66l9-23z" fill={ROSE} />
      <path d="M34 66l9-23 23-9-9 23z" fill={INK} />
    </>
  ),
  bolt: () => <path d="M58 12L26 56h20l-6 32 34-46H54z" fill={GOLD} />,
  heart: () => <path d="M50 82S20 62 20 40a16 16 0 0 1 30-8 16 16 0 0 1 30 8c0 22-30 42-30 42z" fill={ROSE} />,
  house: () => (
    <>
      <path d="M18 50l32-28 32 28v32H18z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M10 52l40-36 40 36" stroke={VIOLET} strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="42" y="56" width="16" height="26" rx="4" fill={GOLD} />
    </>
  ),
  flag: () => (
    <>
      <rect x="26" y="14" width="6" height="74" rx="3" fill={INK} />
      <path d="M32 20c14-8 26 6 42-2v32c-16 8-28-6-42 2z" fill={TEAL} />
      <path d="M52 26l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#fff" />
    </>
  ),
  chart: () => (
    <>
      <rect x="20" y="60" width="14" height="22" rx="4" fill={SKY} />
      <rect x="43" y="44" width="14" height="38" rx="4" fill={VIOLET} />
      <rect x="66" y="26" width="14" height="56" rx="4" fill={TEAL} />
      <path d="M24 44l18-12 14 4 20-22" stroke={GOLD} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M68 12h10v10" stroke={GOLD} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  people: () => (
    <>
      <circle cx="30" cy="38" r="12" fill={VIOLET} />
      <path d="M10 80c0-14 9-24 20-24s20 10 20 24z" fill={VIOLET} />
      <circle cx="70" cy="38" r="12" fill={TEAL} />
      <path d="M50 80c0-14 9-24 20-24s20 10 20 24z" fill={TEAL} />
      <circle cx="50" cy="52" r="10" fill={GOLD} />
      <path d="M34 88c0-10 7-18 16-18s16 8 16 18z" fill={GOLD} />
    </>
  ),
};

const TONES = {
  violet: { bg: '#F0ECFF', accent: '#7B61FF' },
  teal: { bg: '#E2F8F5', accent: '#10B9A7' },
  gold: { bg: '#FFF4DC', accent: '#E9A93A' },
  blue: { bg: '#E9ECFB', accent: '#1D2A6B' },
  rose: { bg: '#FFE9EF', accent: '#F0658A' },
  sky: { bg: '#E8F1FF', accent: '#6FA8FF' },
};

const TONE_BY_NAME: Record<string, keyof typeof TONES> = {
  bed: 'violet', dishes: 'sky', table: 'teal', broom: 'gold', book: 'violet', bag: 'teal', trash: 'blue', plant: 'teal', dog: 'gold',
  cooking: 'rose', phone: 'sky', shirt: 'sky', pencil: 'gold', bike: 'teal', music: 'violet', icecream: 'rose', gamepad: 'blue',
  movie: 'gold', coin: 'gold', moon: 'violet', pizza: 'gold', gift: 'violet', breakfast: 'rose', park: 'teal', ticket: 'gold',
  star: 'gold', trophy: 'gold', crown: 'gold', rocket: 'sky', medal: 'gold', flame: 'rose', clock: 'sky', compass: 'teal',
  bolt: 'gold', heart: 'rose', house: 'violet', flag: 'teal', chart: 'sky', people: 'violet', bell: 'violet', key: 'gold',
};

export function Illustration({ name, size = 96, className = '', bare = false }: { name: string; size?: number; className?: string; bare?: boolean }) {
  const draw = DRAWINGS[name] ?? DRAWINGS.star;
  if (bare) {
    return (
      <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden="true">
        {draw()}
      </svg>
    );
  }
  const tone = TONES[TONE_BY_NAME[name] ?? 'violet'];
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
      <rect x="4" y="4" width="112" height="112" rx="36" fill={tone.bg} />
      <circle cx="96" cy="24" r="9" fill={tone.accent} opacity="0.16" />
      <circle cx="22" cy="98" r="6" fill={tone.accent} opacity="0.14" />
      <g transform="translate(10 10)">{draw()}</g>
    </svg>
  );
}

export const MISSION_ILLUSTRATIONS: { id: string; label: string }[] = [
  { id: 'bed', label: 'Chambre' },
  { id: 'dishes', label: 'Vaisselle' },
  { id: 'table', label: 'Table' },
  { id: 'broom', label: 'Balai' },
  { id: 'book', label: 'Devoirs' },
  { id: 'bag', label: 'Sac' },
  { id: 'trash', label: 'Poubelles' },
  { id: 'plant', label: 'Plantes' },
  { id: 'dog', label: 'Animal' },
  { id: 'cooking', label: 'Cuisine' },
  { id: 'phone', label: 'Téléphone' },
  { id: 'shirt', label: 'Linge' },
  { id: 'pencil', label: 'Cahier' },
  { id: 'bike', label: 'Vélo' },
  { id: 'music', label: 'Musique' },
  { id: 'star', label: 'Autre' },
];

export const REWARD_ILLUSTRATIONS: { id: string; label: string }[] = [
  { id: 'gift', label: 'Cadeau' },
  { id: 'icecream', label: 'Glace' },
  { id: 'gamepad', label: 'Jeu vidéo' },
  { id: 'movie', label: 'Cinéma' },
  { id: 'park', label: 'Sortie' },
  { id: 'coin', label: 'Argent' },
  { id: 'moon', label: 'Soirée' },
  { id: 'pizza', label: 'Repas' },
  { id: 'breakfast', label: 'Petit-déjeuner' },
  { id: 'ticket', label: 'Activité' },
  { id: 'book', label: 'Livre' },
  { id: 'heart', label: 'Câlin' },
  { id: 'crown', label: 'Privilège' },
  { id: 'star', label: 'Surprise' },
];

export function IllustrationPicker({ options, value, onChange }: { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-8">
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          title={opt.label}
          className={`flex flex-col items-center gap-1 rounded-2xl border p-2 transition ${value === opt.id ? 'border-[var(--violet)] bg-[var(--violet-soft)] ring-2 ring-[var(--violet)]/30' : 'border-[var(--line)] hover:border-[#cfd4e6]'}`}
        >
          <Illustration name={opt.id} size={44} />
          <span className="w-full truncate text-center text-[11px] font-medium text-[var(--ink-soft)]">{opt.label}</span>
        </button>
      ))}
    </div>
  );
}

export function LogoMark({ size = 96, animated = false, className = '' }: { size?: number; animated?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={className} role="img" aria-label="FOYER QUEST">
      <defs>
        <linearGradient id="fq-logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1D2A6B" />
          <stop offset="1" stopColor="#7B61FF" />
        </linearGradient>
      </defs>
      <path className={animated ? 'fq-logo-shield' : ''} d="M60 8l44 16v36c0 28-20 46-44 54C36 106 16 88 16 60V24z" fill="url(#fq-logo-grad)" />
      <path className={animated ? 'fq-logo-roof' : ''} d="M34 60l26-22 26 22" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path className={animated ? 'fq-logo-star' : ''} d="M60 58l5.6 11.2 12.4 1.8-9 8.7 2.1 12.4L60 86.5l-11.1 5.6 2.1-12.4-9-8.7 12.4-1.8z" fill="#FFD470" />
    </svg>
  );
}

export function Logo({ size = 44, wordmark = true, className = '', dark = false }: { size?: number; wordmark?: boolean; className?: string; dark?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <LogoMark size={size} />
      {wordmark && (
        <span className={`text-lg font-extrabold tracking-tight ${dark ? 'text-white' : 'text-[var(--blue)]'}`}>
          FOYER <span className="text-[var(--violet)]">QUEST</span>
        </span>
      )}
    </span>
  );
}
