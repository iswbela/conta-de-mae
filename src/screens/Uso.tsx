import { useEffect, useState } from "react";
import { type Account, loadAccounts, loadUsage } from "../cloud";
import { daysBefore, fullDate, today } from "../domain";
import { accessDenied, cloudMessage } from "../firebaseErrors";
import {
  BackPill,
  Chips,
  Hero,
  InfoNote,
  Section,
  Segmented,
  Tag,
} from "../ui";
import { type Ranked, type UsageDay, usageReport } from "../usage";
type Range = "7" | "30" | "90";
// O período mais longo é lido uma vez por conta; os menores só filtram.
const LONGEST = 90;
const times = (n: number) => (n === 1 ? "1 vez" : `${n} vezes`);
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
    loadUsage(selected, daysBefore(today(), LONGEST - 1)).then(
      (days) => live && setUsage({ uid: selected, days }),
      (err) => live && setProblem(message(err)),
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
            <InfoNote>
              Último uso em {fullDate(report.lastDay)}
              {report.version ? `, na versão ${report.version}` : ""}.{" "}
              {report.errors
                ? `Mensagens de erro exibidas no período: ${report.errors}. `
                : ""}
              São só contagens: o app não registra nomes de peças nem valores.
            </InfoNote>
          </>
        )}
      </main>
    </>
  );
}
