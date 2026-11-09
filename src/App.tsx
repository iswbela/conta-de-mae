import { useEffect, useState, useRef } from "react";
import {
  cloudReady,
  watchUser,
  signOutUser,
  watchRecords,
  saveRecord,
  watchStores,
  saveStore as saveCloudStore,
  watchProfile,
  saveProfile,
  watchAdmin,
  saveUsage,
  logChange,
} from "./cloud";
import { accessDenied, cloudMessage } from "./firebaseErrors";
import {
  type Movement,
  type Profile,
  type Record,
  type Store,
  exportPieces,
  downloadCsv,
  presetPeriod,
  today,
  missingCost,
  reviewDue,
} from "./domain";
import Dialog from "./Dialog";
import SaleDialog, { ReceiveDialog } from "./SaleDialog";
import AvulsoDialog from "./AvulsoDialog";
import CostReview, { type Phase, reviewKey } from "./CostReview";
import StockReminder, { stockKey } from "./StockReminder";
import {
  DEMO_KEY,
  DEMO_PROFILE_KEY,
  DEMO_STORES_KEY,
  parseProfile,
  validateProfile,
  validateRecord,
  validateStore,
  assertStoreFree,
  migrateStores,
  parseRecords,
  parseStores,
  changeRecords,
  backup,
  readBackup,
} from "./records";
import { type Route, type Tab, routeHash, tabs, useRoute } from "./navigation";
import { type PeriodChoice, Fab, SideNav, TabBar } from "./ui";
import Resumo from "./screens/Resumo";
import Estoque from "./screens/Estoque";
import Movimentacoes from "./screens/Movimentacoes";
import Peca from "./screens/Peca";
import EditarPeca from "./screens/EditarPeca";
import Configuracoes from "./screens/Configuracoes";
import Lojas from "./screens/Lojas";
import Uso from "./screens/Uso";
import Login, { BrandShell, PENDING_ENJOEI_KEY } from "./screens/Login";
import EnjoeiSyncDialog from "./EnjoeiSyncDialog";
import ScreenStage from "./ScreenStage";
import { type Via, describeChange } from "./changeLog";
import {
  type UsageEvent,
  flushUsage,
  recordEvents,
  screenEvent,
  startUsage,
  track,
} from "./usage";
import {
  type PhotoItem,
  PhotoContext,
  cloudPhotos,
  demoPhotos,
  removePhotos,
  syncPhotos,
} from "./photos";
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
  | { type: "avulso"; record: Record; isNew: boolean }
  | { type: "enjoei" }
  | { type: "stock" }
  | { type: "review"; ids: string[]; start?: Phase };
