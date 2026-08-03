/**
 * Firebase initialisation — single shared instance for the whole app.
 *
 * Uses firebase/firestore/LITE (REST-based) to avoid protobufjs Metro crashes.
 * Uses Firebase Anonymous Auth so Firestore rules can require request.auth != null,
 * preventing any outside access to GP data.
 */
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore/lite';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';

const firebaseConfig = {
  apiKey:            process.env.EXPO_PUBLIC_FIREBASE_API_KEY!,
  authDomain:        process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN!,
  projectId:         process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID!,
  storageBucket:     process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET!,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID!,
  appId:             process.env.EXPO_PUBLIC_FIREBASE_APP_ID!,
};

// Prevent double-init on Expo hot-reloads
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const db   = getFirestore(app);
export const auth = getAuth(app);

// Call this before any Firestore operation.
// Signs in anonymously so Firestore rules (request.auth != null) pass.
// Anonymous sessions persist across app restarts automatically.
let _authReady = false;
export async function ensureFirebaseAuth(): Promise<void> {
  if (_authReady && auth.currentUser) return;
  await new Promise<void>((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      if (user) {
        _authReady = true;
        resolve();
      } else {
        signInAnonymously(auth)
          .then(() => { _authReady = true; resolve(); })
          .catch((e) => { console.warn('[ensureFirebaseAuth]', e); resolve(); });
      }
    });
  });
}
