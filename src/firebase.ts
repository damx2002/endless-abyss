import { initializeApp } from "firebase/app";
import publicConfig from "./firebase-config.json";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut,
  connectAuthEmulator,
  type User,
} from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { createCloudPort } from "./cloud-firestore";
const e = import.meta.env;
const emulated =
  import.meta.env.DEV &&
  e.VITE_FIREBASE_EMULATORS === "true" &&
  ["localhost", "127.0.0.1"].includes(location.hostname);
export const firebaseConfig = {
  apiKey: e.VITE_FIREBASE_API_KEY || publicConfig.apiKey,
  authDomain: e.VITE_FIREBASE_AUTH_DOMAIN || publicConfig.authDomain,
  projectId: e.VITE_FIREBASE_PROJECT_ID || publicConfig.projectId,
  appId: e.VITE_FIREBASE_APP_ID || publicConfig.appId,
};
if (emulated)
  Object.assign(firebaseConfig, {
    apiKey: "demo-key",
    authDomain: "localhost",
    projectId: "demo-endless-abyss",
    appId: "demo-app",
  });
export const configured = Object.values(firebaseConfig).every(
  (v) => typeof v === "string" && v.trim(),
);
export function startFirebase(changed: (user: User | null) => void) {
  const app = initializeApp(firebaseConfig),
    auth = getAuth(app),
    db = getFirestore(app),
    provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  if (emulated) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  return {
    current: () => auth.currentUser,
    observe: () => onAuthStateChanged(auth, changed),
    redirectResult: () => getRedirectResult(auth),
    login: () => signInWithPopup(auth, provider),
    redirect: () => signInWithRedirect(auth, provider),
    logout: () => signOut(auth),
    port: (uid: string) => createCloudPort(db, uid),
  };
}
