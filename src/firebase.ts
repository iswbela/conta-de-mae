import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
} from "firebase/firestore";
const env = import.meta.env;
// Emuladores locais usam um projeto "demo-", que nunca alcança dados reais.
export const emulated = env.DEV && env.VITE_FIREBASE_EMULATORS === "true";
const configured = emulated || !!env.VITE_FIREBASE_API_KEY;
const app = configured
  ? initializeApp(
      emulated
        ? { apiKey: "demo-key", projectId: "demo-conta-de-mae" }
        : {
            apiKey: env.VITE_FIREBASE_API_KEY,
            authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
            projectId: env.VITE_FIREBASE_PROJECT_ID,
            appId: env.VITE_FIREBASE_APP_ID,
          },
    )
  : null;
export const auth = app ? getAuth(app) : null;
export const db = app
  ? initializeFirestore(app, { ignoreUndefinedProperties: true })
  : null;
if (emulated && auth && db) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
if (auth) auth.languageCode = "pt-BR";
