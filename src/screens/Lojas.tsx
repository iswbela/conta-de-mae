import { useState, type ReactNode } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  type Record,
  type Store,
  matchesText,
  storeTypes,
  storeUse,
} from "../domain";
import { emptyStore } from "../records";
import { StoreDialog } from "../StoreDialogs";
import { BackPill, Confirm, Hero } from "../ui";
const usage = (n: number) =>
  n === 0 ? "sem uso" : n === 1 ? "em 1 peça" : `em ${n} peças`;
export default function Lojas({
  stores,
  records,
  onBack,
  onSave,
  busy,
  error,
  banner,
}: {
  stores: Store[];
  records: Record[];
  onBack: () => void;
  onSave: (s: Store, remove?: boolean) => Promise<boolean>;
  busy: boolean;
  error: string;
  banner?: ReactNode;
}) {
  const [query, setQuery] = useState(""),
    [editing, setEditing] = useState<{ store: Store; isNew: boolean } | null>(
      null,
    ),
    [removing, setRemoving] = useState<Store | null>(null);
  const list = stores
    .filter((s) => matchesText(s.name, query))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const inUse = removing ? storeUse(removing, records) : 0;
  return (
    <>
      <Hero
        top={<BackPill label="Configurações" onClick={onBack} />}
        title="Lojas"
        description="Onde você compra, anuncia e vende. Aparecem ao cadastrar peças e vendas."
      >
        <label className="search hero-search">
          <Search size={20} strokeWidth={2.2} aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar loja"
            placeholder="Buscar loja"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </Hero>
      <main className="screen with-footer stores">
        {banner}
        <div className="list-head">
          <h2>
            {stores.length}{" "}
            {stores.length === 1 ? "loja cadastrada" : "lojas cadastradas"}
          </h2>
          <span>A–Z</span>
        </div>
        {list.length ? (
          <ul className="card store-list">
            {list.map((s) => (
              <li key={s.id}>
                <span className="row-main">
                  <span className="row-title">{s.name}</span>
                  <span className="row-sub">
                    {storeTypes[s.type]} · {usage(storeUse(s, records))}
                  </span>
                </span>
                <button
                  type="button"
                  className="icon-button plain"
                  aria-label={`Editar ${s.name}`}
                  onClick={() => setEditing({ store: s, isNew: false })}
                >
                  <Pencil size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button plain danger"
                  aria-label={`Excluir ${s.name}`}
                  onClick={() => setRemoving(s)}
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="card">
            <p className="empty">
              {stores.length
                ? "Nenhuma loja com esse nome."
                : "Nenhuma loja cadastrada ainda. Cadastre os brechós, bazares, sites e redes onde você compra e vende."}
            </p>
          </div>
        )}
        <p className="footnote">
          Ao excluir, pedimos confirmação. Uma loja usada em alguma peça não
          pode ser excluída, só editada.
        </p>
      </main>
      <div className="footer-bar">
        <button
          type="button"
          className="button primary"
          onClick={() => setEditing({ store: emptyStore(), isNew: true })}
        >
          <Plus size={20} strokeWidth={2.4} aria-hidden="true" />
          Nova loja
        </button>
      </div>
      {editing && (
        <StoreDialog
          key={editing.store.id}
          store={editing.store}
          stores={stores}
          isNew={editing.isNew}
          onSave={(s) => onSave(s)}
          onClose={() => setEditing(null)}
        />
      )}
      {removing &&
        (inUse ? (
          <Confirm
            title="Esta loja está em uso"
            description={`“${removing.name}” aparece ${usage(inUse)}. Para excluir, troque a loja nessas peças primeiro. Você ainda pode editar o nome e o tipo.`}
            confirm="Entendi"
            notice
            onConfirm={() => setRemoving(null)}
            onClose={() => setRemoving(null)}
          />
        ) : (
          <Confirm
            title="Excluir loja?"
            description={`“${removing.name}” sai da lista de lojas. Não dá para desfazer.`}
            confirm="Excluir loja"
            danger
            busy={busy}
            error={error}
            onClose={() => setRemoving(null)}
            onConfirm={async () => {
              if (await onSave(removing, true)) setRemoving(null);
            }}
          />
        ))}
    </>
  );
}