// O aviso de estoque é aberto pelo app; os demais, pela pessoa.
const sheetEvent: { [t in Exclude<Sheet["type"], "review">]: UsageEvent } = {
  sale: "painel_venda",
  receive: "painel_recebimento",
  avulso: "painel_avulso",
  enjoei: "painel_enjoei",
  stock: "aviso_estoque",
};
export default function App() {
  const [uid, setUid] = useState(""),
    [email, setEmail] = useState(""),
    [google, setGoogle] = useState(false),
    [authReady, setAuthReady] = useState(false),
    [denied, setDenied] = useState(false),
    [admin, setAdmin] = useState<boolean | null>(null),
    [demo, setDemo] = useState(false),
    [records, setRecords] = useState<Record[]>([]),
    [stores, setStores] = useState<Store[]>([]),
    [enjoei, setEnjoei] = useState(""),
    [reminderOff, setReminderOff] = useState(false),
    [stockOff, setStockOff] = useState(false),
    [profileLoaded, setProfileLoaded] = useState(false),
    [loaded, setLoaded] = useState({ records: false, stores: false }),
    [draft, setDraft] = useState<Record | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [period, setPeriod] = useState<PeriodChoice>(() => ({
      preset: "month",
      ...presetPeriod("month", today()),
    })),
    [notice, setNotice] = useState(""),
    [sheet, setSheet] = useState<Sheet | null>(null),
    [restore, setRestore] = useState<{
      records: Record[];
      stores: Store[];
    } | null>(null),
    [loadFailed, setLoadFailed] = useState(false),
    [lastTab, setLastTab] = useState<Tab>("estoque"),
    [day, setDay] = useState(today);
  const { route, go, back } = useRoute();
  const original = useRef<Record | undefined>(undefined);
  const photos = demo ? demoPhotos : cloudPhotos;
  const photoOwner = demo ? null : uid;
  const migrated = useRef(false);
  // Conta e dia em que o aviso de peças sem valor de compra já foi conferido
  // nesta abertura do app: fechado pelo X, só volta ao recarregar.
  const offered = useRef(""),
    stockOffered = useRef("");
  const openSheet = (next: Sheet) => {
    if ("record" in next)
      original.current = records.find((x) => x.id === next.record.id);
    setError("");
    // A revisão de custos abre sozinha (aviso) ou pelo cartão (painel).
    track(
      next.type === "review"
        ? next.start
          ? "painel_custos"
          : "aviso_custos"
        : sheetEvent[next.type],
    );
    setSheet(next);
  };
  useEffect(
    () =>
      watchUser((u) => {
        setUid(u?.uid || "");
        setEmail(u?.email || "");
        setGoogle(!!u?.providerData.some((p) => p.providerId === "google.com"));
        setAuthReady(true);
      }),
    [],
  );
  useEffect(() => watchAdmin(setAdmin), []);
  // Uso do app: só na conta real e liberada. A demonstração não registra
  // nada. Sair da tela envia o que está pendente; voltar depois de meia hora
  // conta como nova abertura.
  useEffect(() => {
    if (demo || !uid || denied || !cloudReady) return;
    const stop = startUsage((on, counts) => saveUsage(uid, on, counts));
    const opened = () =>
      track(
        matchMedia("(min-width: 1024px)").matches
          ? "abertura_computador"
          : "abertura_celular",
      );
    opened();
    let hiddenAt = 0;
    const visibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        flushUsage();
      } else if (hiddenAt && Date.now() - hiddenAt > 30 * 60_000) opened();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      stop();
    };
  }, [uid, demo, denied]);
  const address = routeHash(route);
  useEffect(() => {
    const event = screenEvent(route);
    if (event) track(event);
  }, [uid, demo, denied, address]);
  useEffect(() => {
    if (error) track("erro_exibido");
  }, [error]);
  useEffect(() => {
    setLoadFailed(false);
    setDenied(false);
    setError("");
    setRecords([]);
    setStores([]);
    setEnjoei("");
    setReminderOff(false);
    setStockOff(false);
    setProfileLoaded(false);
    setLoaded({ records: false, stores: false });
    migrated.current = false;
    if (demo) {
      try {
        const p = parseProfile(localStorage.getItem(DEMO_PROFILE_KEY));
        setEnjoei(p.enjoei);
        setReminderOff(!!p.costReminderOff);
        setStockOff(!!p.stockReminderOff);
      } catch {
        // Perfil inválido na demonstração: começa vazio.
      }
      setProfileLoaded(true);
      const read = () => {
        try {
          setRecords(parseRecords(localStorage.getItem(DEMO_KEY) || "[]"));
          setStores(parseStores(localStorage.getItem(DEMO_STORES_KEY) || "[]"));
          setLoaded({ records: true, stores: true });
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
        if (e.key === DEMO_KEY || e.key === DEMO_STORES_KEY) read();
      };
      window.addEventListener("storage", sync);
      return () => window.removeEventListener("storage", sync);
    }
    if (!uid || !cloudReady) return;
    const fail = (err: unknown) => {
      setLoadFailed(true);
      if (accessDenied(err)) setDenied(true);
      else
        setError(
          err instanceof Error && !("code" in err)
            ? "Há registros inválidos. Não foi possível carregar as contas."
            : cloudMessage(err),
        );
    };
    const stopRecords = watchRecords(
      uid,
      (next) => {
        setRecords(next);
        setLoaded((l) => ({ ...l, records: true }));
        setLoadFailed(false);
        setError("");
      },
      (err) => {
        setRecords([]);
        fail(err);
      },
    );
    const stopStores = watchStores(
      uid,
      (next) => {
        setStores(next);
        setLoaded((l) => ({ ...l, stores: true }));
      },
      fail,
    );
    const stopProfile = watchProfile(
      uid,
      (p) => {
        setEnjoei(p.enjoei);
        setReminderOff(!!p.costReminderOff);
        setStockOff(!!p.stockReminderOff);
        setProfileLoaded(true);
      },
      fail,
    );
    return () => {
      stopRecords();
      stopStores();
      stopProfile();
    };
  }, [uid, demo]);
  // Uma vez por sessão: cria lojas a partir dos textos de origem e canal
  // que ainda não têm vínculo. Os textos continuam guardados.
  useEffect(() => {
    if (!loaded.records || !loaded.stores || loadFailed || migrated.current)
      return;
    migrated.current = true;
    const change = migrateStores(records, stores);
    if (!change.stores.length && !change.records.length) return;
    void (async () => {
      try {
        if (demo) {
          const changed = new Map(change.records.map((r) => [r.id, r]));
          const nextRecords = records.map((r) => changed.get(r.id) ?? r);
          const nextStores = [...stores, ...change.stores];
          localStorage.setItem(DEMO_STORES_KEY, JSON.stringify(nextStores));
          localStorage.setItem(DEMO_KEY, JSON.stringify(nextRecords));
          setStores(nextStores);
          setRecords(nextRecords);
        } else {
          for (const store of change.stores) await saveCloudStore(uid, store);
          for (const r of change.records)
            await saveRecord(
              uid,
              r,
              records.find((x) => x.id === r.id),
            );
        }
        if (change.stores.length)
          setNotice(
            change.stores.length === 1
              ? "1 loja criada a partir dos seus registros."
              : `${change.stores.length} lojas criadas a partir dos seus registros.`,
          );
      } catch (err) {
        setError(cloudMessage(err));
      }
    })();
  }, [loaded, loadFailed]);
  // Com o app aberto de um dia para o outro, a volta à tela conta como uma
  // nova abertura.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") setDay(today());
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  // Avisos ao abrir o app, um depois do outro, cada um conferido uma vez por
  // abertura e por dia: primeiro as peças sem valor de compra (só se houver
  // alguma), depois atualizar o estoque pelo Enjoei. Cada um pula se estiver
  // desativado ou se neste navegador a pessoa pediu para lembrar amanhã.
  useEffect(() => {
    const owner = demo ? "demo" : uid;
    if (!owner || !loaded.records || !profileLoaded || loadFailed) return;
    if (sheet || restore || route.name === "editar") return;
    const due = (key: string) => {
      try {
        return reviewDue(localStorage.getItem(key), day);
      } catch {
        // Sem armazenamento, o aviso aparece a cada abertura.
        return true;
      }
    };
    if (offered.current !== owner + day) {
      offered.current = owner + day;
      const pending = missingCost(records);
      if (!reminderOff && pending.length && due(reviewKey(owner)))
        return openSheet({ type: "review", ids: pending.map((r) => r.id) });
    }
    if (stockOffered.current !== owner + day) {
      stockOffered.current = owner + day;
      if (!stockOff && due(stockKey(owner))) openSheet({ type: "stock" });
    }
  }, [
    uid,
    demo,
    loaded.records,
    profileLoaded,
    loadFailed,
    reminderOff,
    stockOff,
    day,
    sheet,
    restore,
    route,
  ]);
  // Lembrar amanhã: guarda o dia neste navegador e fecha o aviso.
  const snooze = (key: (owner: string) => string, event: UsageEvent) => () => {
    track(event);
    try {
      localStorage.setItem(key(demo ? "demo" : uid), today());
    } catch {
      // Sem armazenamento, o aviso volta na próxima abertura.
    }
    setSheet(null);
  };
  const reviewCosts = () =>
    openSheet({
      type: "review",
      ids: missingCost(records).map((r) => r.id),
      start: "review",
    });
  // O @ informado ao criar a conta só pode ser gravado depois da liberação.
  useEffect(() => {
    if (demo || !uid || !profileLoaded) return;
    let pending = "";
    try {
      pending = localStorage.getItem(PENDING_ENJOEI_KEY) || "";
      localStorage.removeItem(PENDING_ENJOEI_KEY);
    } catch {
      return;
    }
    if (pending && !enjoei) void saveEnjoei(pending);
  }, [profileLoaded]);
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
  // via: por onde veio a gravação. As da atualização pelo Enjoei são em lote
  // e não contam como ações da pessoa no uso do app, mas entram no registro
  // das peças como as outras.
  async function save(
    r: Record,
    remove = false,
    via: Via = "app",
  ): Promise<boolean> {
    if (loadFailed) {
      setError(
        "Os registros não foram carregados. Restaure uma cópia válida antes de continuar.",
      );
      return false;
    }
    setBusy(true);
    setError("");
    const before = original.current;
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
      if (via !== "enjoei")
        recordEvents(before, r, remove).forEach((e) => track(e));
      // A demonstração não registra nada.
      const change = demo ? null : describeChange(before, r, remove, via);
      if (change) logChange(uid, change);
      setNotice(remove ? "Registro excluído." : "Registro salvo.");
      return true;
    } catch (err) {
      setError(cloudMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function saveStore(store: Store, remove = false): Promise<boolean> {
    if (loadFailed) {
      setError(
        "Os registros não foram carregados. Restaure uma cópia válida antes de continuar.",
      );
      return false;
    }
    setBusy(true);
    setError("");
    try {
      validateStore(store);
      if (remove) assertStoreFree(store, records);
      if (demo) {
        const current = parseStores(
          localStorage.getItem(DEMO_STORES_KEY) || "[]",
        );
        const next = [
          ...current.filter((s) => s.id !== store.id),
          ...(remove ? [] : [store]),
        ];
        localStorage.setItem(DEMO_STORES_KEY, JSON.stringify(next));
        setStores(next);
      } else {
        if (!uid) throw Error("Entre na sua conta.");
        await saveCloudStore(uid, store, remove);
      }
      if (!remove) track("loja_salva");
      setNotice(remove ? "Loja excluída." : "Loja salva.");
      return true;
    } catch (err) {
      setError(cloudMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }
  // O documento do perfil é gravado inteiro: cada ajuste leva os demais.
  // Os lembretes só vão junto quando desativados, para o @ continuar
  // gravando com regras que ainda não conhecem esses campos.
  const profileWith = (
    handle: string,
    cost: boolean,
    stock: boolean,
  ): Profile => ({
    enjoei: handle,
    ...(cost ? { costReminderOff: true } : {}),
    ...(stock ? { stockReminderOff: true } : {}),
  });
  async function saveReminder(
    kind: "cost" | "stock",
    off: boolean,
  ): Promise<boolean> {
    setError("");
    try {
      const next = profileWith(
        enjoei,
        kind === "cost" ? off : reminderOff,
        kind === "stock" ? off : stockOff,
      );
      validateProfile(next);
      if (demo) localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(next));
      else {
        if (!uid) throw Error("Entre na sua conta.");
        await saveProfile(uid, next);
      }
      (kind === "cost" ? setReminderOff : setStockOff)(off);
      setNotice(off ? "Aviso desativado." : "Aviso ativado.");
      return true;
    } catch (err) {
      setError(cloudMessage(err));
      return false;
    }
  }
  async function saveEnjoei(handle: string): Promise<boolean> {
    setError("");
    try {
      const next = profileWith(handle, reminderOff, stockOff);
      validateProfile(next);
      if (demo) localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(next));
      else {
        if (!uid) throw Error("Entre na sua conta.");
        await saveProfile(uid, next);
      }
      setEnjoei(handle);
      setNotice(
        handle ? "Perfil do Enjoei salvo." : "Perfil do Enjoei removido.",
      );
      return true;
    } catch (err) {
      setError(cloudMessage(err));
      return false;
    }
  }
  // Gravações em sequência da atualização pelo Enjoei: cada uma confere a
  // versão que o painel leu.
  function saveSynced(
    r: Record,
    previous: Record | undefined,
    pending: PhotoItem[],
  ) {
    original.current = previous;
    return savePiece(r, pending, [], "enjoei");
  }
  // Fotos novas sobem antes do registro; as retiradas saem depois.
  async function savePiece(
    r: Record,
    pending: { path: string; blob?: Blob }[],
    removed: string[],
    via: Via = "app",
  ) {
    const fresh = pending.filter(
      (p): p is { path: string; blob: Blob } => !!p.blob,
    );
    if (!photos) {
      if (fresh.length) {
        setError("As fotos ainda não estão disponíveis nesta conta.");
        return false;
      }
      return save(r, false, via);
    }
    setBusy(true);
    try {
      return await syncPhotos(photos, fresh, removed, () =>
        save(r, false, via),
      );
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
    setStores([]);
    setSheet(null);
    setError("");
    setNotice("");
    go({ name: "resumo" }, true);
    void signOutUser();
  };
  if (!authReady && !demo)
    return (
      <BrandShell>
        <p className="login-note" role="status">
          Carregando…
        </p>
      </BrandShell>
    );
  if (uid && !demo && denied)
    return (
      <BrandShell>
        <h2>Conta ainda não autorizada</h2>
        <p className="login-note">
          Peça ao responsável para liberar o acesso informando o código abaixo.
        </p>
        <code className="uid">{uid}</code>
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
        <p className="login-info" role="status">
          {notice}
        </p>
      </BrandShell>
    );
  if (!uid && !demo)
    return (
      <Login
        onDemo={() => {
          setDemo(true);
          go({ name: "resumo" }, true);
        }}
      />
    );
  const backTo = (fallback: Route) => () => back(fallback);
  const choosePeriod = (p: PeriodChoice) => {
    track("periodo_alterado");
    setPeriod(p);
  };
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
          stores={stores}
          period={period}
          onPeriod={choosePeriod}
          go={go}
          onOpenMovement={openMovement}
          onReviewCosts={reviewCosts}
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
          stores={stores}
          section={route.section}
          go={go}
          onReviewCosts={reviewCosts}
          onReceive={(r) => openSheet({ type: "receive", record: r })}
          onSync={() => openSheet({ type: "enjoei" })}
        />
      );
      break;
    case "movimentacoes":
      screen = (
        <Movimentacoes
          records={records}
          stores={stores}
          period={period}
          onPeriod={choosePeriod}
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
          stores={stores}
          owner={photoOwner}
          onAddPhotos={(items) => {
            original.current = piece;
            void savePiece(
              {
                ...piece,
                photos: [...(piece.photos ?? []), ...items.map((i) => i.path)],
              },
              items,
              [],
            );
          }}
          onPhotoError={setError}
          backLabel={tabLabel[lastTab]}
          onBack={backTo({ name: lastTab })}
          onEdit={() => go({ name: "editar", id: piece.id })}
          onSell={() => openSheet({ type: "sale", record: piece })}
          onReceive={() => openSheet({ type: "receive", record: piece })}
          onSave={async (r, remove) => {
            original.current = piece;
            const ok = await save(r, remove);
            // Sem a peça, as fotos dela não têm mais uso.
            if (ok && remove && photos)
              await removePhotos(photos, piece.photos ?? []);
            return ok;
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
          stores={stores}
          owner={photoOwner}
          onSaveStore={saveStore}
          isNew={!route.id}
          busy={busy}
          error={error}
          onCancel={backTo(
            route.id ? { name: "peca", id: route.id } : { name: lastTab },
          )}
          onSave={async (r, pending, removed, imported) => {
            const via = imported ? "link" : "app";
            if (!(await savePiece(r, pending, removed, via))) return;
            if (route.id) back({ name: "peca", id: r.id });
            else go({ name: "peca", id: r.id }, true);
          }}
        />
      ) : (
        <Missing onBack={() => go({ name: "estoque" }, true)} />
      );
      break;
    case "lojas":
      screen = (
        <Lojas
          stores={stores}
          records={records}
          onBack={backTo({ name: "configuracoes" })}
          onSave={saveStore}
          busy={busy}
          error={error}
          banner={alerts}
        />
      );
      break;
    case "configuracoes":
      screen = (
        <Configuracoes
          demo={demo}
          email={email}
          google={google}
          storeCount={stores.length}
          onStores={() => go({ name: "lojas" })}
          admin={admin === true && !demo}
          onUsage={() => go({ name: "uso" })}
          enjoei={enjoei}
          onSaveEnjoei={saveEnjoei}
          reminders={{ cost: reminderOff, stock: stockOff }}
          onSaveReminder={saveReminder}
          saveError={error}
          loadFailed={loadFailed}
          onBack={backTo({ name: "resumo" })}
          onBackup={() => {
            track("copia_baixada");
            const url = URL.createObjectURL(
              new Blob([backup(records, stores)], {
                type: "application/json",
              }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = `conta-de-mae-copia-${today()}.json`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
          onExportPieces={() => {
            track("exportacao");
            downloadCsv(
              exportPieces(records),
              `conta-de-mae-pecas-${today()}.csv`,
            );
          }}
          onRestore={(file) => void chooseBackup(file)}
          onSignOut={leave}
          banner={
            <>
              {demoBanner}
              {alerts}
            </>
          }
        />
      );
      break;
    case "uso":
      // A regra do Firestore é o que protege a leitura; aqui só a tela.
      screen =
        admin && !demo ? (
          <Uso uid={uid} onBack={backTo({ name: "configuracoes" })} />
        ) : (
          <main className="screen alone">
            <div className="card">
              <p className="empty">
                {admin === null && !demo
                  ? "Carregando…"
                  : "Esta tela é só para a administradora do app."}
              </p>
            </div>
            <button
              type="button"
              className="button secondary"
              onClick={() => go({ name: "resumo" }, true)}
            >
              Ir para o Resumo
            </button>
          </main>
        );
      break;
  }
  const isTab = (tabs as string[]).includes(route.name);
  const newMovement = () =>
    openSheet({
      type: "avulso",
      record: { ...empty(), kind: "expense" },
      isNew: true,
    });
  return (
    <PhotoContext.Provider value={photos}>
      <div className="app">
        <SideNav
          current={
            isTab
              ? (route.name as Tab)
              : route.name === "configuracoes" ||
                  route.name === "lojas" ||
                  route.name === "uso"
                ? "configuracoes"
                : lastTab
          }
          demo={demo}
          onSelect={(tab) => go({ name: tab }, tab === route.name)}
          onNewPiece={() => go({ name: "editar" })}
          onNewMovement={newMovement}
          onSettings={() =>
            go({ name: "configuracoes" }, route.name === "configuracoes")
          }
        />
        <ScreenStage route={route}>{screen}</ScreenStage>
        {isTab && (
          <>
            {route.name === "movimentacoes" ? (
              <Fab label="Despesa ou entrada" onClick={newMovement} />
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
            stores={stores}
            onSaveStore={saveStore}
            saveError={error}
            onSave={save}
            onClose={() => setSheet(null)}
          />
        )}
        {sheet?.type === "receive" && (
          <ReceiveDialog
            key={sheet.type + "-" + sheet.record.id}
            record={sheet.record}
            stores={stores}
            saveError={error}
            onSave={save}
            onClose={() => setSheet(null)}
          />
        )}
        {sheet?.type === "enjoei" && (
          <EnjoeiSyncDialog
            handle={enjoei}
            records={records}
            stores={stores}
            saveError={error}
            onSaveHandle={saveEnjoei}
            onSaveStore={saveStore}
            onSave={saveSynced}
            onClose={() => setSheet(null)}
          />
        )}
        {sheet?.type === "review" && (
          <CostReview
            ids={sheet.ids}
            start={sheet.start}
            onSnooze={snooze(reviewKey, "aviso_custos_adiado")}
            records={records}
            stores={stores}
            busy={busy}
            saveError={error}
            onSave={(r, previous) => {
              original.current = previous;
              return save(r);
            }}
            onClose={() => {
              setSheet(null);
              setError("");
            }}
          />
        )}
        {sheet?.type === "stock" && (
          <StockReminder
            handle={enjoei}
            onUpdate={() => {
              track("aviso_estoque_aceito");
              openSheet({ type: "enjoei" });
            }}
            onSnooze={snooze(stockKey, "aviso_estoque_adiado")}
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
            description={`A cópia contém ${restore.records.length} registros e ${restore.stores.length} lojas. Os ${records.length} registros e ${stores.length} lojas locais atuais serão substituídos. Baixe uma cópia antes de continuar.`}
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
                    localStorage.setItem(
                      DEMO_KEY,
                      JSON.stringify(restore.records),
                    );
                    localStorage.setItem(
                      DEMO_STORES_KEY,
                      JSON.stringify(restore.stores),
                    );
                    setRecords(restore.records);
                    setStores(restore.stores);
                    migrated.current = false;
                    setLoaded({ records: true, stores: true });
                    setLoadFailed(false);
                    setRestore(null);
                    setError("");
                    setNotice("Cópia restaurada.");
                  } catch {
                    setError(
                      "Não há espaço disponível para restaurar a cópia.",
                    );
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
    </PhotoContext.Provider>
  );
}
function Missing({ onBack }: { onBack: () => void }) {
  return (
    <main className="screen alone">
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
