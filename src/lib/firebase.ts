import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Configuration Web publique : la sécurité repose sur firestore.rules.
const app = getApps()[0] ?? initializeApp({
  apiKey: 'AIzaSyC_BOQAreaLBWyl8KqQF52SqBAgW0AHmJA',
  authDomain: 'foyer-quest.firebaseapp.com',
  projectId: 'foyer-quest',
  storageBucket: 'foyer-quest.firebasestorage.app',
  messagingSenderId: '202956796933',
  appId: '1:202956796933:web:548f69cfbf25be6b26586c',
});

export const auth = getAuth(app);
export const db = getFirestore(app);
