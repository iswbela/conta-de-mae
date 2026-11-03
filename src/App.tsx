import { useEffect, useState, useRef } from "react";
import {
  Heart,
  Package,
  Wallet,
  LayoutDashboard,
  Plus,
  LogOut,
} from "lucide-react";
import {
  cloudReady,
  watchUser,
  signIn,
  signOutUser,
  watchRecords,
  saveRecord,
} from "./cloud";
import { emulated } from "./firebase";
import { accessDenied, authMessage, cloudMessage } from "./firebaseErrors";
import {
  type Record,
  money,
  cents,
  profit,
  movements,
  summarize,
  inPeriod,
  status,
  exportPieces,
  exportMovements,
  downloadCsv,
} from "./domain";
import Dialog from "./Dialog";
import SaleDialog from "./SaleDialog";
import {
  DEMO_KEY,
  validateRecord,
  parseRecords,
  changeRecords,
  backup,
  readBackup,
} from "./records";
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const empty = (): Record => ({
  id: crypto.randomUUID(),
  name: "",
  kind: "piece",
  cost: 0,
  date: today(),
  origin: "",
  notes: "",
  historical: false,
  reserved: false,
  sale: null,
  fees: 0,
  saleDate: "",
  received: "",
});
export default function App() {
  const [uid, setUid] = useState(""),
    [authReady, setAuthReady] = useState(false),
    [denied, setDenied] = useState(false),
    [demo, setDemo] = useState(false),
    [tab, setTab] = useState("Resumo"),
    [records, setRecords] = useState<Record[]>([]),
    [edit, setEdit] = useState<Record | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("Todas"),
    [period, setPeriod] = useState({ start: "", end: "" }),
    [notice, setNotice] = useState(""),
    [quick, setQuick] = useState<{
      record: Record;
      mode: "sale" | "receive";
    } | null>(null),
    [restore, setRestore] = useState<Record[] | null>(null),
    [loadFailed, setLoadFailed] = useState(false);
  const original = useRef<Record | undefined>(undefined);
  const openEdit = (r: Record) => {
    original.current = records.find((x) => x.id === r.id);
    setError("");
    setEdit(r);
  };
  const openQuick = (r: Record, mode: "sale" | "receive") => {
    original.current = r;
    setError("");
    setQuick({ record: r, mode });
  };
  useEffect(
    () =>
      watchUser((u) => {
        setUid(u?.uid || "");
        setAuthReady(true);
      }),
    [],
  );
  useEffect(() => {
    setLoadFailed(false);
    setDenied(false);
    setError("");
    setRecords([]);
    if (demo) {
      const read = () => {
        try {
          setRecords(parseRecords(localStorage.getItem(DEMO_KEY) || "[]"));
          setLoadFailed(false);
        } catch {
          setLoadFailed(true);
          setError(
            "Não foi possível ler os dados locais. Eles foram preservados; restaure uma cópia válida para continuar.",
          );
        }
      };
      read();
      const sync = (e: StorageEvent) => {
        if (e.key === DEMO_KEY) read();
      };
      window.addEventListener("storage", sync);
      return () => window.removeEventListener("storage", sync);
    }
    if (uid && cloudReady)
      return watchRecords(
        uid,
        (loaded) => {
          setRecords(loaded);
          setLoadFailed(false);
          setError("");
        },
        (err) => {
          setRecords([]);
          setLoadFailed(true);
          if (accessDenied(err)) setDenied(true);
          else
            setError(
              err instanceof Error && !("code" in err)
                ? "Há registros inválidos. Não foi possível carregar as contas."
                : cloudMessage(err),
            );
        },
      );
  }, [uid, demo]);
  async function save(r: Record, remove = false): Promise<boolean> {
    if (loadFailed) {
      setError(
        "Os registros não foram carregados. Restaure uma cópia válida antes de continuar.",
      );
      return false;
    }
    setBusy(true);
    setError("");
    try {
      validateRecord(r);
      if (demo) {
        const current = parseRecords(localStorage.getItem(DEMO_KEY) || "[]");
        const next = changeRecords(current, r, original.current, remove);
        localStorage.setItem(DEMO_KEY, JSON.stringify(next));
        setRecords(next);
      } else {
        if (!uid) throw Error("Entre na sua conta.");
        await saveRecord(uid, r, original.current, remove);
      }
      setEdit(null);
      setNotice(remove ? "Registro excluído." : "Registro salvo.");
      return true;
    } catch (err) {
      setError(cloudMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function chooseBackup(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > 10_000_000) throw Error("O arquivo excede 10 MB.");
      setRestore(readBackup(await file.text()));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cópia inválida.");
    }
  }
  const summary = summarize(records, period);
  const ledger = movements(records).filter((r) => inPeriod(r.date, period)),
    pieces = records.filter((r) => r.kind === "piece"),
    available = pieces.filter((r) => r.sale === null),
    sold = pieces.filter((r) => r.sale !== null);
  const leave = () => {
    setDemo(false);
    setRecords([]);
    setEdit(null);
    setQuick(null);
    setError("");
    setNotice("");
    void signOutUser();
  };
  if (!authReady && !demo)
    return (
      <main className="login">
        <div className="brand">
          <Heart /> Conta de Mãe
        </div>
        <p role="status">Carregando…</p>
      </main>
    );
  if (uid && !demo && denied)
    return (
      <main className="login">
        <div className="brand">
          <Heart /> Conta de Mãe
        </div>
        <h1>Conta ainda não autorizada.</h1>
        <p className="intro">
          Peça ao responsável para liberar o acesso informando o código abaixo.
        </p>
        <p>
          <code>{uid}</code>
        </p>
        <button
          className="secondary"
          onClick={() =>
            void navigator.clipboard
              ?.writeText(uid)
              .then(() => setNotice("Código copiado."))
          }
        >
          Copiar código
        </button>
        <button className="secondary" onClick={leave}>
          <LogOut size={16} /> Sair
        </button>
        <p role="status">{notice}</p>
      </main>
    );
  if (!uid && !demo)
    return (
      <main className="login">
        <div className="brand">
          <Heart /> Conta de Mãe
        </div>
        <h1>
          Seu negócio.
          <br />
          Seu cuidado.
          <br />
          Tudo em dia.
        </h1>
        <p className="intro">
          Das peças que chegam às vendas que dão certo.
          <br />
          Um lugar só para acompanhar cada conquista.
        </p>
        <button
          className="primary"
          disabled={!cloudReady || busy}
          onClick={() => {
            setError("");
            setBusy(true);
            signIn()
              .catch((err) => setError(authMessage(err)))
              .finally(() => setBusy(false));
          }}
        >
          Entrar com Google
        </button>
        {!cloudReady && (
          <p>O acesso real aguarda a configuração do Firebase.</p>
        )}
        {emulated && <p>Emuladores locais do Firebase ativos.</p>}
        <button className="secondary" onClick={() => setDemo(true)}>
          Explorar demonstração
        </button>
        <p role="alert">{error}</p>
      </main>
    );
  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <Heart /> Conta de Mãe
        </div>
        <p>Um cuidado com cada conta.</p>
        <nav>
          {[
            [LayoutDashboard, "Resumo"],
            [Package, "Estoque"],
            [Wallet, "Movimentações"],
          ].map(([Icon, label]) => {
            const Symbol = Icon as typeof Heart;
            return (
              <button
                key={String(label)}
                className={tab === label ? "active" : ""}
                onClick={() => setTab(String(label))}
              >
                <Symbol size={20} />
                {String(label)}
              </button>
            );
          })}
        </nav>
        <small>Suas peças. Suas conquistas.</small>
        <button className="secondary" onClick={leave}>
          <LogOut size={16} /> Sair
        </button>
      </aside>
      <main>
        <header>
          <span>SEU NEGÓCIO, COM CARINHO</span>
          <span>{demo ? "DEMONSTRAÇÃO LOCAL" : "MINHA CONTA"}</span>
        </header>
        <div className="title-row">
          <div>
            <h1>{tab === "Resumo" ? "Tudo em seu lugar." : tab}</h1>
            <p className="intro">
              Um pequeno cuidado hoje. Mais tranquilidade amanhã.
            </p>
          </div>
          <button className="primary" onClick={() => openEdit(empty())}>
            <Plus size={18} /> Nova peça
          </button>
        </div>
        {demo && (
          <div className="notice">
            Demonstração: dados guardados apenas neste navegador. Use
            informações fictícias.
          </div>
        )}
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        <section className="toolbar">
          {tab !== "Estoque" && (
            <>
              <label>
                De
                <input
                  aria-label="Data inicial"
                  type="date"
                  max={period.end || undefined}
                  value={period.start}
                  onChange={(e) =>
                    setPeriod({ ...period, start: e.target.value })
                  }
                />
              </label>
              <label>
                Até
                <input
                  aria-label="Data final"
                  type="date"
                  min={period.start || undefined}
                  value={period.end}
                  onChange={(e) =>
                    setPeriod({ ...period, end: e.target.value })
                  }
                />
              </label>
              <button
                className="secondary"
                onClick={() => setPeriod({ start: "", end: "" })}
              >
                Todo o período
              </button>
            </>
          )}
          <button
            className="secondary"
            onClick={() =>
              downloadCsv(
                tab === "Estoque"
                  ? exportPieces(records)
                  : exportMovements(records, period),
                `conta-de-mae-${tab === "Estoque" ? "pecas" : "movimentacoes"}-${today()}.csv`,
              )
            }
          >
            Exportar CSV
          </button>
        </section>
        {tab === "Resumo" && (
          <>
            <section className="cards">
              {[
                ["Recebido", summary.income],
                ["Pagamentos", summary.expense],
                ["Resultado das vendas", summary.profit],
                ["A receber", summary.pending],
              ].map(([label, value]) => (
                <article key={label}>
                  <span>{label}</span>
                  <strong>{money(Number(value))}</strong>
                  <small>
                    {period.start || period.end
                      ? "Período selecionado"
                      : "Todo o período"}
                  </small>
                </article>
              ))}
            </section>
            <div className="cash-summary">
              <strong>
                Saldo das movimentações:{" "}
                {money(summary.income - summary.expense)}
              </strong>
              <span>
                Entradas menos saídas do período. Não representa o saldo da sua
                conta bancária.
              </span>
              {summary.unknown > 0 && (
                <span>
                  {summary.unknown} venda(s) sem custo conhecido ficaram fora do
                  resultado.
                </span>
              )}
            </div>
            <section className="hero">
              <div>
                <span>UM OLHAR PARA O SEU ESTOQUE</span>
                <h2>
                  {available.length}{" "}
                  {available.length === 1
                    ? "peça esperando"
                    : "peças esperando"}
                  <br />
                  uma nova história.
                </h2>
                <p>
                  {money(available.reduce((s, r) => s + (r.cost || 0), 0))} em
                  custos conhecidos no estoque.
                </p>
                <button className="primary" onClick={() => setTab("Estoque")}>
                  Ver minhas peças →
                </button>
              </div>
              <Heart size={110} strokeWidth={1} />
            </section>
            <p className="intro">
              O resultado das vendas considera os custos conhecidos e as taxas.
              Peças sem custo informado não entram nesse resultado. Despesas
              avulsas aparecem nos pagamentos.
            </p>
          </>
        )}
        {tab === "Estoque" && (
          <>
            <input
              className="search"
              placeholder="Buscar uma peça"
              aria-label="Buscar uma peça"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="filters" aria-label="Filtrar estoque">
              {["Todas", "Disponível", "Reservada", "Vendida"].map((value) => (
                <button
                  key={value}
                  aria-pressed={filter === value}
                  className={filter === value ? "primary" : "secondary"}
                  onClick={() => setFilter(value)}
                >
                  {value}
                </button>
              ))}
            </div>
            <section className="items">
              {pieces
                .filter(
                  (r) =>
                    (filter === "Todas" || status(r) === filter) &&
                    (r.name + " " + r.origin + " " + r.notes)
                      .normalize("NFD")
                      .replace(/[\u0300-\u036f]/g, "")
                      .toLowerCase()
                      .includes(
                        search
                          .normalize("NFD")
                          .replace(/[\u0300-\u036f]/g, "")
                          .toLowerCase(),
                      ),
                )
                .map((r) => (
                  <article key={r.id}>
                    <span>
                      {r.sale !== null
                        ? "Vendida"
                        : r.reserved
                          ? "Reservada"
                          : "Disponível"}
                    </span>
                    <h2>{r.name}</h2>
                    <p>
                      Custo: {r.cost === null ? "Não informado" : money(r.cost)}
                    </p>
                    {r.sale !== null && (
                      <p>
                        Resultado:{" "}
                        {profit(r) === null
                          ? "Não calculado"
                          : money(profit(r)!)}
                      </p>
                    )}
                    <div className="piece-actions">
                      {r.sale === null ? (
                        <button
                          className="primary"
                          onClick={() => openQuick(r, "sale")}
                        >
                          Registrar venda
                        </button>
                      ) : !r.received ? (
                        <button
                          className="primary"
                          onClick={() => openQuick(r, "receive")}
                        >
                          Receber pagamento
                        </button>
                      ) : (
                        <span className="paid-label">Pagamento recebido</span>
                      )}
                      <button className="secondary" onClick={() => openEdit(r)}>
                        Detalhes e edição →
                      </button>
                    </div>
                  </article>
                ))}
            </section>
            {!pieces.length && (
              <section className="panel">
                <h2>Sua primeira peça começa aqui</h2>
                <p>
                  Cadastre uma compra ou uma peça que já faz parte do estoque.
                </p>
              </section>
            )}
          </>
        )}
        {tab === "Movimentações" && (
          <>
            <button
              className="secondary"
              onClick={() => openEdit({ ...empty(), kind: "expense" })}
            >
              + Entrada ou despesa avulsa
            </button>
            <section className="panel">
              <h2>Histórico financeiro</h2>
              {ledger.length ? (
                ledger.map((r) => (
                  <div className="ledger" key={r.id}>
                    <div>
                      <strong>{r.name}</strong>
                      <p>{r.date.split("-").reverse().join("/")}</p>
                    </div>
                    <strong>{money(r.value)}</strong>
                  </div>
                ))
              ) : (
                <p>Nenhuma movimentação registrada.</p>
              )}
              <h2>Vendas ainda não recebidas</h2>
              {sold
                .filter((r) => !r.received && inPeriod(r.saleDate, period))
                .map((r) => (
                  <div className="ledger" key={r.id}>
                    <span>
                      {r.name} · {money(r.sale! - r.fees)}
                    </span>
                    <button
                      className="secondary"
                      onClick={() => openQuick(r, "receive")}
                    >
                      Registrar recebimento
                    </button>
                  </div>
                ))}
              <h2>Lançamentos avulsos</h2>
              {records
                .filter((r) => r.kind !== "piece")
                .map((r) => (
                  <button
                    className="secondary"
                    key={r.id}
                    onClick={() => openEdit(r)}
                  >
                    {r.name} · Editar
                  </button>
                ))}
            </section>
          </>
        )}
        <details className="data-tools">
          <summary>Cópias de segurança</summary>
          <p>
            Guarde uma cópia completa dos registros em um arquivo. A restauração
            está disponível na demonstração.
          </p>
          <div className="toolbar">
            <button
              className="secondary"
              disabled={loadFailed}
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob([backup(records)], { type: "application/json" }),
                );
                const a = document.createElement("a");
                a.href = url;
                a.download = `conta-de-mae-copia-${today()}.json`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
            >
              Baixar cópia de segurança
            </button>
            {demo && (
              <label className="file-button">
                Restaurar cópia
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => {
                    void chooseBackup(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
        </details>
        <footer>Conta de Mãe · Um passo de cada vez.</footer>
      </main>
      {quick && (
        <SaleDialog
          key={quick.record.id + quick.mode}
          record={quick.record}
          mode={quick.mode}
          saveError={error}
          onSave={save}
          onClose={() => setQuick(null)}
        />
      )}
      {restore && (
        <Dialog title="Restaurar cópia" onClose={() => setRestore(null)}>
          <h2>Restaurar demonstração?</h2>
          <p>
            A cópia contém {restore.length} registros. Os {records.length}{" "}
            registros locais atuais serão substituídos. Baixe uma cópia antes de
            continuar.
          </p>
          <p>Esta operação afeta somente a demonstração deste navegador.</p>
          <button
            className="primary"
            onClick={() => {
              try {
                localStorage.setItem(DEMO_KEY, JSON.stringify(restore));
                setRecords(restore);
                setLoadFailed(false);
                setRestore(null);
                setError("");
                setNotice("Cópia restaurada.");
              } catch {
                setError("Não há espaço disponível para restaurar a cópia.");
              }
            }}
          >
            Restaurar dados locais
          </button>
          <button className="secondary" onClick={() => setRestore(null)}>
            Cancelar
          </button>
        </Dialog>
      )}
      {edit && (
        <Dialog
          title="Editar registro"
          busy={busy}
          onClose={() => {
            setEdit(null);
            setError("");
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              try {
                const cost = String(f.get("cost"));
                const sale = String(f.get("sale") || "");
                const fees = cents(String(f.get("fees") || "0"));
                const next = {
                  ...edit,
                  name: String(f.get("name")).trim(),
                  cost: cost ? cents(cost) : null,
                  date: String(f.get("date")),
                  origin: String(f.get("origin")),
                  notes: String(f.get("notes")),
                  sale: sale ? cents(sale) : null,
                  fees,
                  saleDate: String(f.get("saleDate") || ""),
                  received: String(f.get("received") || ""),
                  saleChannel: String(f.get("saleChannel") || ""),
                };
                if (
                  next.sale !== null &&
                  next.saleDate < next.date &&
                  !next.historical
                )
                  throw Error("A venda não pode ser anterior à compra.");
                if (!next.name) throw Error("Informe o nome.");
                if (!next.historical && next.cost === null)
                  throw Error("Informe o custo da compra.");
                if (next.sale !== null && !next.saleDate)
                  throw Error("Informe a data da venda.");
                if (next.sale === null) {
                  next.received = "";
                  next.saleDate = "";
                  next.fees = 0;
                  next.saleChannel = "";
                }
                if (next.sale !== null && next.fees > next.sale)
                  throw Error("As taxas não podem exceder a venda.");
                if (next.received && next.received < next.saleDate)
                  throw Error("O recebimento não pode ser anterior à venda.");
                void save(next);
              } catch (err) {
                setError((err as Error).message);
              }
            }}
          >
            <h2>{edit.kind === "piece" ? "Sua peça" : "Lançamento avulso"}</h2>
            <fieldset disabled={busy}>
              {edit.kind !== "piece" && (
                <label>
                  Tipo
                  <select
                    value={edit.kind}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        kind: e.target.value as Record["kind"],
                      })
                    }
                  >
                    <option value="expense">Saída</option>
                    <option value="income">Entrada</option>
                  </select>
                </label>
              )}
              <label>
                Nome
                <input
                  autoFocus
                  name="name"
                  required
                  maxLength={120}
                  defaultValue={edit.name}
                />
              </label>
              <label>
                {edit.kind === "piece"
                  ? "Custo total de aquisição (R$)"
                  : "Valor do lançamento (R$)"}
                <input
                  name="cost"
                  inputMode="decimal"
                  defaultValue={
                    edit.cost === null ? "" : (edit.cost / 100).toFixed(2)
                  }
                />
              </label>
              <label>
                Data
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={edit.date}
                />
              </label>
              {edit.kind === "piece" && (
                <p>
                  Inclua no custo de aquisição o frete da compra e eventuais
                  reparos.
                </p>
              )}
              <label>
                Origem / canal
                <input
                  maxLength={200}
                  name="origin"
                  defaultValue={edit.origin}
                />
              </label>
              {edit.kind === "piece" && (
                <>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={edit.historical}
                      onChange={(e) =>
                        setEdit({ ...edit, historical: e.target.checked })
                      }
                    />
                    Estoque antigo (não gerar saída de caixa)
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={edit.reserved}
                      onChange={(e) =>
                        setEdit({ ...edit, reserved: e.target.checked })
                      }
                    />
                    Reservada
                  </label>
                  <h3>Venda · deixe o valor vazio se ainda não vendeu</h3>
                  <label>
                    Canal da venda
                    <input
                      name="saleChannel"
                      maxLength={200}
                      defaultValue={edit.saleChannel || ""}
                    />
                  </label>
                  <label>
                    Valor vendido (R$)
                    <input
                      name="sale"
                      inputMode="decimal"
                      defaultValue={
                        edit.sale === null ? "" : (edit.sale / 100).toFixed(2)
                      }
                    />
                  </label>
                  <label>
                    Taxas e custos descontados (R$)
                    <input
                      name="fees"
                      inputMode="decimal"
                      defaultValue={(edit.fees / 100).toFixed(2)}
                    />
                  </label>
                  <label>
                    Data da venda
                    <input
                      type="date"
                      name="saleDate"
                      defaultValue={edit.saleDate}
                    />
                  </label>
                  <label>
                    Data do recebimento (vazia = pendente)
                    <input
                      type="date"
                      name="received"
                      defaultValue={edit.received}
                    />
                  </label>
                  <p>
                    Para desfazer uma venda incorreta, apague o valor vendido.
                    Estoque e histórico serão recalculados.
                  </p>
                </>
              )}
              <label>
                Observações
                <textarea
                  maxLength={5000}
                  name="notes"
                  defaultValue={edit.notes}
                />
              </label>
              {error && <p role="alert">{error}</p>}
              <div className="actions">
                <button className="primary" disabled={busy}>
                  {busy ? "Salvando…" : "Salvar registro"}
                </button>
                <button
                  disabled={busy}
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setEdit(null);
                    setError("");
                  }}
                >
                  Cancelar
                </button>
                {records.some((r) => r.id === edit.id) && (
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm("Excluir este registro e suas movimentações?")
                      )
                        void save(edit, true);
                    }}
                  >
                    Excluir
                  </button>
                )}
              </div>
            </fieldset>
          </form>
        </Dialog>
      )}
    </div>
  );
}
