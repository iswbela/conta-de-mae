import { createContext, useContext, useEffect, useState } from "react";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import { storage } from "./firebase";
import { ENJOEI_PHOTOS } from "./importar";
export const MAX_PHOTOS = 4;
// Alvo da compressão no aparelho; as regras do Storage aceitam até 300 KB.
export const MAX_BYTES = 200 * 1024;
export const MAX_SIDE = 1280;
// Lado maior limitado a `max`, sem ampliar fotos pequenas.
export function fitSize(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
}
// Caminho de uma nova foto. Na conta real, dentro da pasta da usuária;
// na demonstração, só no navegador.
export const photoPath = (owner: string | null, recordId: string) =>
  `${owner ? `users/${owner}/photos` : "demo"}/${recordId}/${crypto.randomUUID()}.jpg`;
// Reduz e comprime em JPEG até caber em MAX_BYTES.
export async function compress(file: Blob): Promise<Blob> {
  if (!file.type.startsWith("image/"))
    throw Error("Escolha um arquivo de imagem.");
  const image = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  let side = MAX_SIDE;
  for (let attempt = 0; attempt < 4; attempt++) {
    const size = fitSize(image.width, image.height, side);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext("2d")!.drawImage(image, 0, 0, size.width, size.height);
    for (const quality of [0.82, 0.72, 0.62, 0.52]) {
      const blob = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done, "image/jpeg", quality),
      );
      if (blob && blob.size <= MAX_BYTES) return blob;
    }
    side = Math.round(side * 0.75);
  }
  throw Error("Não foi possível reduzir esta foto. Tente outra.");
}
// Foto que continua no Enjoei: a peça guarda só a referência, sem cópia no
// Storage. Ex.: "enjoei/vestido-123/1200xN/czM6Ly9w".
const ENJOEI_REF = "enjoei/";
export const isEnjoeiPhoto = (path: string) => path.startsWith(ENJOEI_REF);
export function enjoeiPhotoRef(url: string) {
  if (!url.startsWith(ENJOEI_PHOTOS)) return null;
  const ref = ENJOEI_REF + url.slice(ENJOEI_PHOTOS.length);
  return /^[a-zA-Z0-9/_-]{1,300}$/.test(ref) ? ref : null;
}
// Só as fotos guardadas no app podem ser apagadas; as do Enjoei ficam lá.
export const removePhotos = (photos: PhotoStore, paths: string[]) =>
  Promise.allSettled(
    paths.filter((p) => !isEnjoeiPhoto(p)).map((p) => photos.remove(p)),
  );
export type PhotoStore = {
  upload: (path: string, blob: Blob) => Promise<void>;
  url: (path: string) => Promise<string>;
  remove: (path: string) => Promise<void>;
};
// Demonstração: fotos no IndexedDB deste navegador, separadas da conta real.
function demoDb() {
  return new Promise<IDBDatabase>((done, fail) => {
    const open = indexedDB.open("conta-mae-demo-fotos", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("photos");
    open.onsuccess = () => done(open.result);
    open.onerror = () => fail(open.error);
  });
}
async function demoRequest<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest,
) {
  const db = await demoDb();
  return new Promise<T>((done, fail) => {
    const request = run(db.transaction("photos", mode).objectStore("photos"));
    request.onsuccess = () => done(request.result as T);
    request.onerror = () => fail(request.error);
  });
}
export const demoPhotos: PhotoStore = {
  upload: (path, blob) =>
    demoRequest("readwrite", (s) => s.put(blob, path)).then(() => {}),
  url: async (path) => {
    const blob = await demoRequest<Blob | undefined>("readonly", (s) =>
      s.get(path),
    );
    if (!blob) throw Error("Foto não encontrada.");
    return URL.createObjectURL(blob);
  },
  remove: (path) =>
    demoRequest("readwrite", (s) => s.delete(path)).then(() => {}),
};
export const cloudPhotos: PhotoStore | null = storage
  ? {
      upload: (path, blob) =>
        uploadBytes(ref(storage!, path), blob, {
          contentType: "image/jpeg",
        }).then(() => {}),
      url: (path) => getDownloadURL(ref(storage!, path)),
      remove: (path) => deleteObject(ref(storage!, path)),
    }
  : null;
export const PhotoContext = createContext<PhotoStore | null>(null);
export const usePhotos = () => useContext(PhotoContext);
const urls = new Map<string, Promise<string>>();
// Endereço para exibir a foto; vazio enquanto carrega ou se falhar.
export function usePhotoUrl(path: string | undefined) {
  const photos = usePhotos();
  const [url, setUrl] = useState("");
  const linked =
    path && isEnjoeiPhoto(path)
      ? ENJOEI_PHOTOS + path.slice(ENJOEI_REF.length)
      : "";
  useEffect(() => {
    setUrl("");
    if (!path || linked || !photos) return;
    let alive = true;
    if (!urls.has(path)) urls.set(path, photos.url(path));
    urls.get(path)!.then(
      (u) => alive && setUrl(u),
      () => urls.delete(path),
    );
    return () => {
      alive = false;
    };
  }, [path, linked, photos]);
  return linked || url;
}
// Envia as novas, grava o registro e só então apaga as que saíram.
export async function syncPhotos(
  photos: PhotoStore,
  pending: { path: string; blob: Blob }[],
  removed: string[],
  save: () => Promise<boolean>,
) {
  for (const p of pending) await photos.upload(p.path, p.blob);
  const ok = await save();
  const leftovers = ok ? removed : pending.map((p) => p.path);
  await removePhotos(photos, leftovers);
  if (ok) for (const path of removed) urls.delete(path);
  return ok;
}
// Foto nova, ainda só no aparelho, ou já guardada (sem blob).
export type PhotoItem = { path: string; blob?: Blob; preview?: string };
