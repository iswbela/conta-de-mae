import { useEffect, useState, useRef } from "react";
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
  type Movement,
  type Record,
  exportPieces,
  downloadCsv,
  presetPeriod,
  today,
} from "./domain";
import Dialog from "./Dialog";
import SaleDialog, { ReceiveDialog } from "./SaleDialog";
import AvulsoDialog from "./AvulsoDialog";
import {
  DEMO_KEY,
  validateRecord,
  parseRecords,
  changeRecords,
  backup,
  readBackup,
} from "./records";
import { type Route, type Tab, tabs, useRoute } from "./navigation";
import { type PeriodChoice, Fab, TabBar } from "./ui";
import Resumo from "./screens/Resumo";
import Estoque from "./screens/Estoque";
import Movimentacoes from "./screens/Movimentacoes";
import Peca from "./screens/Peca";
import EditarPeca from "./screens/EditarPeca";
import Configuracoes from "./screens/Configuracoes";
const empty = (): Record => ({
  id: crypto.randomUUID(),
  name: "",
  kind: "piece",
  cost: null,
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
const tabLabel: { [t in Tab]: string } = {
  resumo: "Resumo",
  estoque: "Estoque",
  movimentacoes: "Movimentações",
};
type Sheet =
  | { type: "sale" | "receive"; record: Record }
  | { type: "avulso"; record: Record; isNew: boolean };
export default function App() {
  const [uid, setUid] = useState(""),
    [email, setEmail] = useState(""),
    [authReady, setAuthReady] = useState(false),
    [denied, setDenied] = useState(false),
    [demo, setDemo] = useState(false),
    [records, setRecords] = useState<Record[]>([]),
    [draft, setDraft] = useState<Record | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [period, setPeriod] = useState<PeriodChoice>(() => ({
      preset: "month",
      ...presetPeriod("month", today()),
    })),
    [notice, setNotice] = useState(""),
    [sheet, setSheet] = useState<Sheet | null>(null),
    [restore, setRestore] = useState<Record[] | null>(null),
    [loadFailed, setLoadFailed] = useState(false),
    [lastTab, setLastTab] = useState<Tab>("estoque");
  const { route, go, back } = useRoute();
  const original = useRef<Record | undefined>(undefined);
  const openSheet = (next: Sheet) => {
    original.current = records.find((x) => x.id === next.record.id);
    setError("");
    setSheet(next);
  };
  useEffect(
    () =>
      watchUser((u) => {
        setUid(u?.uid || "");
        setEmail(u?.email || "");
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
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  // Abas lembram de onde a pessoa veio, para o "voltar" das subtelas.
  useEffect(() => {
    if ((tabs as string[]).includes(route.name)) setLastTab(route.name as Tab);
    if (route.name === "editar") {
      const found = route.id && records.find((r) => r.id === route.id);
      original.current = found || undefined;
      setError("");
      setDraft(found || (route.id ? null : empty()));
    }
    // A edição só recomeça ao entrar na rota, não a cada atualização.
  }, [route]);
  // Ao recarregar direto na edição, os registros chegam depois da rota.
  useEffect(() => {
    if (route.name !== "editar" || !route.id || draft) return;
    const found = records.find((r) => r.id === route.id);
    if (found) {
      original.current = found;
      setDraft(found);
    }
  }, [records]);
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
      original.current = remove ? undefined : r;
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
  const openMovement = (m: Movement) => {
    const r = records.find((x) => x.id === m.recordId);
    if (!r) return;
    if (r.kind === "piece") go({ name: "peca", id: r.id });
    else openSheet({ type: "avulso", record: r, isNew: false });
  };
  const leave = () => {
    setDemo(false);
    setRecords([]);
    setSheet(null);
    setError("");
    setNotice("");
    go({ name: "resumo" }, true);
    void signOutUser();
  };
  if (!authReady && !demo)
    return (
      <main className="gate">
        <p className="gate-brand">Conta de Mãe</p>
        <p role="status">Carregando…</p>
      </main>
    );
  if (uid && !demo && denied)
    return (
      <main className="gate">
        <p className="gate-brand">Conta de Mãe</p>
        <h1>Conta ainda não autorizada.</h1>
        <p>
          Peça ao responsável para liberar o acesso informando o código abaixo.
        </p>
        <code>{uid}</code>
        <button
          className="button secondary"
          onClick={() =>
            void navigator.clipboard
              ?.writeText(uid)
              .then(() => setNotice("Código copiado."))
          }
        >
          Copiar código
        </button>
        <button className="button ghost" onClick={leave}>
          Sair
        </button>
        <p role="status">{notice}</p>
      </main>
    );
  if (!uid && !demo)
    return (
      <main className="gate">
        <p className="gate-brand">Conta de Mãe</p>
        <h1>Seu negócio, tudo em dia.</h1>
        <p>
          Das peças que chegam às vendas que dão certo. Um lugar só para
          acompanhar cada conquista.
        </p>
        <button
          className="button primary"
          disabled={!cloudReady || busy}
          onClick={() => {
            setError("");
            setBusy(true);
            signIn()
              .catch((err) => setError(authMessage(err)))
              .finally(() => setBusy(false));
          }}
        >
          Continuar com Google
        </button>
        {!cloudReady && (
          <p>O acesso real aguarda a configuração do Firebase.</p>
        )}
        {emulated && <p>Emuladores locais do Firebase ativos.</p>}
        <button
          className="button ghost"
          onClick={() => {
            setDemo(true);
            go({ name: "resumo" }, true);
          }}
        >
          Ver demonstração
        </button>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
      </main>
    );
  const backTo = (fallback: Route) => () => back(fallback);
  const piece =
    route.name === "peca"
      ? records.find((r) => r.id === route.id && r.kind === "piece")
      : undefined;
  const alerts = error && !sheet && route.name !== "editar" && (
    <p className="alert" role="alert">
      {error}
    </p>
  );
  const demoBanner = demo && (
    <p className="banner">
      Demonstração: dados guardados apenas neste navegador. Use informações
      fictícias.
    </p>
  );
  let screen;
  switch (route.name) {
    case "resumo":
      screen = (
        <Resumo
          records={records}
          period={period}
          onPeriod={setPeriod}
          go={go}
          onOpenMovement={openMovement}
          banner={
            <>
              {demoBanner}
              {alerts}
            </>
          }
        />
      );
      break;
    case "estoque":
      screen = (
        <Estoque
          records={records}
          section={route.section}
          go={go}
          onReceive={(r) => openSheet({ type: "receive", record: r })}
        />
      );
      break;
    case "movimentacoes":
      screen = (
        <Movimentacoes
          records={records}
          period={period}
          onPeriod={setPeriod}
          go={go}
          onReceive={(r) => openSheet({ type: "receive", record: r })}
          onOpenMovement={openMovement}
        />
      );
      break;
    case "peca":
      screen = piece ? (
        <Peca
          key={"peca-" + piece.id}
          record={piece}
          backLabel={tabLabel[lastTab]}
          onBack={backTo({ name: lastTab })}
          onEdit={() => go({ name: "editar", id: piece.id })}
          onSell={() => openSheet({ type: "sale", record: piece })}
          onReceive={() => openSheet({ type: "receive", record: piece })}
          onSave={(r, remove) => {
            original.current = piece;
            return save(r, remove);
          }}
          onDeleted={() => go({ name: lastTab }, true)}
          busy={busy}
          error={error}
        />
      ) : (
        <Missing onBack={() => go({ name: "estoque" }, true)} />
      );
      break;
    case "editar":
      screen = draft ? (
        <EditarPeca
          key={"editar-" + draft.id}
          record={draft}
          isNew={!route.id}
          busy={busy}
          error={error}
          onCancel={backTo(
            route.id ? { name: "peca", id: route.id } : { name: lastTab },
          )}
          onSave={async (r) => {
            if (!(await save(r))) return;
            if (route.id) back({ name: "peca", id: r.id });
            else go({ name: "peca", id: r.id }, true);
          }}
        />
      ) : (
        <Missing onBack={() => go({ name: "estoque" }, true)} />
      );
      break;
    case "configuracoes":
      screen = (
        <Configuracoes
          demo={demo}
          email={email}
          loadFailed={loadFailed}
          onBack={backTo({ name: "resumo" })}
          onBackup={() => {
            const url = URL.createObjectURL(
              new Blob([backup(records)], { type: "application/json" }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = `conta-de-mae-copia-${today()}.json`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
          onExportPieces={() =>
            downloadCsv(
              exportPieces(records),
              `conta-de-mae-pecas-${today()}.csv`,
            )
          }
          onRestore={(file) => void chooseBackup(file)}
          onSignOut={leave}
        />
      );
      break;
  }
  const isTab = (tabs as string[]).includes(route.name);
  return (
    <div className="app">
      {!isTab && alerts && route.name !== "peca" && (
        <div className="screen-alerts">{alerts}</div>
      )}
      {screen}
      {isTab && (
        <>
          {route.name === "movimentacoes" ? (
            <Fab
              label="Despesa ou entrada"
              onClick={() =>
                openSheet({
                  type: "avulso",
                  record: { ...empty(), kind: "expense" },
                  isNew: true,
                })
              }
            />
          ) : (
            <Fab label="Nova peça" onClick={() => go({ name: "editar" })} />
          )}
          <TabBar
            current={route.name as Tab}
            onSelect={(tab) => go({ name: tab }, tab === route.name)}
          />
        </>
      )}
      <p className="toast" role="status">
        {notice}
      </p>
      {sheet?.type === "sale" && (
        <SaleDialog
          key={sheet.type + "-" + sheet.record.id}
          record={sheet.record}
          saveError={error}
          onSave={save}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.type === "receive" && (
        <ReceiveDialog
          key={sheet.type + "-" + sheet.record.id}
          record={sheet.record}
          saveError={error}
          onSave={save}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.type === "avulso" && (
        <AvulsoDialog
          key={sheet.type + "-" + sheet.record.id}
          record={sheet.record}
          isNew={sheet.isNew}
          busy={busy}
          saveError={error}
          onSave={save}
          onClose={() => setSheet(null)}
        />
      )}
      {restore && (
        <Dialog
          title="Restaurar demonstração?"
          description={`A cópia contém ${restore.length} registros. Os ${records.length} registros locais atuais serão substituídos. Baixe uma cópia antes de continuar.`}
          onClose={() => setRestore(null)}
        >
          <p className="footnote">
            Esta operação afeta somente a demonstração deste navegador.
          </p>
          <div className="sheet-actions">
            <button
              className="button primary"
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
            <button className="button ghost" onClick={() => setRestore(null)}>
              Cancelar
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
function Missing({ onBack }: { onBack: () => void }) {
  return (
    <main className="screen">
      <div className="card">
        <p className="empty">
          Esta peça não foi encontrada. Ela pode ter sido excluída.
        </p>
      </div>
      <button type="button" className="button secondary" onClick={onBack}>
        Ir para o Estoque
      </button>
    </main>
  );
}
