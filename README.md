# Foyer Quest

Gestion des tâches familiales gamifiée : missions, XP, badges, boutique de récompenses.
Next.js (App Router), Firebase Authentication et Cloud Firestore.

## Mise en route

1. Console Firebase : activer **Authentication > E-mail/Mot de passe** et créer une base **Firestore**.
2. Publier les règles : `npx firebase-tools login` puis `npx firebase-tools deploy --only firestore:rules`.
3. `npm install` puis `npm run dev`. Mise en ligne : voir `DEMARRAGE.md`.

Un parent crée le foyer, puis partage les codes visibles dans les espaces (parent) aux autres membres.

## Données

- `users/{uid}` : rôle et foyer, non modifiables après création.
- `families/{familyId}` : état du foyer (un seul document, limite de 1 Mio).
- `invites/{code}` : codes d’invitation.

## Limites actuelles

- Les enfants ne peuvent pas écrire les données du foyer : leurs actions (réserver, terminer, acheter, rejoindre) attendent qu’un parent ouvre l’application. Leurs autres réglages (avatar, notifications lues) ne sont pas conservés.
- Les éducateurs ont le droit d’écriture ; leurs permissions ne sont vérifiées que dans l’interface.
- Deux modifications simultanées : la dernière écriture l’emporte.
- Les accès créés depuis l’application (enfant, éducateur avec mot de passe temporaire) ne créent pas de compte Firebase : utiliser les codes.
- Un seul foyer synchronisé par compte.

## Notifications push

Indisponibles : elles exigent un serveur. Les notifications dans l’application fonctionnent.
