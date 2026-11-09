import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  onIdTokenChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import {
  type FieldValue,
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { type Profile, type Record, type Store } from "./domain";
import {
  sameRecord,
  validateProfile,
  validateRecord,
  validateStore,
} from "./records";
import {
  ConflictError,
  ignoredAuthError,
  popupBlocked,
} from "./firebaseErrors";
import { type Counts, type UsageDay, parseUsage } from "./usage";
import { type Change, type LoggedChange, parseChange } from "./changeLog";
export const cloudReady = !!auth && !!db;
export function watchUser(next: (user: User | null) => void) {
  if (!auth) {
    next(null);
    return () => {};
  }
  return onAuthStateChanged(auth, next);
}
const ready = () => {
  if (!auth) throw Error("O acesso real aguarda a configuração do Firebase.");
  return auth;
};
// "Permanecer conectado": sessão guardada no aparelho ou só nesta aba.
const remember = (keep: boolean) =>
  setPersistence(
    ready(),
    keep ? browserLocalPersistence : browserSessionPersistence,
  );
export async function signInWithEmail(
  email: string,
  password: string,
  keep: boolean,
) {
  await remember(keep);
  await signInWithEmailAndPassword(ready(), email.trim(), password);
}
// A conta criada só acessa os dados depois de entrar em allowedUsers.
export async function signUp(email: string, password: string, keep: boolean) {
  await remember(keep);
  await createUserWithEmailAndPassword(ready(), email.trim(), password);
}
export const resetPassword = (email: string) =>
  sendPasswordResetEmail(ready(), email.trim());
export async function signIn(keep = true) {
  if (!auth) throw Error("O acesso real aguarda a configuração do Firebase.");
  // Sem await: esperar antes de abrir a janela faz o navegador bloqueá-la.
  // O Firebase executa as operações em fila, então a persistência vale
  // para este login.
  const persisted = remember(keep);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await Promise.all([persisted, signInWithPopup(auth, provider)]);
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
const profile = (uid: string) => {
  if (!db) throw Error("Firebase não configurado.");
  return doc(db, "users", uid, "settings", "profile");
};
// Sem documento, o perfil vem vazio.
export function watchProfile(
  uid: string,
  next: (profile: Profile) => void,
  fail: (err: unknown) => void,
) {
  return onSnapshot(
    profile(uid),
    (snapshot) => {
      try {
        const p = snapshot.exists() ? snapshot.data() : { enjoei: "" };
        validateProfile(p);
        next(p);
      } catch (err) {
        fail(err);
      }
    },
    fail,
  );
}
export async function saveProfile(uid: string, next: Profile) {
  validateProfile(next);
  await setDoc(profile(uid), next);
}
// A administradora é marcada por um custom claim no token, definido fora do
// app (npm run admin). Aqui ele só decide o que a tela mostra; quem protege
// os dados são as regras. Acompanha também a renovação do token.
export function watchAdmin(next: (admin: boolean) => void) {
  if (!auth) {
    next(false);
    return () => {};
  }
  let run = 0;
  return onIdTokenChanged(auth, (user) => {
    const mine = ++run;
    if (!user) return next(false);
    void user
      .getIdTokenResult()
      .then(
        (token) => token.claims.admin === true,
        () => false,
      )
      .then((admin) => {
        if (mine === run) next(admin);
      });
  });
}
// Soma as contagens ao documento do dia, sem ler nada antes.
export async function saveUsage(uid: string, day: string, counts: Counts) {
  if (!db) return;
  const sums: { [event: string]: FieldValue } = {};
  for (const [event, n] of Object.entries(counts)) sums[event] = increment(n);
  await setDoc(
    doc(db, "users", uid, "usage", day),
    { day, version: __APP_VERSION__, counts: sums },
    { merge: true },
  );
}
export type Account = { uid: string; name: string };
// Contas liberadas, com o nome dado no console (campo "nome"), se houver.
export async function loadAccounts(): Promise<Account[]> {
  if (!db) throw Error("Firebase não configurado.");
  const snapshot = await getDocs(collection(db, "allowedUsers"));
  return snapshot.docs.map((d) => {
    const name: unknown = d.data().nome;
    return {
      uid: d.id,
      name: typeof name === "string" ? name.trim().slice(0, 60) : "",
    };
  });
}
export async function loadUsage(
  uid: string,
  from: string,
): Promise<UsageDay[]> {
  if (!db) throw Error("Firebase não configurado.");
  const snapshot = await getDocs(
    query(collection(db, "users", uid, "usage"), where("day", ">=", from)),
  );
  return snapshot.docs.map((d) => parseUsage(d.id, d.data()));
}
// Registro do que mudou nas peças. Vai depois da gravação e sem esperar:
// uma falha aqui nunca impede salvar. Depois de uma recusa (regras ainda não
// publicadas), para de tentar até a próxima abertura.
let logOff = false;
export function logChange(uid: string, change: Change) {
  if (!db || logOff) return;
  addDoc(collection(db, "users", uid, "log"), {
    ...change,
    at: serverTimestamp(),
    version: __APP_VERSION__,
  }).catch(() => {
    logOff = true;
  });
}
// O painel lê no máximo esta quantidade, das mais novas para as mais antigas.
export const LOG_LIMIT = 500;
export async function loadLog(
  uid: string,
  from: string,
): Promise<LoggedChange[]> {
  if (!db) throw Error("Firebase não configurado.");
  const snapshot = await getDocs(
    query(
      collection(db, "users", uid, "log"),
      where("at", ">=", new Date(from + "T00:00:00")),
      orderBy("at", "desc"),
      limit(LOG_LIMIT),
    ),
  );
  return snapshot.docs.flatMap((d) => {
    const at: unknown = d.data().at;
    const change = parseChange(
      d.data(),
      at instanceof Timestamp ? at.toMillis() : NaN,
    );
    return change ? [change] : [];
  });
}
