import { useState } from "react";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";
import Dialog from "./Dialog";
import { type Store, type StoreType, matchesText, storeTypes } from "./domain";
import { checkStoreName, emptyStore, validateStore } from "./records";
import { Chips } from "./ui";
// Cadastrar ou editar uma loja.
export function StoreDialog({
  store,
  stores,
  isNew,
  onSave,
  onClose,
}: {
  store: Store;
  stores: Store[];
  isNew: boolean;
  onSave: (s: Store) => Promise<boolean>;
  onClose: () => void;
}) {
  const [name, setName] = useState(store.name),
    [type, setType] = useState<StoreType>(store.type),
    [notes, setNotes] = useState(store.notes),
    [problem, setProblem] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Dialog
      title={isNew ? "Cadastrar loja" : "Editar loja"}
      description="Um lugar onde você compra, anuncia ou vende peças."
      onClose={onClose}
      busy={busy}
    >
      <form
        className="sheet-form"
        onSubmit={async (e) => {
          // Pelo portal, o envio ainda subiria até o formulário de quem abriu.
          e.preventDefault();
          e.stopPropagation();
          setProblem("");
          const next = { ...store, name: name.trim(), type, notes };
          try {
            validateStore(next);
            checkStoreName(next, stores);
          } catch (err) {
            setProblem((err as Error).message);
            return;
          }
          setBusy(true);
          const ok = await onSave(next);
          setBusy(false);
          if (ok) onClose();
        }}
      >
        <fieldset className="group" disabled={busy}>
          <label className="field">
            Nome da loja
            <input
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <Chips
            legend="Tipo"
            value={type}
            onChange={setType}
            options={Object.entries(storeTypes).map(([value, label]) => ({
              value: value as StoreType,
              label,
            }))}
          />
          <label className="field">
            <span>
              Observações <span className="optional">opcional</span>
            </span>
            <textarea
              rows={3}
              maxLength={500}
              placeholder="Endereço, contato, dias em que abre…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          {problem && (
            <p className="alert" role="alert">
              {problem}
            </p>
          )}
          <div className="sheet-actions">
            <button className="button primary">
              {busy ? "Salvando…" : "Salvar loja"}
            </button>
            <button type="button" className="button ghost" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
// O que foi escolhido: uma loja cadastrada ou um nome livre ("Outro").
export type Place = { storeId: string; other: string };
export const noPlace: Place = { storeId: "", other: "" };
export const placeName = (p: Place, stores: Store[]) =>
  stores.find((s) => s.id === p.storeId)?.name || p.other;
