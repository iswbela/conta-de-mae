import { useEffect, useState } from "react";
import {
  type Account,
  LOG_LIMIT,
  loadAccounts,
  loadLog,
  loadUsage,
} from "../cloud";
import { type LoggedChange, changeReport, changeRows } from "../changeLog";
import { daysBefore, fullDate, today } from "../domain";
import { accessDenied, cloudMessage } from "../firebaseErrors";
import {
  BackPill,
  Chips,
  Hero,
  InfoNote,
  MoreRow,
  Section,
  Segmented,
  Tag,
} from "../ui";
import { type Ranked, type UsageDay, usageReport } from "../usage";
type Range = "7" | "30" | "90";
// O período mais longo é lido uma vez por conta; os menores só filtram.
const LONGEST = 90;
const times = (n: number) => (n === 1 ? "1 vez" : `${n} vezes`);
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
// Quantas entradas do registro aparecem de cada vez.
const PAGE = 20;
const two = (n: number) => String(n).padStart(2, "0");
// Dia e hora da mudança, no horário deste aparelho.
const when = (at: number) => {
  const d = new Date(at);
  return `${two(d.getDate())}/${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}`;
};
// Barras ordenadas, da mais usada para a menos, com o número ao lado.
function Bars({ rows, empty }: { rows: Ranked[]; empty: string }) {
  if (!rows.length)
    return (
      <div className="card">
        <p className="empty">{empty}</p>
      </div>
    );
  const top = rows[0].count;
  return (
    <ol className="card usage-list">
      {rows.map((r) => (
        <li key={r.event}>
          <span className="usage-name">{r.label}</span>
          <strong>{r.count}</strong>
          <span className="usage-bar" aria-hidden="true">
            <span style={{ width: `${(r.count / top) * 100}%` }} />
          </span>
        </li>
      ))}
    </ol>
  );
}
// Painel da administradora: o que cada conta usa, por período.
export default function Uso({
  uid,
  onBack,
}: {
  uid: string;
  onBack: () => void;
}) {
  const [accounts, setAccounts] = useState<Account[] | null>(null),
    [selected, setSelected] = useState(""),
    [range, setRange] = useState<Range>("30"),
    [usage, setUsage] = useState<{ uid: string; days: UsageDay[] } | null>(
      null,
    ),
    // failed: as contagens chegaram, mas o registro das peças não.
    [log, setLog] = useState<{
      uid: string;
      items: LoggedChange[];
      failed?: boolean;
    } | null>(null),
    [shown, setShown] = useState(PAGE),
    [problem, setProblem] = useState("");
  const message = (err: unknown) =>
    accessDenied(err)
      ? "O Firebase recusou a leitura. Confira se as regras novas foram publicadas e se a sua conta está marcada como administradora; depois, saia e entre de novo."
      : cloudMessage(err);
  useEffect(() => {
    let live = true;
    loadAccounts().then(
      (list) => {
        if (!live) return;
        setAccounts(list);
        // Começa pela outra conta: é o uso dela que interessa.
        setSelected((list.find((a) => a.uid !== uid) ?? list[0])?.uid ?? "");
      },
      (err) => live && setProblem(message(err)),
    );
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!selected) return;
    let live = true;
    setProblem("");
    setShown(PAGE);
    const from = daysBefore(today(), LONGEST - 1);
    loadUsage(selected, from).then(
      (days) => live && setUsage({ uid: selected, days }),
      (err) => live && setProblem(message(err)),
    );
    loadLog(selected, from).then(
      (items) => live && setLog({ uid: selected, items }),
      () => live && setLog({ uid: selected, items: [], failed: true }),
    );
    return () => {
      live = false;
    };
  }, [selected]);
  const now = today();
  const report =
    usage?.uid === selected
      ? usageReport(usage.days, daysBefore(now, Number(range) - 1), now)
      : null;
  const opens = report ? report.mobile + report.desktop : 0;
  const changes =
    log?.uid === selected
      ? changeReport(
          log.items,
          new Date(daysBefore(now, Number(range) - 1) + "T00:00:00").getTime(),
          Date.now(),
        )
      : null;
  const rows = changes ? changeRows(changes.items) : [];
  const mostCreated = Math.max(
    1,
    ...(changes?.created.map((c) => c.count) ?? []),
  );
  const nameOf = (a: Account) =>
    a.uid === uid
      ? a.name
        ? `${a.name} (você)`
        : "Você"
      : a.name || "Conta " + a.uid.slice(0, 6);
  return (
    <>
      <Hero
        top={<BackPill label="Configurações" onClick={onBack} />}
        title="Uso do app"
        description="O que cada conta usa, para decidir onde melhorar."
      >
        <dl className="hero-tiles three">
          <div className="tile">
            <dt>Dias com uso</dt>
            <dd>{report ? `${report.activeDays} de ${report.days}` : "…"}</dd>
          </div>
          <div className="tile">
            <dt>Aberturas</dt>
            <dd>{report ? opens : "…"}</dd>
          </div>
          <div className="tile light">
            <dt>No celular</dt>
            <dd>
              {report
                ? opens
                  ? Math.round((report.mobile / opens) * 100) + "%"
                  : "—"
                : "…"}
            </dd>
          </div>
        </dl>
      </Hero>
      <main className="screen columns">
        {problem && (
          <p className="alert" role="alert">
            {problem}
          </p>
        )}
        {accounts && accounts.length > 0 && (
          <div className="usage-filters">
            <Chips
              legend="Conta"
              value={selected}
              onChange={setSelected}
              options={accounts.map((a) => ({
                value: a.uid,
                label: nameOf(a),
              }))}
            />
            <Segmented
              legend="Período"
              value={range}
              onChange={setRange}
              options={[
                { value: "7", label: "7 dias" },
                { value: "30", label: "30 dias" },
                { value: "90", label: "90 dias" },
              ]}
            />
          </div>
        )}
        {accounts?.length === 0 && (
          <div className="card">
            <p className="empty">Nenhuma conta liberada.</p>
          </div>
        )}
        {!report && !problem && accounts?.length !== 0 && (
          <p className="sync-status" role="status">
            Carregando…
          </p>
        )}
        {report && !report.activeDays && (
          <div className="card">
            <p className="empty">
              Nenhum uso registrado nesta conta no período. A contagem começa
              quando a conta abre o app na versão 1.3.0 ou mais nova.
            </p>
          </div>
        )}
        {report && report.activeDays > 0 && (
          <>
            <div className="col">
              <Section
                id="sec-uso-telas"
                title="Telas mais abertas"
                description="Quantas vezes cada tela foi aberta."
              >
                <Bars
                  rows={report.screens}
                  empty="Nenhuma tela aberta no período."
                />
              </Section>
              <Section
                id="sec-uso-acoes"
                title="O que foi feito"
                description="Ações concluídas, da mais frequente para a menos."
              >
                <Bars
                  rows={report.actions}
                  empty="Nenhuma ação concluída no período."
                />
              </Section>
            </div>
            <div className="col side">
              <Section
                id="sec-uso-desistencia"
                title="Começou e concluiu"
                description="De cada vez que abriu, quantas terminou. Porcentagem baixa indica onde a pessoa desiste."
              >
                <ul className="card usage-list">
                  {report.funnels.map((f) => {
                    const rate = f.started
                      ? Math.min(1, f.done / f.started)
                      : 0;
                    return (
                      <li key={f.label}>
                        <span className="usage-name">
                          {f.label}
                          <small>
                            {f.started
                              ? `Abriu ${times(f.started)} · concluiu ${times(f.done)}`
                              : "Não abriu no período"}
                          </small>
                        </span>
                        <strong>
                          {f.started ? Math.round(rate * 100) + "%" : "—"}
                        </strong>
                        {f.started > 0 && (
                          <span className="usage-bar meter" aria-hidden="true">
                            <span style={{ width: `${rate * 100}%` }} />
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Section>
              <Section
                id="sec-uso-avisos"
                title="Avisos ao abrir o app"
                description="Como a pessoa responde aos lembretes."
              >
                <ul className="card usage-list">
                  {report.reminders.map((r) => (
                    <li key={r.label}>
                      <span className="usage-name">
                        {r.label}
                        <small>
                          {r.shown
                            ? `Apareceu ${times(r.shown)}: aceitou ${r.accepted}, adiou ${r.snoozed}, fechou sem responder ${Math.max(0, r.shown - r.accepted - r.snoozed)}`
                            : "Não apareceu no período"}
                        </small>
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>
              {report.unused.length > 0 && (
                <Section
                  id="sec-uso-nunca"
                  title="Sem uso no período"
                  description="O que não foi aberto nem feito nenhuma vez."
                >
                  <div className="card usage-tags">
                    {report.unused.map((label) => (
                      <Tag key={label} tone="neutral">
                        {label}
                      </Tag>
                    ))}
                  </div>
                </Section>
              )}
            </div>
          </>
        )}
        {changes && (
          <>
            <Section
              id="sec-uso-entrada"
              title="Como as peças entraram"
              description="Cadastros do período, por caminho. Mostra se “Importar de um anúncio” ainda é usado."
            >
              <ul className="card usage-list">
                {changes.created.map((c) => (
                  <li key={c.label}>
                    <span className="usage-name">{c.label}</span>
                    <strong>{c.count}</strong>
                    {c.count > 0 && (
                      <span className="usage-bar" aria-hidden="true">
                        <span
                          style={{ width: `${(c.count / mostCreated) * 100}%` }}
                        />
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
            <Section
              id="sec-uso-registro"
              title="Registro das peças"
              description={
                changes.items.length
                  ? `${plural(changes.items.length, "mudança", "mudanças")} no período: ${plural(changes.updated, "alteração", "alterações")} e ${plural(changes.deleted, "exclusão", "exclusões")}, além dos cadastros. Da mais nova para a mais antiga.` +
                    (log!.items.length >= LOG_LIMIT
                      ? ` Só as ${LOG_LIMIT} mais recentes foram lidas.`
                      : "")
                  : "Cada cadastro, alteração e exclusão de peça, com dia e hora."
              }
            >
              {changes.items.length ? (
                <div className="card">
                  <ul className="usage-list">
                    {rows.slice(0, shown).map((row) => (
                      <li key={row.key}>
                        <span className="usage-name">
                          {row.title}
                          <small>{row.text}</small>
                        </span>
                        <span className="usage-when">{when(row.at)}</span>
                      </li>
                    ))}
                  </ul>
                  {rows.length > shown && (
                    <MoreRow
                      expand
                      label={`Ver mais ${Math.min(PAGE, rows.length - shown)}`}
                      onClick={() => setShown(shown + PAGE)}
                    />
                  )}
                </div>
              ) : (
                <div className="card">
                  <p className="empty">
                    {log?.failed
                      ? "O registro das peças não pôde ser lido. Confira se as regras novas do Firestore foram publicadas."
                      : "Nenhuma mudança de peça registrada no período. O registro começa quando a conta usa a versão 1.4.0 ou mais nova."}
                  </p>
                </div>
              )}
            </Section>
          </>
        )}
        {(report || changes) && (
          <InfoNote>
            {report && report.activeDays > 0
              ? `Último uso em ${fullDate(report.lastDay)}${report.version ? `, na versão ${report.version}` : ""}. ${report.errors ? `Mensagens de erro exibidas no período: ${report.errors}. ` : ""}`
              : ""}
            As contagens não têm nomes de peças nem valores. O registro das
            peças guarda o nome de cada uma e o que mudou, sem os valores.
          </InfoNote>
        )}
      </main>
    </>
  );
}
