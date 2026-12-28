'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles, Star } from 'lucide-react';
import { Illustration, LogoMark } from './illustrations';
import { AvatarView } from './avatar';
import { Button } from './ui';
import type { AvatarConfig } from '@/lib/types';

const SPARKLES = [
  { top: '14%', left: '16%', size: 22, delay: '0s' },
  { top: '22%', left: '80%', size: 16, delay: '0.6s' },
  { top: '70%', left: '12%', size: 14, delay: '1.1s' },
  { top: '74%', left: '84%', size: 24, delay: '0.3s' },
  { top: '46%', left: '90%', size: 12, delay: '1.5s' },
  { top: '40%', left: '8%', size: 18, delay: '0.9s' },
];

export function IntroScreen({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const t1 = setTimeout(() => setLeaving(true), 3700);
    const t2 = setTimeout(() => done.current(), 4400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const letters = (word: string, start: number, className = '') =>
    word.split('').map((ch, i) => (
      <span key={`${word}-${i}`} className={`fq-logo-letter ${className}`} style={{ animationDelay: `${start + i * 0.06}s` }}>
        {ch}
      </span>
    ));

  return (
    <div className={`fq-intro-bg fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden transition-opacity duration-700 ${leaving ? 'opacity-0' : 'opacity-100'}`}>
      {SPARKLES.map((s, i) => (
        <svg key={i} className="fq-twinkle absolute" style={{ top: s.top, left: s.left, animationDelay: s.delay }} width={s.size} height={s.size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" fill={i % 2 === 0 ? '#F2B544' : '#7B61FF'} />
        </svg>
      ))}
      <div className="relative">
        <span className="fq-logo-ring absolute -inset-6 rounded-full border-2 border-[var(--violet)]/25" />
        <LogoMark size={176} animated />
      </div>
      <h1 className="mt-8 text-4xl font-extrabold tracking-tight text-[var(--blue)] sm:text-6xl" aria-label="FOYER QUEST">
        {letters('FOYER', 1.7)}
        <span className="inline-block w-3 sm:w-4" />
        {letters('QUEST', 2.05, 'text-[var(--violet)]')}
      </h1>
      <p className="fq-logo-letter mt-4 text-base text-[var(--ink-soft)] sm:text-lg" style={{ animationDelay: '2.6s' }}>
        L’aventure du foyer commence ici
      </p>
      <button onClick={() => done.current()} className="absolute bottom-8 text-sm font-semibold text-[var(--ink-faint)] transition hover:text-[var(--ink)]">
        Passer
      </button>
    </div>
  );
}

const SLIDES = [
  {
    illustration: 'flag',
    eyebrow: 'Missions',
    title: 'Transforme les tâches en aventures',
    text: 'Chaque mission du foyer devient un défi à relever : ranger sa chambre, mettre la table, aider à la cuisine…',
  },
  {
    illustration: 'chart',
    eyebrow: 'Progression',
    title: 'Gagne des XP et monte de niveau',
    text: 'Chaque mission validée rapporte des XP. Ton personnage évolue, débloque des badges et progresse à son rythme.',
  },
  {
    illustration: 'gift',
    eyebrow: 'Récompenses',
    title: 'Débloque des privilèges et des surprises',
    text: 'Échange tes XP contre des récompenses choisies par la famille : sortie au parc, soirée cinéma, glace…',
  },
  {
    illustration: 'people',
    eyebrow: 'Famille',
    title: 'Partage une aventure avec ton foyer',
    text: 'Parents, enfants et éducateurs avancent ensemble dans un espace privé, sur un même appareil.',
  },
];

const DEMO_FACES: AvatarConfig[] = [
  { skin: 1, hair: 2, hairColor: 2, eyes: 0, mouth: 1, extra: 0, bg: 1 },
  { skin: 0, hair: 4, hairColor: 4, eyes: 1, mouth: 2, extra: 0, bg: 4 },
  { skin: 2, hair: 3, hairColor: 0, eyes: 2, mouth: 0, extra: 1, bg: 2 },
  { skin: 1, hair: 4, hairColor: 3, eyes: 0, mouth: 1, extra: 0, bg: 0 },
  { skin: 3, hair: 1, hairColor: 1, eyes: 1, mouth: 1, extra: 1, bg: 3 },
];

function SlideVisual({ index }: { index: number }) {
  return (
    <div className="relative mx-auto flex h-60 w-60 items-center justify-center sm:h-72 sm:w-72">
      <div className="absolute inset-6 rounded-full bg-white/80 blur-2xl" />
      <Illustration name={SLIDES[index].illustration} size={220} className="fq-float relative" />
      {index === 0 && (
        <>
          <span className="fq-float-slow absolute -top-1 right-0 flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold shadow-lg">
            <Star className="h-4 w-4 fill-[var(--gold)] text-[var(--gold)]" /> +40 XP
          </span>
          <span className="fq-float absolute bottom-2 left-0 rounded-full bg-white px-3.5 py-2 text-sm font-semibold shadow-lg">Ranger ma chambre</span>
        </>
      )}
      {index === 1 && (
        <>
          <span className="fq-float-slow absolute -top-1 left-0 rounded-full bg-[var(--blue)] px-4 py-2 text-sm font-bold text-white shadow-lg">Niveau 8</span>
          <span className="fq-float absolute right-0 bottom-2 flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-semibold shadow-lg">
            <span className="h-2.5 w-20 overflow-hidden rounded-full bg-[var(--muted)]">
              <span className="block h-full w-2/3 rounded-full bg-gradient-to-r from-[var(--violet)] to-[var(--teal)]" />
            </span>
            120 / 180
          </span>
        </>
      )}
      {index === 2 && (
        <>
          <span className="fq-float-slow absolute -top-1 right-0 rounded-full bg-white px-3.5 py-2 text-sm font-bold shadow-lg">Soirée cinéma</span>
          <span className="fq-float absolute bottom-2 left-0 flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#ffd470] to-[#e9a93a] px-3.5 py-2 text-sm font-bold text-[#3d2a00] shadow-lg">
            <Sparkles className="h-4 w-4" /> Glace au chocolat
          </span>
        </>
      )}
      {index === 3 && (
        <div className="fq-float absolute -bottom-2 flex -space-x-3">
          {DEMO_FACES.map((face, i) => (
            <AvatarView key={i} config={face} size={54} ring />
          ))}
        </div>
      )}
    </div>
  );
}

export function OnboardingScreen({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;

  return (
    <div className="fq-intro-bg flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl text-center">
        <div key={`visual-${index}`} style={{ animation: 'fq-pop .5s cubic-bezier(.2,.9,.3,1.1) both' }}>
          <SlideVisual index={index} />
        </div>
        <div key={`text-${index}`} className="fq-page mt-6">
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--violet)] uppercase">{slide.eyebrow}</p>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{slide.title}</h1>
          <p className="mx-auto mt-4 max-w-md text-[var(--ink-soft)] sm:text-lg">{slide.text}</p>
        </div>
        <div className="mt-8 flex items-center justify-center gap-2">
          {SLIDES.map((_, i) => (
            <button key={i} onClick={() => setIndex(i)} aria-label={`Diapositive ${i + 1}`} className={`h-2.5 rounded-full transition-all ${i === index ? 'w-8 bg-[var(--violet)]' : 'w-2.5 bg-[#d9dcea]'}`} />
          ))}
        </div>
        <div className="mt-8 flex items-center justify-center gap-3">
          {!last && (
            <Button variant="ghost" onClick={onDone}>
              Passer
            </Button>
          )}
          <Button variant={last ? 'violet' : 'primary'} size="lg" iconRight={<ArrowRight className="h-5 w-5" />} onClick={() => (last ? onDone() : setIndex(index + 1))}>
            {last ? 'Commencer l’aventure' : 'Suivant'}
          </Button>
        </div>
      </div>
    </div>
  );
}
