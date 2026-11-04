import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
} from "firebase/firestore";
import { connectStorageEmulator, getStorage } from "firebase/storage";
const env = import.meta.env;
// Emuladores locais usam um projeto "demo-", que nunca alcança dados reais.
export const emulated = env.DEV && env.VITE_FIREBASE_EMULATORS === "true";
const configured = emulated || !!env.VITE_FIREBASE_API_KEY;
const app = configured
  ? initializeApp(
      emulated
        ? {
            apiKey: "demo-key",
            projectId: "demo-conta-de-mae",
            storageBucket: "demo-conta-de-mae.appspot.com",
          }
        : {
            apiKey: env.VITE_FIREBASE_API_KEY,
            authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
            projectId: env.VITE_FIREBASE_PROJECT_ID,
            storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
            appId: env.VITE_FIREBASE_APP_ID,
          },
    )
  : null;
export const auth = app ? getAuth(app) : null;
export const db = app
  ? initializeFirestore(app, { ignoreUndefinedProperties: true })
  : null;
// Sem bucket configurado, as fotos ficam indisponíveis na conta real.
export const storage =
  app && (emulated || env.VITE_FIREBASE_STORAGE_BUCKET)
    ? getStorage(app)
    : null;
if (emulated && auth && db) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  if (storage) connectStorageEmulator(storage, "127.0.0.1", 9199);
}
if (auth) auth.languageCode = "pt-BR";
