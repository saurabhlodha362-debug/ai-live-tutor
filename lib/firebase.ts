import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
  Auth,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

// Firebase must only initialize in the browser, and must never throw at
// module-load time — a missing/placeholder API key (before the user adds
// real Firebase keys) would otherwise crash the entire React tree on every
// page, since this module is imported by the root AuthProvider.
function getFirebaseAuth(): Auth | null {
  if (!isFirebaseConfigured) return null;
  try {
    const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    return getAuth(app);
  } catch (err) {
    console.error("Firebase failed to initialize — check your .env.local keys.", err);
    return null;
  }
}

export const auth: Auth | null =
  typeof window !== "undefined" ? getFirebaseAuth() : null;

const googleProvider = new GoogleAuthProvider();

// signInWithPopup was unreliable ("Couldn't sign in") on browsers that
// partition/block third-party storage access for the popup's firebaseapp.com
// origin — a well-known Firebase issue. signInWithRedirect avoids that
// entirely (full-page navigation, no cross-origin popup storage needed).
export async function signInWithGoogle() {
  if (!auth) {
    throw new Error(
      "Firebase isn't configured yet — add NEXT_PUBLIC_FIREBASE_* keys to .env.local."
    );
  }
  await signInWithRedirect(auth, googleProvider);
}

/** Call once on app load to finish a signInWithRedirect — picks up the user after Google redirects back. */
export async function completeGoogleRedirect() {
  if (!auth) return null;
  const result = await getRedirectResult(auth);
  if (!result?.user) return null;
  const idToken = await result.user.getIdToken();
  document.cookie = `session=${idToken}; path=/; max-age=3600; SameSite=Lax`;
  return result.user;
}

/** Fresh ID token for calling our own AI-backed API routes (Authorization header). */
export async function getAuthHeader(): Promise<Record<string, string>> {
  const user = auth?.currentUser;
  if (!user) return {};
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export async function signOutUser() {
  if (!auth) return;
  await firebaseSignOut(auth);
  document.cookie = "session=; path=/; max-age=0";
}