// Botão que mostra a loja escolhida e abre a escolha.
export function StoreField({
  label,
  hint,
  place,
  stores,
  onChange,
  onSaveStore,
  allowOther = true,
  suggested = [],
}: {
  label: string;
  hint?: string;
  place: Place;
  stores: Store[];
  onChange: (p: Place) => void;
  onSaveStore: (s: Store) => Promise<boolean>;
  allowOther?: boolean;
  suggested?: string[];
}) {
  const [open, setOpen] = useState(false);
  const store = stores.find((s) => s.id === place.storeId);
  const name = store?.name || place.other;
  return (
    <div className="field">
      <span>{label}</span>
      <button
        type="button"
        className="store-field"
        aria-haspopup="dialog"
        aria-label={`${label}: ${name || "nenhuma"}`}
        onClick={() => setOpen(true)}
      >
        <span className={name ? "" : "muted"}>{name || "Escolher loja"}</span>
        {(store || place.other) && (
          <small>{store ? storeTypes[store.type] : "Outro"}</small>
        )}
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {hint && <span className="hint">{hint}</span>}
      {open && (
        <ChooseStore
          title={label}
          stores={stores}
          selected={place.storeId ? [place.storeId] : []}
          suggested={suggested}
          other={allowOther ? place.other : undefined}
          onSaveStore={onSaveStore}
          onClose={() => setOpen(false)}
          onPick={(p) => {
            onChange(p);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
// Painel de escolha com busca. Com `multiple`, marca e desmarca várias.
export function ChooseStore({
  title,
  stores,
  selected,
  suggested = [],
  other,
  multiple = false,
  onPick,
  onToggle,
  onSaveStore,
  onClose,
}: {
  title: string;
  stores: Store[];
  selected: string[];
  suggested?: string[];
  other?: string;
  multiple?: boolean;
  onPick?: (p: Place) => void;
  onToggle?: (id: string) => void;
  onSaveStore: (s: Store) => Promise<boolean>;
  onClose: () => void;
}) {
  const [query, setQuery] = useState(""),
    [writing, setWriting] = useState(false),
    [otherName, setOtherName] = useState(other ?? ""),
    [creating, setCreating] = useState<Store | null>(null);
  const sorted = [...stores]
    .filter((s) => matchesText(s.name, query))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const first = sorted.filter((s) => suggested.includes(s.id));
  const rest = sorted.filter((s) => !suggested.includes(s.id));
  const choose = (id: string) =>
    multiple ? onToggle?.(id) : onPick?.({ storeId: id, other: "" });
  const list = (items: Store[]) => (
    <div className="card">
      {items.map((s) => {
        const on = selected.includes(s.id);
        return (
          <button
            key={s.id}
            type="button"
            className={"choice" + (on ? " on" : "")}
            aria-pressed={on}
            onClick={() => choose(s.id)}
          >
            <span className="row-main">
              <span className="row-title">{s.name}</span>
              <span className="row-sub small">{storeTypes[s.type]}</span>
            </span>
            {on && <Check size={20} strokeWidth={2.75} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
  return (
    <Dialog title={title} onClose={onClose}>
      <label className="search strong">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          role="combobox"
          aria-expanded="true"
          aria-controls="lista-lojas"
          aria-label="Filtrar lojas pelo nome"
          placeholder="Digite o nome da loja ou site"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div id="lista-lojas" className="choice-groups">
        {first.length > 0 && (
          <section className="choice-group" aria-labelledby="g-anuncio">
            <h3 id="g-anuncio">ONDE A PEÇA ESTÁ ANUNCIADA</h3>
            {list(first)}
          </section>
        )}
        {rest.length > 0 && (
          <section className="choice-group" aria-labelledby="g-outras">
            <h3 id="g-outras">
              {first.length ? "OUTRAS LOJAS CADASTRADAS" : "LOJAS CADASTRADAS"}
            </h3>
            {list(rest)}
          </section>
        )}
        {!sorted.length && (
          <p className="footnote">
            {stores.length
              ? "Nenhuma loja com esse nome."
              : "Nenhuma loja cadastrada ainda."}
          </p>
        )}
        <div className="card">
          {other !== undefined && !multiple && (
            <>
              <button
                type="button"
                className={"choice" + (other && !selected.length ? " on" : "")}
                aria-expanded={writing}
                onClick={() => setWriting(!writing)}
              >
                <span className="row-main">
                  <span className="row-title">Outro</span>
                  <span className="row-sub small">
                    Escreva o nome só para este registro
                  </span>
                </span>
              </button>
              {writing && (
                <form
                  className="other-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (otherName.trim())
                      onPick?.({ storeId: "", other: otherName.trim() });
                  }}
                >
                  <input
                    aria-label="Nome do lugar"
                    maxLength={200}
                    autoFocus
                    value={otherName}
                    onChange={(e) => setOtherName(e.target.value)}
                  />
                  <button className="button small">Usar</button>
                </form>
              )}
            </>
          )}
          <button
            type="button"
            className="choice add"
            onClick={() => setCreating({ ...emptyStore(), name: query.trim() })}
          >
            <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
            Cadastrar nova loja
          </button>
        </div>
        {multiple && (
          <div className="sheet-actions">
            <button type="button" className="button primary" onClick={onClose}>
              Pronto
            </button>
          </div>
        )}
      </div>
      {creating && (
        <StoreDialog
          store={creating}
          stores={stores}
          isNew
          onClose={() => setCreating(null)}
          onSave={async (s) => {
            if (!(await onSaveStore(s))) return false;
            choose(s.id);
            return true;
          }}
        />
      )}
    </Dialog>
  );
}
// Onde anunciou: vários lugares, como etiquetas que se tiram com um toque.
export function ListingField({
  ids,
  stores,
  onChange,
  onSaveStore,
}: {
  ids: string[];
  stores: Store[];
  onChange: (ids: string[]) => void;
  onSaveStore: (s: Store) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const chosen = ids
    .map((id) => stores.find((s) => s.id === id))
    .filter((s): s is Store => !!s);
  return (
    <div className="field">
      <span>
        Onde anunciou{" "}
        <span className="optional">pode ser mais de um lugar</span>
      </span>
      <div className="chips">
        {chosen.map((s) => (
          <span key={s.id} className="chip-tag">
            {s.name}
            <button
              type="button"
              aria-label={`Tirar ${s.name}`}
              onClick={() => onChange(ids.filter((id) => id !== s.id))}
            >
              <X size={14} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </span>
        ))}
        <button
          type="button"
          className="chip add"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
          Adicionar lugar
        </button>
      </div>
      {open && (
        <ChooseStore
          title="Onde anunciou"
          stores={stores}
          selected={ids}
          multiple
          onToggle={(id) =>
            onChange(
              ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
            )
          }
          onSaveStore={onSaveStore}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
