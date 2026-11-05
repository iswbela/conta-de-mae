import { useState } from "react";
import { ChevronRight } from "lucide-react";
import Dialog from "./Dialog";
import { type ImportSite, importPiece, importSites } from "./importar";
import { type PhotoItem, enjoeiPhotoRef } from "./photos";
export type ImportResult = {
  site: ImportSite;
  id: string;
  title: string;
  price: number | null;
  photos: PhotoItem[];
  missing: number;
};
// Escolhe o site, recebe o link e devolve título, preço e as fotos, que
// continuam no site do anúncio.
export default function ImportDialog({
  room,
  onImport,
  onClose,
}: {
  room: number;
  onImport: (result: ImportResult) => void;
  onClose: () => void;
}) {
  const [site, setSite] = useState<ImportSite | null>(null),
    [link, setLink] = useState(""),
    [step, setStep] = useState(""),
    [problem, setProblem] = useState("");
  const busy = !!step;
  return (
    <Dialog
      title={site ? `Importar do ${site.name}` : "Importar de um site"}
      description={
        site
          ? "Cole o link do anúncio. Trazemos o título, o preço e as fotos."
          : "Onde a peça está anunciada?"
      }
      onClose={onClose}
      busy={busy}
    >
      {!site ? (
        <div className="card">
          {importSites.map((s) => (
            <button
              key={s.id}
              type="button"
              className="choice"
              onClick={() => setSite(s)}
            >
              <span className="row-main">
                <span className="row-title">{s.name}</span>
                <span className="row-sub small">{s.host}</span>
              </span>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : (
        <form
          className="sheet-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setProblem("");
            if (!link.trim()) return setProblem("Cole o link do anúncio.");
            try {
              setStep("Buscando o anúncio…");
              const found = await importPiece(site, link.trim());
              const wanted = found.photos.slice(0, room);
              const items: PhotoItem[] = wanted
                .map(enjoeiPhotoRef)
                .filter((path): path is string => path !== null)
                .map((path) => ({ path }));
              onImport({
                site,
                id: found.id,
                title: found.title,
                price: found.price,
                photos: items,
                missing: wanted.length - items.length,
              });
              onClose();
            } catch (err) {
              setProblem((err as Error).message);
            } finally {
              setStep("");
            }
          }}
        >
          <fieldset className="group" disabled={busy}>
            <label className="field">
              Link do anúncio
              <input
                inputMode="url"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder={`https://www.${site.host}/p/…`}
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
              <span className="hint">
                No anúncio, toque em compartilhar e copie o link. Pode colar a
                mensagem inteira.
              </span>
            </label>
            {problem && (
              <p className="alert" role="alert">
                {problem}
              </p>
            )}
            <div className="sheet-actions">
              <button className="button primary">{step || "Importar"}</button>
              <button
                type="button"
                className="button ghost"
                onClick={() => {
                  setProblem("");
                  setSite(null);
                }}
              >
                Escolher outro site
              </button>
            </div>
          </fieldset>
        </form>
      )}
    </Dialog>
  );
}
