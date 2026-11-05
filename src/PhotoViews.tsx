import { useState, type ReactNode } from "react";
import { ImageIcon, Plus, Star, X } from "lucide-react";
import {
  type PhotoItem,
  MAX_PHOTOS,
  compress,
  photoPath,
  usePhotoUrl,
  usePhotos,
} from "./photos";
function PhotoImage({ item, alt }: { item: PhotoItem; alt: string }) {
  const stored = usePhotoUrl(item.blob ? undefined : item.path);
  const url = item.preview || stored;
  return url ? (
    <img src={url} alt={alt} />
  ) : (
    <span className="photo-loading" role="img" aria-label={alt}>
      <ImageIcon size={22} strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}
// Botão que escolhe fotos e já devolve as versões comprimidas.
function AddPhotos({
  owner,
  recordId,
  room,
  onAdd,
  onError,
  label,
  className,
}: {
  owner: string | null;
  recordId: string;
  room: number;
  onAdd: (items: PhotoItem[]) => void;
  onError: (message: string) => void;
  label?: string;
  className: string;
}) {
  const photos = usePhotos();
  const [working, setWorking] = useState(false);
  if (!photos || room <= 0) return null;
  return (
    <label className={className + (working ? " working" : "")}>
      <Plus size={20} aria-hidden="true" />
      {working ? "Preparando…" : label}
      <input
        type="file"
        accept="image/*"
        multiple
        className="visually-hidden"
        aria-label="Adicionar foto"
        disabled={working}
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])].slice(0, room);
          e.target.value = "";
          if (!files.length) return;
          setWorking(true);
          try {
            const items: PhotoItem[] = [];
            for (const file of files) {
              const blob = await compress(file);
              items.push({
                path: photoPath(owner, recordId),
                blob,
                preview: URL.createObjectURL(blob),
              });
            }
            onAdd(items);
          } catch (err) {
            onError((err as Error).message);
          } finally {
            setWorking(false);
          }
        }}
      />
    </label>
  );
}
// Topo do detalhe: as fotos ocupam a largura toda e passam de lado, com os
// pontos embaixo. Os botões de voltar e editar ficam por cima.
export function Gallery({
  paths,
  owner,
  recordId,
  onAdd,
  onError,
  children,
}: {
  paths: string[];
  owner: string | null;
  recordId: string;
  onAdd: (items: PhotoItem[]) => void;
  onError: (message: string) => void;
  children?: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  return (
    <header className="photo-hero">
      {paths.length ? (
        <div
          className="photo-track"
          onScroll={(e) => {
            const el = e.currentTarget;
            setIndex(Math.round(el.scrollLeft / el.clientWidth));
          }}
        >
          {paths.map((path, i) => (
            <span className="photo-slide" key={path}>
              <PhotoImage
                item={{ path }}
                alt={i === 0 ? "Foto principal da peça" : `Foto ${i + 1}`}
              />
            </span>
          ))}
        </div>
      ) : (
        <div className="photo-empty" role="img" aria-label="Sem foto">
          <ImageIcon size={40} strokeWidth={1.5} aria-hidden="true" />
          <span>Sem foto</span>
        </div>
      )}
      <div className="photo-top">{children}</div>
      {paths.length > 1 && (
        <div className="photo-dots" aria-hidden="true">
          {paths.map((path, i) => (
            <span key={path} className={i === index ? "on" : ""} />
          ))}
        </div>
      )}
      <AddPhotos
        className="photo-add-pill"
        label="Foto"
        owner={owner}
        recordId={recordId}
        room={MAX_PHOTOS - paths.length}
        onAdd={onAdd}
        onError={onError}
      />
    </header>
  );
}
// Fotos na edição: tirar, escolher a principal e adicionar.
export function PhotoEditor({
  items,
  owner,
  recordId,
  onChange,
  onError,
}: {
  items: PhotoItem[];
  owner: string | null;
  recordId: string;
  onChange: (items: PhotoItem[]) => void;
  onError: (message: string) => void;
}) {
  const photos = usePhotos();
  return (
    <>
      <div className="photo-grid">
        {items.map((item, i) => (
          <span
            key={item.path}
            className={"photo-tile" + (i === 0 ? " main" : "")}
          >
            <PhotoImage
              item={item}
              alt={i === 0 ? "Foto 1, principal" : `Foto ${i + 1}`}
            />
            {i === 0 ? (
              <span className="photo-badge">Principal</span>
            ) : (
              <button
                type="button"
                className="photo-star"
                aria-label={`Tornar a foto ${i + 1} principal`}
                onClick={() =>
                  onChange([item, ...items.filter((x) => x !== item)])
                }
              >
                <Star size={14} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="photo-remove"
              aria-label={`Tirar a foto ${i + 1}`}
              onClick={() => onChange(items.filter((x) => x !== item))}
            >
              <X size={14} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </span>
        ))}
        <AddPhotos
          className="photo-add"
          label="Adicionar"
          owner={owner}
          recordId={recordId}
          room={MAX_PHOTOS - items.length}
          onAdd={(added) => onChange([...items, ...added])}
          onError={onError}
        />
      </div>
      {!photos && (
        <p className="footnote">
          Para adicionar fotos do aparelho, o armazenamento do Firebase precisa
          estar configurado. As fotos trazidas do Enjoei aparecem mesmo assim.
        </p>
      )}
    </>
  );
}
