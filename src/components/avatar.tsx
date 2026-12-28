'use client';

import React, { useId } from 'react';
import type { AvatarConfig } from '@/lib/types';
import { toast } from '@/lib/events';

export const SKINS = ['#FDE3CF', '#F7C9A8', '#E2A77C', '#B97A52', '#8A5636'];
export const HAIR_COLORS = ['#1F1B24', '#4A2E1F', '#7A4A2B', '#E8B95A', '#B5522E', '#C9CED8'];
export const AVATAR_BGS = ['#1D2A6B', '#7B61FF', '#F2B544', '#F0658A', '#10B9A7', '#6FA8FF'];
export const HAIR_STYLES = ['Court', 'Chignon', 'Raie', 'Boucles', 'Long', 'Carré'];
export const EYE_STYLES = ['Ronds', 'Sourire', 'Grands'];
export const MOUTH_STYLES = ['Sourire', 'Ouvert', 'Dents'];
export const EXTRA_STYLES = ['Aucun', 'Lunettes', 'Couronne', 'Casquette', 'Casque', 'Taches'];

const INK = '#1D2A6B';

export const DEFAULT_AVATAR: AvatarConfig = { skin: 1, hair: 0, hairColor: 1, eyes: 0, mouth: 1, extra: 0, bg: 1 };

export function randomAvatar(): AvatarConfig {
  const pick = (n: number) => Math.floor(Math.random() * n);
  return { skin: pick(SKINS.length), hair: pick(HAIR_STYLES.length), hairColor: pick(HAIR_COLORS.length), eyes: pick(EYE_STYLES.length), mouth: pick(MOUTH_STYLES.length), extra: pick(4), bg: pick(AVATAR_BGS.length) };
}

export function AvatarView({ config, size = 64, className = '', ring }: { config: AvatarConfig; size?: number; className?: string; ring?: boolean }) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const clipId = `fq-avatar-${rawId}`;
  const skin = SKINS[config.skin] ?? SKINS[1];
  const hair = HAIR_COLORS[config.hairColor] ?? HAIR_COLORS[1];
  const bg = AVATAR_BGS[config.bg] ?? AVATAR_BGS[1];
  if (config.photo?.startsWith('data:image/jpeg;base64,')) {
    return <img src={config.photo} alt="Avatar" width={size} height={size} style={{ width: size, height: size }}
      className={`rounded-full object-cover ${ring ? 'ring-4 ring-white shadow-md' : ''} ${className}`} />;
  }
  const cap = <path d="M26 45c0-17 10-24 24-24s24 7 24 24c-5-9-12-12-24-12s-19 3-24 12z" fill={hair} />;

  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`${ring ? 'rounded-full ring-4 ring-white shadow-md' : ''} ${className}`} role="img" aria-label="Avatar">
      <defs>
        <clipPath id={clipId}>
          <circle cx="50" cy="50" r="50" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <circle cx="50" cy="50" r="50" fill={bg} />
        <circle cx="80" cy="20" r="22" fill="#fff" opacity="0.12" />
        <path d="M16 102c0-19 14-31 34-31s34 12 34 31z" fill="#fff" />
        <path d="M40 72c3 5 17 5 20 0l-3-6H43z" fill={skin} />
        <rect x="42" y="60" width="16" height="18" rx="7" fill={skin} />

        {config.hair === 4 && <path d="M22 48c0-21 11-31 28-31s28 10 28 31v36H22z" fill={hair} />}
        {config.hair === 5 && <path d="M22 48c0-21 11-31 28-31s28 10 28 31v15c0 5-5 7-8 4H30c-3 3-8 1-8-4z" fill={hair} />}

        <circle cx="26" cy="50" r="4.5" fill={skin} />
        <circle cx="74" cy="50" r="4.5" fill={skin} />
        <circle cx="50" cy="48" r="24" fill={skin} />

        {config.hair === 0 && cap}
        {config.hair === 1 && (
          <>
            <circle cx="50" cy="17" r="9.5" fill={hair} />
            {cap}
          </>
        )}
        {config.hair === 2 && <path d="M25 47c-1-19 11-28 25-28s26 9 25 28c-3-10-9-15-17-16-6 7-18 10-33 16z" fill={hair} />}
        {config.hair === 3 && (
          <>
            <circle cx="30" cy="33" r="9" fill={hair} />
            <circle cx="40" cy="24" r="10" fill={hair} />
            <circle cx="52" cy="22" r="10" fill={hair} />
            <circle cx="63" cy="26" r="9" fill={hair} />
            <circle cx="71" cy="35" r="8" fill={hair} />
            <circle cx="27" cy="43" r="7" fill={hair} />
            <circle cx="73" cy="44" r="7" fill={hair} />
          </>
        )}
        {(config.hair === 4 || config.hair === 5) && cap}

        {config.eyes === 0 && (
          <>
            <circle cx="41" cy="50" r="3.2" fill={INK} />
            <circle cx="59" cy="50" r="3.2" fill={INK} />
          </>
        )}
        {config.eyes === 1 && <path d="M36 51c2.5-4.5 7.5-4.5 10 0M54 51c2.5-4.5 7.5-4.5 10 0" stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />}
        {config.eyes === 2 && (
          <>
            <circle cx="41" cy="50" r="4.6" fill={INK} />
            <circle cx="59" cy="50" r="4.6" fill={INK} />
            <circle cx="42.5" cy="48.5" r="1.5" fill="#fff" />
            <circle cx="60.5" cy="48.5" r="1.5" fill="#fff" />
            <path d="M35 45l-3-3M65 45l3-3" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {config.mouth === 0 && <path d="M42 61c4 5 12 5 16 0" stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />}
        {config.mouth === 1 && <path d="M41 59h18a9 9 0 0 1-18 0z" fill="#B23A48" />}
        {config.mouth === 2 && <rect x="40" y="58" width="20" height="8" rx="4" fill="#fff" stroke={INK} strokeWidth="2" />}

        {config.extra === 1 && (
          <g stroke={INK} strokeWidth="2.4" fill="none">
            <circle cx="41" cy="50" r="7.5" />
            <circle cx="59" cy="50" r="7.5" />
            <path d="M48.5 50h3" />
          </g>
        )}
        {config.extra === 2 && <path d="M33 26l3-15 14 9 14-9 3 15z" fill="#F2B544" stroke="#E9A93A" strokeWidth="2" strokeLinejoin="round" />}
        {config.extra === 3 && (
          <>
            <path d="M25 41c0-15 10-24 25-24s25 9 25 24z" fill="#E5484D" />
            <rect x="22" y="38" width="62" height="7" rx="3.5" fill="#C22D32" />
          </>
        )}
        {config.extra === 4 && (
          <>
            <path d="M24 52a26 26 0 0 1 52 0" stroke="#141B3C" strokeWidth="5" fill="none" />
            <rect x="17" y="44" width="10" height="18" rx="5" fill="#7B61FF" />
            <rect x="73" y="44" width="10" height="18" rx="5" fill="#7B61FF" />
          </>
        )}
        {config.extra === 5 && (
          <g fill="#C98B5E">
            <circle cx="36" cy="57" r="1.3" />
            <circle cx="40" cy="59" r="1.3" />
            <circle cx="34" cy="61" r="1.3" />
            <circle cx="64" cy="57" r="1.3" />
            <circle cx="60" cy="59" r="1.3" />
            <circle cx="66" cy="61" r="1.3" />
          </g>
        )}
      </g>
    </svg>
  );
}

