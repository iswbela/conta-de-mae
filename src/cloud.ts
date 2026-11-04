import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  runTransaction,
  setDoc,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { type Record, type Store } from "./domain";
import { sameRecord, validateRecord, validateStore } from "./records";
import {
  ConflictError,
  ignoredAuthError,
  popupBlocked,
} from "./firebaseErrors";
export const cloudReady = !!auth && !!db;
export function watchUser(next: (user: User | null) => void) {
  if (!auth) {
    next(null);
    return () => {};
  }
  return onAuthStateChanged(auth, next);
}
export async function signIn() {
  if (!auth) throw Error("O acesso real aguarda a configuração do Firebase.");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    if (ignoredAuthError(err)) return;
    // Navegadores de celular costumam bloquear a janela; segue pela página.
    if (popupBlocked(err)) return signInWithRedirect(auth, provider);
    throw err;
  }
}
export const signOutUser = () => (auth ? signOut(auth) : Promise.resolve());
const records = (uid: string) => {
  if (!db) throw Error("Firebase não configurado.");
  return collection(db, "users", uid, "records");
};
export function watchRecords(
  uid: string,
  next: (records: Record[]) => void,
  fail: (err: unknown) => void,
) {
  return onSnapshot(
    records(uid),
    (snapshot) => {
      try {
        next(
          snapshot.docs.map((d) => {
            const r = d.data();
            validateRecord(r);
            if (r.id !== d.id) throw Error("Identificação divergente.");
            return r;
          }),
        );
      } catch (err) {
        fail(err);
      }
    },
    fail,
  );
}
// A transação confere se o registro ainda é o que foi aberto na tela,
// evitando que uma gravação de outro aparelho seja sobrescrita.
export async function saveRecord(
  uid: string,
  next: Record,
  original: Record | undefined,
  remove = false,
) {
  validateRecord(next);
  const ref = doc(records(uid), next.id);
  await runTransaction(db!, async (t) => {
    const current = await t.get(ref);
    if (!sameRecord(current.exists() ? current.data() : undefined, original))
      throw new ConflictError();
    if (remove) t.delete(ref);
    else t.set(ref, next);
  });
}
const stores = (uid: string) => {
  if (!db) throw Error("Firebase não configurado.");
  return collection(db, "users", uid, "stores");
};
export function watchStores(
  uid: string,
  next: (stores: Store[]) => void,
  fail: (err: unknown) => void,
) {
  return onSnapshot(
    stores(uid),
    (snapshot) => {
      try {
        next(
          snapshot.docs.map((d) => {
            const s = d.data();
            validateStore(s);
            if (s.id !== d.id) throw Error("Identificação divergente.");
            return s;
          }),
        );
      } catch (err) {
        fail(err);
      }
    },
    fail,
  );
}
export async function saveStore(uid: string, store: Store, remove = false) {
  validateStore(store);
  const ref = doc(stores(uid), store.id);
  if (remove) await deleteDoc(ref);
  else await setDoc(ref, store);
}
