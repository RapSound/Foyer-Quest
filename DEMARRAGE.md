# Mise en ligne (depuis un ordinateur, sans terminal : GitHub + Firebase)

1. **Firebase** (console.firebase.google.com, projet foyer-quest)
   - Authentication > Mode de connexion : activer E-mail/Mot de passe.
   - Firestore Database > Créer une base, en mode production.
   - Firestore > Règles : remplacer tout par le contenu de `firestore.rules`, puis Publier.
2. **GitHub** : créer un dépôt **public** (requis par GitHub Pages en offre gratuite). Settings > Pages > Source : **GitHub Actions**.
3. **Envoi** : décompresser l’archive, « uploading an existing file », glisser le contenu du dossier. Si `.github/workflows/deploy.yml` manque (dossier caché), le créer avec Add file > Create new file.
4. **Publication** : onglet Actions, attendre le résultat vert. L’adresse du site s’affiche dans Settings > Pages.
5. **Test** : créer un foyer, puis rejoindre avec le code enfant en navigation privée.

## Comptes
- Chaque utilisateur peut supprimer son compte (Paramètres, ou « Mon compte » côté enfant). Si c’est le fondateur, tout le foyer est supprimé.
- Suppression manuelle : supprimer le document `users/{uid}` dans Firestore (supprimer seulement l’entrée dans Authentication ne suffit pas).
- Publier `firestore.rules` en même temps que le site.

## À faire plus tard : animations 3D
Retirées pour le moment. À leur retour : uniquement quand la situation le demande (tâche réalisée, cadeau obtenu, palier atteint, badge débloqué), jamais sur un simple bouton d’affichage, et en superposition si possible.

## Animations 2D
`src/components/anim2d.tsx` : superposition prête pour mission réservée (branchée), palier, récompense et badge (à brancher).
