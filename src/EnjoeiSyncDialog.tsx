import { useEffect, useState } from "react";
import Dialog from "./Dialog";
import {
  type Record,
  type Store,
  cents,
  fieldValue,
  money,
  today,
} from "./domain";
import {
  type Listing,
  BAD_HANDLE,
  enjoeiHandle,
  importPhoto,
  importPiece,
  importProfile,
  importSites,
} from "./importar";
import {
  type SyncPlan,
  ENJOEI_STORE,
  enjoeiStore,
  linkRecord,
  planSync,
  recordFromListing,
  syncWork,
  unlinkRecord,
} from "./enjoeiSync";
import { createSale } from "./records";
import {
  type PhotoItem,
  MAX_PHOTOS,
  compress,
  photoPath,
  usePhotos,
} from "./photos";
import { DateChoice, MoneyField, Thumb } from "./ui";
type Step =
  | { name: "handle" }
  | { name: "loading" }
  | { name: "summary"; plan: SyncPlan; total: number }
  | { name: "gone"; plan: SyncPlan; index: number }
  | { name: "adding"; plan: SyncPlan; text: string }
  | { name: "done" }
  | { name: "failed"; message: string };
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
// Atualiza o estoque a partir do perfil no Enjoei: pergunta o que houve com
// as peças cujo anúncio sumiu e cadastra os anúncios novos com fotos.
export default function EnjoeiSyncDialog({
  handle,
  records,
  stores,
  owner,
  saveError,
  onSaveHandle,
  onSaveStore,
  onSave,
  onClose,
}: {
  handle: string;
  records: Record[];
  stores: Store[];
  owner: string | null;
  saveError: string;
  onSaveHandle: (handle: string) => Promise<boolean>;
  onSaveStore: (s: Store) => Promise<boolean>;
  onSave: (
    next: Record,
    original: Record | undefined,
    pending: PhotoItem[],
  ) => Promise<boolean>;
  onClose: () => void;
}) {
  const photos = usePhotos();
  const [step, setStep] = useState<Step>(
      handle ? { name: "loading" } : { name: "handle" },
    ),
    [typed, setTyped] = useState(""),
    [nick, setNick] = useState(handle),
    [problem, setProblem] = useState(""),
    [busy, setBusy] = useState(false),
    [storeId, setStoreId] = useState(""),
    [done, setDone] = useState({
      sold: 0,
      removed: 0,
      added: 0,
      linked: 0,
      photos: 0,
      later: 0,
      failed: 0,
      noPhoto: 0,
    });
  const count = (key: keyof typeof done) =>
    setDone((d) => ({ ...d, [key]: d[key] + 1 }));
  // Versão mais recente do registro, para não sobrescrever outra mudança.
  const latest = (r: Record) => records.find((x) => x.id === r.id) ?? r;
  async function load(nick: string) {
    setNick(nick);
    setStep({ name: "loading" });
    setProblem("");
    try {
      const { listings } = await importProfile(nick);
      const plan = planSync(records, listings);
      let store = enjoeiStore(stores);
      if (!store && syncWork(plan)) {
        if (!(await onSaveStore(ENJOEI_STORE)))
          throw Error("Não foi possível criar a loja Enjoei. Tente de novo.");
        store = ENJOEI_STORE;
      }
      setStoreId(store?.id ?? "");
      setStep({ name: "summary", plan, total: listings.length });
    } catch (err) {
      setStep({ name: "failed", message: (err as Error).message });
    }
  }
  useEffect(() => {
    if (handle) void load(handle);
  }, []);
  const next = (plan: SyncPlan, index: number) => {
    setProblem("");
    if (index < plan.gone.length) setStep({ name: "gone", plan, index });
    else void add(plan);
  };
  // Vincula as peças de mesmo nome, completa as fotos que faltam e cadastra
  // os anúncios novos.
  async function add(plan: SyncPlan) {
    const total =
      plan.matched.length + plan.photoless.length + plan.fresh.length;
    let n = 0;
    for (const { record, listing } of plan.matched) {
      setStep({
        name: "adding",
        plan,
        text: `Vinculando peça ${++n} de ${total}…`,
      });
      const base = latest(record);
      const items = base.photos?.length
        ? []
        : await listingPhotos(listing, base.id);
      const linked = linkRecord(
        base,
        listing,
        storeId,
        items.map((p) => p.path),
      );
      if (await onSave(linked, base, items)) {
        count("linked");
        if (!linked.photos?.length) count("noPhoto");
      } else count("failed");
    }
    for (const { record, listing } of plan.photoless) {
      setStep({
        name: "adding",
        plan,
        text: `Buscando fotos da peça ${++n} de ${total}…`,
      });
      const base = latest(record);
      if (base.photos?.length) continue;
      const items = await listingPhotos(listing, base.id);
      if (!items.length) {
        count("noPhoto");
        continue;
      }
      const photos = items.map((p) => p.path);
      if (await onSave({ ...base, photos }, base, items)) count("photos");
      else count("failed");
    }
    for (const listing of plan.fresh) {
      setStep({
        name: "adding",
        plan,
        text: `Trazendo peça ${++n} de ${total}…`,
      });
      const id = crypto.randomUUID();
      const items = await listingPhotos(listing, id);
      const record = recordFromListing(
        listing,
        storeId,
        id,
        items.map((p) => p.path),
      );
      if (await onSave(record, undefined, items)) {
        count("added");
        if (!items.length) count("noPhoto");
      } else count("failed");
    }
    setStep({ name: "done" });
  }
  // Fotos do anúncio, comprimidas e prontas para subir. Se o anúncio
  // completo falhar, fica ao menos a foto de capa da lista.
  async function listingPhotos(listing: Listing, id: string) {
    if (!photos) return [];
    let urls: string[] = [];
    try {
      const found = await importPiece(
        importSites[0],
        `https://www.enjoei.com.br/p/${listing.slug}`,
      );
      urls = found.photos.slice(0, MAX_PHOTOS);
    } catch {
      // Segue com a capa, se houver.
    }
    if (!urls.length && listing.photo) urls = [listing.photo];
    const items: PhotoItem[] = [];
    for (const url of urls) {
      try {
        const blob = await compress(await importPhoto(url));
        items.push({ path: photoPath(owner, id), blob });
      } catch {
        // Sem esta foto; as outras seguem.
      }
    }
    return items;
  }
  const working = busy || step.name === "loading" || step.name === "adding";
  let body;
  switch (step.name) {
    case "handle":
      body = (
        <form
          className="sheet-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setProblem("");
            const typedNick = enjoeiHandle(typed);
            if (!typedNick) return setProblem(BAD_HANDLE);
            setBusy(true);
            const ok = await onSaveHandle(typedNick);
            setBusy(false);
            if (ok) void load(typedNick);
          }}
        >
          <fieldset className="group" disabled={busy}>
            <HandleField value={typed} onChange={setTyped} />
            {(problem || saveError) && (
              <p className="alert" role="alert">
                {problem || saveError}
              </p>
            )}
            <div className="sheet-actions">
              <button className="button primary">
                {busy ? "Guardando…" : "Continuar"}
              </button>
            </div>
          </fieldset>
        </form>
      );
      break;
    case "loading":
      body = (
        <p className="sync-status" role="status">
          Buscando seus anúncios no Enjoei…
        </p>
      );
      break;
    case "failed":
      body = (
        <>
          <p className="alert" role="alert">
            {step.message}
          </p>
          <div className="sheet-actions">
            <button
              type="button"
              className="button primary"
              onClick={() => void load(nick)}
            >
              Tentar de novo
            </button>
            <button type="button" className="button ghost" onClick={onClose}>
              Fechar
            </button>
          </div>
        </>
      );
      break;
    case "summary": {
      const { plan, total } = step;
      const work = syncWork(plan);
      body = (
        <>
          <ul className="sync-summary">
            <li>
              <strong>{total}</strong>
              {total === 1 ? "anúncio ativo" : "anúncios ativos"} em @{nick}
            </li>
            {plan.gone.length > 0 && (
              <li>
                <strong>{plan.gone.length}</strong>
                {plan.gone.length === 1
                  ? "peça saiu do Enjoei. Vamos perguntar o que houve."
                  : "peças saíram do Enjoei. Vamos perguntar o que houve com cada uma."}
              </li>
            )}
            {plan.fresh.length > 0 && (
              <li>
                <strong>{plan.fresh.length}</strong>
                {plan.fresh.length === 1
                  ? "anúncio novo vira peça no estoque, com fotos, título e preço."
                  : "anúncios novos viram peças no estoque, com fotos, título e preço."}
              </li>
            )}
            {plan.matched.length > 0 && (
              <li>
                <strong>{plan.matched.length}</strong>
                {plan.matched.length === 1
                  ? "peça já cadastrada com o mesmo nome fica vinculada ao anúncio."
                  : "peças já cadastradas com o mesmo nome ficam vinculadas aos anúncios."}
              </li>
            )}
            {plan.photoless.length > 0 && (
              <li>
                <strong>{plan.photoless.length}</strong>
                {plan.photoless.length === 1
                  ? "peça já trazida está sem foto e recebe as fotos do anúncio."
                  : "peças já trazidas estão sem foto e recebem as fotos dos anúncios."}
              </li>
            )}
          </ul>
          {!work && (
            <p className="footnote">Tudo em dia: nada para atualizar.</p>
          )}
          {plan.fresh.length > 0 && (
            <p className="footnote">
              As peças novas entram sem valor de compra. Você informa quanto
              pagou quando vender, ou na edição da peça.
            </p>
          )}
          <div className="sheet-actions">
            {work ? (
              <button
                type="button"
                className="button primary"
                onClick={() => next(plan, 0)}
              >
                Começar
              </button>
            ) : null}
            <button type="button" className="button ghost" onClick={onClose}>
              {work ? "Agora não" : "Fechar"}
            </button>
          </div>
        </>
      );
      break;
    }
    case "gone": {
      const { plan, index } = step;
      const record = latest(plan.gone[index]);
      body = (
        <GoneQuestion
          key={record.id}
          record={record}
          position={`${index + 1} de ${plan.gone.length}`}
          busy={busy}
          problem={problem || saveError}
          onSold={async (cost, price, fees, date) => {
            setProblem("");
            try {
              // A data de compra de peça vinda do Enjoei é a da importação;
              // se a venda informada for anterior, a compra recua até ela.
              const sold = createSale(
                {
                  ...record,
                  cost: cost.trim() ? cents(cost.trim()) : null,
                  date: date && date < record.date ? date : record.date,
                },
                price.trim(),
                fees.trim(),
                date,
                "",
                "Enjoei",
                storeId,
              );
              setBusy(true);
              const ok = await onSave(sold, record, []);
              setBusy(false);
              if (!ok) return;
              count("sold");
              next(plan, index + 1);
            } catch (err) {
              setBusy(false);
              setProblem(
                (err as Error).message === "Informe o custo ou valor."
                  ? "Informe quanto você pagou pela peça."
                  : (err as Error).message,
              );
            }
          }}
          onRemoved={async () => {
            setBusy(true);
            const ok = await onSave(unlinkRecord(record, storeId), record, []);
            setBusy(false);
            if (!ok) return;
            count("removed");
            next(plan, index + 1);
          }}
          onLater={() => {
            count("later");
            next(plan, index + 1);
          }}
        />
      );
      break;
    }
    case "adding":
      body = (
        <p className="sync-status" role="status">
          {step.text}
        </p>
      );
      break;
    case "done": {
      const lines = [
        done.sold &&
          plural(done.sold, "venda registrada", "vendas registradas"),
        done.removed &&
          plural(done.removed, "anúncio retirado", "anúncios retirados"),
        done.added && plural(done.added, "peça nova", "peças novas"),
        done.linked &&
          plural(done.linked, "peça vinculada", "peças vinculadas"),
        done.photos &&
          plural(done.photos, "peça ganhou fotos", "peças ganharam fotos"),
        done.later &&
          plural(
            done.later,
            "peça para decidir depois",
            "peças para decidir depois",
          ),
      ].filter(Boolean);
      body = (
        <>
          <p className="sync-status" role="status">
            {lines.length ? lines.join(" · ") : "Nada foi alterado."}
          </p>
          {done.failed > 0 && (
            <p className="alert" role="alert">
              {plural(
                done.failed,
                "peça não pôde ser salva",
                "peças não puderam ser salvas",
              )}
              . {saveError} Atualize de novo para tentar outra vez.
            </p>
          )}
          {done.noPhoto > 0 && (
            <p className="footnote">
              {plural(
                done.noPhoto,
                "peça ficou sem foto",
                "peças ficaram sem foto",
              )}{" "}
              porque o Enjoei não entregou as imagens agora. Atualize de novo
              mais tarde para tentar outra vez.
            </p>
          )}
          {done.sold > 0 && (
            <p className="footnote">
              As vendas ficam em “Falta receber” até você confirmar que o
              dinheiro caiu.
            </p>
          )}
          <div className="sheet-actions">
            <button type="button" className="button primary" onClick={onClose}>
              Pronto
            </button>
          </div>
        </>
      );
      break;
    }
  }
  return (
    <Dialog
      title="Atualizar do Enjoei"
      description={
        step.name === "handle"
          ? "Qual é o seu perfil no Enjoei? Ele fica guardado na sua conta."
          : step.name === "gone"
            ? "Este anúncio não está mais ativo no Enjoei."
            : nick
              ? `Compara os anúncios de @${nick} com o seu estoque.`
              : undefined
      }
      onClose={onClose}
      busy={working}
    >
      {body}
    </Dialog>
  );
}
// Campo do perfil: aceita @nome ou o endereço completo.
export function HandleField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field">
      Seu @ no Enjoei
      <input
        inputMode="url"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="@seunome ou enjoei.com.br/@seunome"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="hint">
        Pode colar o endereço do perfil, como
        https://www.enjoei.com.br/@seunome.
      </span>
    </label>
  );
}
function GoneQuestion({
  record,
  position,
  busy,
  problem,
  onSold,
  onRemoved,
  onLater,
}: {
  record: Record;
  position: string;
  busy: boolean;
  problem: string;
  onSold: (cost: string, price: string, fees: string, date: string) => void;
  onRemoved: () => void;
  onLater: () => void;
}) {
  const [sold, setSold] = useState(false),
    [cost, setCost] = useState(fieldValue(record.cost)),
    [price, setPrice] = useState(fieldValue(record.listPrice)),
    [fees, setFees] = useState(""),
    [date, setDate] = useState(today());
  const card = (
    <div className="piece-card">
      <Thumb photo={record.photos?.[0]} />
      <span>
        <strong>{record.name}</strong>
        <small>
          {position}
          {record.listPrice != null &&
            " · anunciada por " + money(record.listPrice)}
        </small>
      </span>
    </div>
  );
  const alert = problem && (
    <p className="alert" role="alert">
      {problem}
    </p>
  );
  if (!sold)
    return (
      <>
        {card}
        <p className="sync-question">Foi vendida ou você retirou o anúncio?</p>
        {alert}
        <div className="sheet-actions">
          <button
            type="button"
            className="button primary"
            disabled={busy}
            onClick={() => setSold(true)}
          >
            Foi vendida
          </button>
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={onRemoved}
          >
            {busy ? "Salvando…" : "Retirei o anúncio, continua comigo"}
          </button>
          <button
            type="button"
            className="button ghost"
            disabled={busy}
            onClick={onLater}
          >
            Decidir depois
          </button>
        </div>
      </>
    );
  return (
    <form
      className="sheet-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSold(cost, price, fees, date);
      }}
    >
      {card}
      <fieldset className="group" disabled={busy}>
        <MoneyField
          label="Quanto você pagou"
          value={cost}
          onChange={setCost}
          hint={
            record.historical || record.cost === null
              ? "Pode ficar em branco se você não lembra."
              : "Some o frete da compra e os reparos, se houver."
          }
        />
        <MoneyField
          label="Por quanto vendeu"
          value={price}
          onChange={setPrice}
          required
        />
        <MoneyField
          label={
            <span>
              Taxas do Enjoei <span className="optional">opcional</span>
            </span>
          }
          value={fees}
          onChange={setFees}
          hint="O que o Enjoei descontou. Sem taxas, fica zero."
        />
        <DateChoice legend="Quando vendeu" value={date} onChange={setDate} />
        {alert}
        <div className="sheet-actions">
          <button className="button primary">
            {busy ? "Salvando…" : "Registrar venda"}
          </button>
          <button
            type="button"
            className="button ghost"
            onClick={() => setSold(false)}
          >
            Voltar
          </button>
        </div>
      </fieldset>
    </form>
  );
}
