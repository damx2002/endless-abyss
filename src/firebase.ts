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
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  reload,
  getIdToken,
  verifyPasswordResetCode,
  confirmPasswordReset,
  checkActionCode,
  applyActionCode,
  linkWithPopup,
  linkWithCredential,
  EmailAuthProvider,
  setPersistence,
  browserLocalPersistence,
} from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { nickname } from "./account-policy";
import { createCloudPort } from "./cloud-firestore";
const e = import.meta.env;
const emulated =
  (import.meta.env.DEV || import.meta.env.MODE === "emulator-test") &&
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
  const notify = (u: User) => {
    if (auth.currentUser?.uid === u.uid) changed(u);
  };
  const ready = setPersistence(auth, browserLocalPersistence);
  const user = () => {
    if (!auth.currentUser) throw Error("auth/user-not-found");
    return auth.currentUser;
  };
  const refresh = async () => {
    const u = user();
    await reload(u);
    await getIdToken(u, true);
    notify(u);
  };
  return {
    ready: () => ready,
    register: async (email: string, password: string, name: string) => {
      const displayName = nickname(name);
      const result = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );
      try {
        await updateProfile(result.user, { displayName });
      } catch {
        notify(result.user);
        throw Error("account/profile-update-failed");
      }
      notify(result.user);
      // Account creation succeeds even if delivery fails: show a retryable verification action.
    },
    emailLogin: (email: string, password: string) =>
      signInWithEmailAndPassword(auth, email.trim(), password),
    verifyEmail: () => sendEmailVerification(user()),
    refresh,
    resetEmail: (email: string) => sendPasswordResetEmail(auth, email.trim()),
    inspectAction: async (mode: string, code: string) =>
      mode === "resetPassword"
        ? verifyPasswordResetCode(auth, code)
        : (await checkActionCode(auth, code)).data.email,
    resetPassword: async (code: string, password: string) => {
      await confirmPasswordReset(auth, code, password);
      await signOut(auth);
    },
    applyVerification: async (code: string) => {
      await applyActionCode(auth, code);
      if (auth.currentUser) await refresh();
    },
    rename: async (name: string) => {
      const u = user();
      await updateProfile(u, { displayName: nickname(name) });
      notify(u);
    },
    linkGoogle: async () => {
      const u = user(),
        name = u.displayName;
      if (!u.emailVerified) throw Error("account/not-verified");
      const result = await linkWithPopup(u, provider);
      if (result.user.uid !== u.uid) throw Error("account/uid-changed");
      if (name) await updateProfile(result.user, { displayName: name });
      notify(result.user);
    },
    linkPassword: async (email: string, password: string) => {
      const u = user();
      if (!u.emailVerified) throw Error("account/not-verified");
      if (email.trim().toLowerCase() !== u.email?.toLowerCase())
        throw Error("account/wrong-email");
      const result = await linkWithCredential(
        u,
        EmailAuthProvider.credential(email.trim(), password),
      );
      if (result.user.uid !== u.uid) throw Error("account/uid-changed");
      notify(result.user);
    },
    current: () => auth.currentUser,
    observe: () => onAuthStateChanged(auth, changed),
    redirectResult: async () => {
      if (!sessionStorage.getItem("endless-abyss-redirect-intent")) return null;
      try {
        return await getRedirectResult(auth);
      } finally {
        sessionStorage.removeItem("endless-abyss-redirect-intent");
      }
    },
    login: () => signInWithPopup(auth, provider),
    redirect: async () => {
      sessionStorage.setItem("endless-abyss-redirect-intent", "1");
      try {
        await signInWithRedirect(auth, provider);
      } catch (e) {
        sessionStorage.removeItem("endless-abyss-redirect-intent");
        throw e;
      }
    },
    logout: () => signOut(auth),
    port: (uid: string) => createCloudPort(db, uid),
  };
}