/** Recadre au centre et réduit à 160 px : Firestore limite la taille du document. */
async function toPhoto(file: File) {
  // <img> lit plus de formats que createImageBitmap (HEIC sur iPhone) et respecte l’orientation.
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  await image.decode().finally(() => URL.revokeObjectURL(url));
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  canvas.getContext('2d')!.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 160, 160);
  return canvas.toDataURL('image/jpeg', 0.75);
}

export function AvatarPicker({ value, onChange }: { value: AvatarConfig; onChange: (next: AvatarConfig) => void }) {
  const set = (patch: Partial<AvatarConfig>) => onChange({ ...value, ...patch });
  const swatches = (colors: string[], current: number, onPick: (i: number) => void) => (
    <div className="flex flex-wrap gap-2">
      {colors.map((c, i) => (
        <button
          key={c}
          type="button"
          onClick={() => onPick(i)}
          aria-label={`Choix ${i + 1}`}
          className={`h-9 w-9 rounded-full border-2 transition ${current === i ? 'scale-110 border-[var(--violet)] ring-4 ring-[var(--violet)]/20' : 'border-white shadow-sm'}`}
          style={{ background: c }}
        />
      ))}
    </div>
  );
  const chips = (labels: string[], current: number, onPick: (i: number) => void) => (
    <div className="flex flex-wrap gap-2">
      {labels.map((label, i) => (
        <button
          key={label}
          type="button"
          onClick={() => onPick(i)}
          className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${current === i ? 'border-[var(--violet)] bg-[var(--violet-soft)] text-[#5a3fd6]' : 'border-[var(--line)] bg-white text-[var(--ink-soft)] hover:border-[#cfd4e6]'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
  const row = (label: string, content: React.ReactNode) => (
    <div className="grid gap-2 sm:grid-cols-[110px_1fr] sm:items-center">
      <span className="text-sm font-semibold text-[var(--ink-soft)]">{label}</span>
      {content}
    </div>
  );

  return (
    <div className="grid gap-6 sm:grid-cols-[150px_1fr]">
      <div className="flex flex-col items-center gap-3">
        <AvatarView config={value} size={132} className="fq-float" />
        <button type="button" onClick={() => onChange(randomAvatar())} className="text-sm font-semibold text-[var(--violet)] hover:underline">
          Au hasard
        </button>
        <label className="cursor-pointer text-sm font-semibold text-[var(--violet)] hover:underline">
          Importer une image
          <input type="file" accept="image/*" className="sr-only"
            onChange={(e) => {
              const input = e.currentTarget;
              const file = input.files?.[0];
              if (file) toPhoto(file).then((photo) => set({ photo })).catch(() => toast.error('Image illisible', 'Choisis un fichier JPEG ou PNG.'));
              input.value = '';
            }} />
        </label>
        {value.photo && (
          <button type="button" onClick={() => set({ photo: undefined })} className="text-sm underline">Retirer l’image</button>
        )}
      </div>
      <div className="space-y-4" hidden={!!value.photo}>
        {row('Peau', swatches(SKINS, value.skin, (i) => set({ skin: i })))}
        {row('Cheveux', chips(HAIR_STYLES, value.hair, (i) => set({ hair: i })))}
        {row('Couleur', swatches(HAIR_COLORS, value.hairColor, (i) => set({ hairColor: i })))}
        {row('Yeux', chips(EYE_STYLES, value.eyes, (i) => set({ eyes: i })))}
        {row('Sourire', chips(MOUTH_STYLES, value.mouth, (i) => set({ mouth: i })))}
        {row('Accessoire', chips(EXTRA_STYLES, value.extra, (i) => set({ extra: i })))}
        {row('Fond', swatches(AVATAR_BGS, value.bg, (i) => set({ bg: i })))}
      </div>
    </div>
  );
}
