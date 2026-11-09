import { useEffect, useState } from "react";
import { Check, Download } from "lucide-react";
import {
  type Record,
  type Store,
  cents,
  centsOrNull,
  fieldValue,
  matchesText,
  money,
  signed,
  today,
} from "../domain";
import { BackPill, Hero, MoneyField, Preview, Section } from "../ui";
import { PhotoEditor } from "../PhotoViews";
import { type PhotoItem, MAX_PHOTOS } from "../photos";
import ImportDialog, { type ImportResult } from "../ImportDialog";
import { track } from "../usage";
import {
  type Place,
  ListingField,
  StoreField,
  placeName,
} from "../StoreDialogs";
export default function EditarPeca({
  record,
  stores,
  onSaveStore,
  isNew,
  busy,
  error,
  onSave,
  onCancel,
  owner,
}: {
  record: Record;
  stores: Store[];
  onSaveStore: (s: Store) => Promise<boolean>;
  isNew: boolean;
  busy: boolean;
  error: string;
  // imported: o formulário foi preenchido por “Importar de um anúncio”.
  onSave: (
    r: Record,
    pending: PhotoItem[],
    removed: string[],
    imported: boolean,
  ) => void;
  owner: string | null;
  onCancel: () => void;
}) {
  const sold = record.sale !== null;
  const [name, setName] = useState(record.name),
    [notes, setNotes] = useState(record.notes),
    [cost, setCost] = useState(fieldValue(record.cost)),
    [bought, setBought] = useState<Place>({
      storeId: record.purchaseStoreId || "",
      other: record.purchaseStoreId ? "" : record.origin,
    }),
    [date, setDate] = useState(record.date),
    [historical, setHistorical] = useState(record.historical),
    [reserved, setReserved] = useState(record.reserved),
    [listPrice, setListPrice] = useState(fieldValue(record.listPrice)),
    [listing, setListing] = useState(record.listingStoreIds ?? []),
    [sale, setSale] = useState(fieldValue(record.sale)),
    [fees, setFees] = useState(fieldValue(record.fees)),
    [soldAt, setSoldAt] = useState<Place>({
      storeId: record.saleStoreId || "",
      other: record.saleStoreId
        ? ""
        : record.saleStoreOther || record.saleChannel || "",
    }),
    [saleDate, setSaleDate] = useState(record.saleDate),
    [paid, setPaid] = useState(!!record.received),
    [received, setReceived] = useState(record.received || today()),
    [problem, setProblem] = useState(""),
    [importing, setImporting] = useState(false),
    [imported, setImported] = useState(""),
    [enjoeiId, setEnjoeiId] = useState(record.enjoeiId),
    [photos, setPhotos] = useState<PhotoItem[]>(
      (record.photos ?? []).map((path) => ({ path })),
    );
  // O aviso fica no fim do formulário; traz para a vista ao aparecer.
  useEffect(() => {
    if (problem || error)
      document
        .querySelector(".form-screen .alert")
        ?.scrollIntoView({ block: "center" });
  }, [problem, error]);
  // Preenche o que veio do anúncio; o resto do formulário fica como está.
  const applyImport = (r: ImportResult) => {
    track("anuncio_importado");
    if (r.title) setName(r.title);
    if (r.site.id === "enjoei") setEnjoeiId(r.id);
    if (r.price !== null) setListPrice(fieldValue(r.price));
    setPhotos((current) => [...current, ...r.photos].slice(0, MAX_PHOTOS));
    const store = stores.find((s) => matchesText(s.name, r.site.name));
    if (store && !listing.includes(store.id))
      setListing([...listing, store.id]);
    setImported(
      `Importado do ${r.site.name}. Confira os dados antes de cadastrar.` +
        (r.missing === 1
          ? " Uma foto não pôde ser trazida."
          : r.missing > 1
            ? ` ${r.missing} fotos não puderam ser trazidas.`
            : ""),
    );
  };
  const saleCents = centsOrNull(sale),
    feesCents = centsOrNull(fees || "0"),
    costCents = centsOrNull(cost);
  const listCents = centsOrNull(listPrice);
  const listProfit =
    listCents !== null && costCents !== null ? listCents - costCents : null;
  const receives =
    saleCents !== null && feesCents !== null ? saleCents - feesCents : null;
  const result =
    receives !== null && costCents !== null ? receives - costCents : null;
  return (
    <>
      <Hero
        top={<BackPill label="Cancelar" onClick={onCancel} disabled={busy} />}
        title={isNew ? "Nova peça" : "Editar peça"}
        description={
          isNew
            ? "Preencha o que souber. Dá para completar depois."
            : "Mude o que precisar e salve no fim."
        }
      />
      <form
        id="piece-form"
        className="screen with-footer form-screen"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setProblem("");
          try {
            // Mesmas regras do formulário anterior, na mesma ordem.
            const next: Record = {
              ...record,
              name: name.trim(),
              notes,
              cost: cost.trim() ? cents(cost.trim()) : null,
              date,
              origin: placeName(bought, stores).slice(0, 200),
              purchaseStoreId: bought.storeId,
              historical,
              reserved: sold ? false : reserved,
              listPrice: listPrice.trim() ? cents(listPrice.trim()) : null,
              listingStoreIds: listing.filter((id) =>
                stores.some((s) => s.id === id),
              ),
              sale: sold && sale.trim() ? cents(sale.trim()) : null,
              fees: sold ? cents(fees.trim() || "0") : 0,
              saleDate: sold ? saleDate : "",
              received: sold && paid ? received : "",
              saleChannel: sold ? placeName(soldAt, stores).slice(0, 200) : "",
              saleStoreId: sold ? soldAt.storeId : "",
              saleStoreOther: sold && !soldAt.storeId ? soldAt.other : "",
              enjoeiId,
            };
            if (!next.date) throw Error("Informe a data da compra.");
            if (
              next.sale !== null &&
              next.saleDate < next.date &&
              !next.historical
            )
              throw Error("A venda não pode ser anterior à compra.");
            if (!next.name) throw Error("Informe o nome.");
            if (sold && next.sale === null)
              throw Error(
                "Informe por quanto vendeu. Para desfazer a venda, use “Desfazer a venda” na tela da peça.",
              );
            if (next.sale !== null && !next.saleDate)
              throw Error("Informe a data da venda.");
            if (next.sale !== null && next.fees > next.sale)
              throw Error("As taxas não podem exceder a venda.");
            if (next.received && next.received < next.saleDate)
              throw Error("O recebimento não pode ser anterior à venda.");
            next.photos = photos.map((p) => p.path);
            onSave(
              next,
              photos.filter((p) => p.blob),
              (record.photos ?? []).filter(
                (path) => !next.photos!.includes(path),
              ),
              !!imported,
            );
          } catch (err) {
            setProblem((err as Error).message);
          }
        }}
      >
        <fieldset className="plain form-sections" disabled={busy}>
          {isNew && (
            <div className="import-bar">
              <button
                type="button"
                className="button secondary"
                onClick={() => setImporting(true)}
              >
                <Download size={18} aria-hidden="true" />
                Importar de um anúncio
              </button>
              {imported && (
                <p className="footnote" role="status">
                  {imported}
                </p>
              )}
            </div>
          )}
          <Section
            id="sec-fotos"
            title="Fotos"
            description="A primeira foto aparece nas listas. Toque na estrela para escolher a principal."
          >
            <PhotoEditor
              items={photos}
              owner={owner}
              recordId={record.id}
              onChange={setPhotos}
              onError={setProblem}
            />
          </Section>
          <Section id="sec-peca" title="A peça">
            <div className="fields">
              <label className="field">
                Nome
                <input
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="field">
                <span>
                  Observações <span className="optional">opcional</span>
                </span>
                <textarea
                  rows={3}
                  maxLength={5000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
            </div>
          </Section>
          <Section
            id="sec-compra"
            title="Compra"
            description="Quanto você pagou para ter a peça pronta para vender."
          >
            <div className="fields">
              <MoneyField
                label="Valor de compra"
                value={cost}
                onChange={setCost}
                hint={
                  historical
                    ? "Pode ficar em branco se você não lembra."
                    : "Some o frete da compra e os reparos. Em branco, não entra como saída de caixa."
                }
              />
              <StoreField
                label="Onde comprou"
                hint="Escolha entre as lojas cadastradas em Configurações."
                place={bought}
                stores={stores}
                onChange={setBought}
                onSaveStore={onSaveStore}
              />
              <label className="field">
                Data da compra
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label className="check-card">
                <input
                  type="checkbox"
                  checked={historical}
                  onChange={(e) => setHistorical(e.target.checked)}
                />
                <span>
                  <strong>Peça que eu já tinha</strong>
                  <small>
                    Estava com você antes de usar o app. Não conta como dinheiro
                    que saiu.
                  </small>
                </span>
              </label>
            </div>
          </Section>
          <Section
            id="sec-anuncio"
            title="Anúncio"
            description="O preço que aparece no Estoque enquanto a peça está à venda."
          >
            <div className="fields">
              <MoneyField
                label="Preço anunciado"
                value={listPrice}
                onChange={setListPrice}
              />
              <ListingField
                ids={listing}
                stores={stores}
                onChange={setListing}
                onSaveStore={onSaveStore}
              />
              {!sold && (
                <label className="check-card">
                  <input
                    type="checkbox"
                    checked={reserved}
                    onChange={(e) => setReserved(e.target.checked)}
                  />
                  <span>
                    <strong>Reservada para alguém</strong>
                    <small>Continua à venda, com a etiqueta “Reservada”.</small>
                  </span>
                </label>
              )}
              {!sold && listCents !== null && (
                <Preview>
                  <div>
                    <span>Se vender pelo anunciado</span>
                    <strong>{money(listCents)}</strong>
                  </div>
                  <div>
                    <span>Lucro, antes das taxas</span>
                    <strong
                      className={
                        listProfit !== null && listProfit < 0
                          ? "negative"
                          : "positive"
                      }
                    >
                      {listProfit === null
                        ? "sem valor de compra"
                        : signed(listProfit)}
                    </strong>
                  </div>
                </Preview>
              )}
            </div>
          </Section>
          {sold && (
            <Section
              id="sec-venda"
              title="Venda"
              description="Por quanto vendeu e quanto a plataforma descontou."
            >
              <div className="fields">
                <div className="grid-2">
                  <MoneyField
                    label="Vendida por"
                    value={sale}
                    onChange={setSale}
                    required
                  />
                  <MoneyField
                    label="Taxas descontadas"
                    value={fees}
                    onChange={setFees}
                  />
                </div>
                <StoreField
                  label="Onde vendeu"
                  suggested={listing}
                  place={soldAt}
                  stores={stores}
                  onChange={setSoldAt}
                  onSaveStore={onSaveStore}
                />
                <label className="field">
                  Data da venda
                  <input
                    type="date"
                    required
                    value={saleDate}
                    onChange={(e) => setSaleDate(e.target.value)}
                  />
                </label>
                <label className="check-card amber">
                  <input
                    type="checkbox"
                    checked={paid}
                    onChange={(e) => setPaid(e.target.checked)}
                  />
                  <span>
                    <strong>Já recebi o dinheiro</strong>
                    <small>
                      Marque quando o valor cair. Aí pedimos a data do
                      recebimento.
                    </small>
                  </span>
                </label>
                {paid && (
                  <label className="field">
                    Data do recebimento
                    <input
                      type="date"
                      required
                      value={received}
                      onChange={(e) => setReceived(e.target.value)}
                    />
                  </label>
                )}
                <Preview>
                  <div>
                    <span>Você recebe</span>
                    <strong>{receives === null ? "—" : money(receives)}</strong>
                  </div>
                  <div>
                    <span>Lucro</span>
                    <strong
                      className={
                        result !== null && result < 0 ? "negative" : "positive"
                      }
                    >
                      {result === null
                        ? costCents === null && receives !== null
                          ? "sem valor de compra"
                          : "—"
                        : signed(result)}
                    </strong>
                  </div>
                </Preview>
                <p className="footnote">
                  Para desfazer uma venda registrada por engano, use “Desfazer a
                  venda” na tela da peça.
                </p>
              </div>
            </Section>
          )}
          {(problem || error) && (
            <p className="alert" role="alert">
              {problem || error}
            </p>
          )}
        </fieldset>
      </form>
      {importing && (
        <ImportDialog
          room={MAX_PHOTOS - photos.length}
          onImport={applyImport}
          onClose={() => setImporting(false)}
        />
      )}
      <div className="footer-bar">
        <button
          type="submit"
          form="piece-form"
          className="button primary"
          disabled={busy}
        >
          <Check size={20} strokeWidth={2.6} aria-hidden="true" />
          {busy ? "Salvando…" : isNew ? "Cadastrar peça" : "Salvar alterações"}
        </button>
      </div>
    </>
  );
}
