import FoyerQuestPage from './client';

// Pages générées à la compilation pour l’hébergement statique.
export function generateStaticParams() {
  const parent = ['enfants', 'missions', 'calendrier', 'recompenses', 'badges', 'salons', 'espaces', 'educateurs', 'notifications', 'parametres'];
  const child = ['missions', 'personnage', 'boutique', 'classement', 'notifications'];
  return [[], ['parent'], ['enfant'], ...parent.map((p) => ['parent', p]), ...child.map((p) => ['enfant', p])].map((section) => ({ section }));
}

export default function Page() {
  return <FoyerQuestPage />;
}
