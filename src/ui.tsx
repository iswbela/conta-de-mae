import { useState, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ImageIcon,
  LayoutDashboard,
  Package,
  Plus,
  Wallet,
} from "lucide-react";
import Dialog from "./Dialog";
import {
  type Period,
  type Preset,
  fullDate,
  presetLabel,
  presetPeriod,
  shortDate,
  signed,
  today,
} from "./domain";
import { type Tab } from "./navigation";
import { usePhotoUrl } from "./photos";
export function ScreenHeader({
  title,
  description,
  eyebrow,
  action,
}: {
  title: string;
  description: ReactNode;
  eyebrow?: string;
  action?: ReactNode;
}) {
  return (
    <header className="screen-head">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  );
}
export function SectionHeader({
  id,
  title,
  description,
}: {
  id: string;
  title: string;
  description?: ReactNode;
}) {
  return (
    <div className="section-head">
      <h2 id={id}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}
export function Section({
  id,
  title,
  description,
  children,
  anchor,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  anchor?: string;
}) {
  return (
    <section className="section" id={anchor} aria-labelledby={id}>
      <SectionHeader id={id} title={title} description={description} />
      {children}
    </section>
  );
}
export type Tone = "sage" | "amber" | "neutral";
export function Thumb({
  tone = "sage",
  photo,
}: {
  tone?: Tone;
  photo?: string;
}) {
  const url = usePhotoUrl(photo);
  if (url) return <img className="thumb" src={url} alt="" />;
  return (
    <span className={"thumb " + tone} role="img" aria-label="Sem foto">
      <ImageIcon size={22} strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}
export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={"tag " + tone}>{children}</span>;
}
// Linha de peça: miniatura, nome, contexto e valor à direita.
export function PieceRow({
  title,
  tag,
  detail,
  end,
  tone,
  photo,
  onOpen,
  action,
}: {
  title: string;
  photo?: string;
  tag?: ReactNode;
  detail: ReactNode;
  end?: ReactNode;
  tone?: Tone;
  onOpen: () => void;
  action?: ReactNode;
}) {
  const body = (
    <>
      <span className="row-main">
        <span className="row-title">
          <span>{title}</span>
          {tag}
        </span>
        <span className="row-sub">{detail}</span>
      </span>
      {end && <span className="row-end">{end}</span>}
    </>
  );
  if (action)
    return (
      <div className="row">
        <Thumb tone={tone} photo={photo} />
        <button type="button" className="row-link" onClick={onOpen}>
          {body}
        </button>
        {action}
      </div>
    );
  return (
    <button type="button" className="row" onClick={onOpen}>
      <Thumb tone={tone} photo={photo} />
      {body}
    </button>
  );
}
// Linha de movimentação: seta de entrada ou saída, descrição e valor.
export function MoneyRow({
  title,
  detail,
  value,
  onOpen,
}: {
  title: string;
  detail: string;
  value: number;
  onOpen?: () => void;
}) {
  const body = (
    <>
      <span className={"flow " + (value < 0 ? "out" : "in")} aria-hidden="true">
        {value < 0 ? (
          <ArrowUpRight size={16} strokeWidth={2.5} />
        ) : (
          <ArrowDownLeft size={16} strokeWidth={2.5} />
        )}
      </span>
      <span className="row-main">
        <span className="row-title small">{title}</span>
        <span className="row-sub small">{detail}</span>
      </span>
      <strong className={"amount" + (value < 0 ? "" : " positive")}>
        {signed(value)}
      </strong>
    </>
  );
  return onOpen ? (
    <button type="button" className="money-row" onClick={onOpen}>
      {body}
    </button>
  ) : (
    <div className="money-row">{body}</div>
  );
}
export function SubHeader({
  back,
  onBack,
  action,
}: {
  back: string;
  onBack: () => void;
  action?: ReactNode;
}) {
  return (
    <header className="subheader">
      <button type="button" className="back" onClick={onBack}>
        <ChevronLeft size={20} strokeWidth={2.25} aria-hidden="true" />
        {back}
      </button>
      {action}
    </header>
  );
}
const tabItems: [Tab, string, typeof Package][] = [
  ["resumo", "Resumo", LayoutDashboard],
  ["estoque", "Estoque", Package],
  ["movimentacoes", "Movimentações", Wallet],
];
export function TabBar({
  current,
  onSelect,
}: {
  current: Tab;
  onSelect: (tab: Tab) => void;
}) {
  return (
    <nav className="tabbar" aria-label="Seções">
      {tabItems.map(([tab, label, Icon]) => (
        <a
          key={tab}
          href={"#/" + tab}
          aria-current={current === tab ? "page" : undefined}
          onClick={(e) => {
            e.preventDefault();
            onSelect(tab);
          }}
        >
          <span>
            <Icon size={20} aria-hidden="true" />
          </span>
          {label}
        </a>
      ))}
    </nav>
  );
}
export function Fab({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="fab" onClick={onClick}>
      <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
      {label}
    </button>
  );
}
// Campo de moeda com prefixo R$. O valor fica como texto até salvar.
export function MoneyField({
  label,
  value,
  onChange,
  hint,
  large = false,
  required = false,
}: {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  large?: boolean;
  required?: boolean;
}) {
  return (
    <label className="field">
      {label}
      <span className={"money-input" + (large ? " large" : "")}>
        <span aria-hidden="true">R$</span>
        <input
          inputMode="decimal"
          autoComplete="off"
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}
export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
  label,
}: {
  legend?: string;
  label?: string;
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const buttons = (
    <div
      className="segmented"
      role={legend ? undefined : "group"}
      aria-label={legend ? undefined : label}
      style={{
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
      }}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
  return legend ? (
    <fieldset className="plain">
      <legend>{legend}</legend>
      {buttons}
    </fieldset>
  ) : (
    buttons
  );
}
export function Chips<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="plain">
      <legend>{legend}</legend>
      <div className="chips">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className="chip"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
// "Hoje" ou "Outra data", com o campo de data só quando necessário.
export function DateChoice({
  legend,
  value,
  onChange,
}: {
  legend: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const now = today();
  const [other, setOther] = useState(value !== now);
  return (
    <div className="stack-8">
      <Segmented
        legend={legend}
        value={other ? "other" : "today"}
        onChange={(choice) => {
          setOther(choice === "other");
          if (choice === "today") onChange(now);
        }}
        options={[
          { value: "today", label: "Hoje, " + shortDate(now) },
          { value: "other", label: "Outra data" },
        ]}
      />
      {other && (
        <input
          type="date"
          aria-label={legend}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}
// Quadro "Como fica". Com `aside`, o valor fica à direita do texto.
export function Preview({
  tone = "sage",
  children,
  aside,
}: {
  tone?: "sage" | "amber";
  children: ReactNode;
  aside?: ReactNode;
}) {
  const title = <span className="preview-title">COMO FICA</span>;
  return (
    <div className={"preview " + tone} aria-live="polite">
      {aside ? (
        <>
          <span className="preview-main">
            {title}
            {children}
          </span>
          {aside}
        </>
      ) : (
        <>
          {title}
          {children}
        </>
      )}
    </div>
  );
}
export type PeriodChoice = { preset: Preset } & Period;
export const describePeriod = (p: PeriodChoice) =>
  p.preset === "all" || (!p.start && !p.end)
    ? "Todo o período"
    : `${p.start ? shortDate(p.start) : "início"} a ${p.end ? fullDate(p.end) : "hoje"}`;
export function PeriodButton({
  period,
  onChange,
}: {
  period: PeriodChoice;
  onChange: (p: PeriodChoice) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="period-button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <CalendarDays size={18} aria-hidden="true" />
        <span>
          <span className="muted">Período:</span> {describePeriod(period)}
        </span>
        <ChevronDown size={18} aria-hidden="true" className="muted" />
      </button>
      {open && (
        <PeriodSheet
          period={period}
          onClose={() => setOpen(false)}
          onChange={(p) => {
            onChange(p);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
const presets: Preset[] = ["month", "lastMonth", "90days", "all", "custom"];
function PeriodSheet({
  period,
  onChange,
  onClose,
}: {
  period: PeriodChoice;
  onChange: (p: PeriodChoice) => void;
  onClose: () => void;
}) {
  const [preset, setPreset] = useState(period.preset),
    [start, setStart] = useState(period.start),
    [end, setEnd] = useState(period.end);
  return (
    <Dialog
      title="Período"
      description="Escolha de quando são os valores que aparecem nas telas."
      onClose={onClose}
    >
      <form
        className="sheet-form"
        onSubmit={(e) => {
          e.preventDefault();
          onChange(
            preset === "custom"
              ? { preset, start, end }
              : { preset, ...presetPeriod(preset, today()) },
          );
        }}
      >
        <Chips
          legend="Mostrar"
          value={preset}
          onChange={(p) => {
            setPreset(p);
            if (p !== "custom") {
              const next = presetPeriod(p, today());
              setStart(next.start);
              setEnd(next.end);
            }
          }}
          options={presets.map((p) => ({ value: p, label: presetLabel[p] }))}
        />
        {preset === "custom" && (
          <div className="grid-2">
            <label className="field">
              De
              <input
                type="date"
                max={end || undefined}
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label className="field">
              Até
              <input
                type="date"
                min={start || undefined}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
          </div>
        )}
        <div className="sheet-actions">
          <button className="button primary">Mostrar período</button>
          <button type="button" className="button ghost" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </form>
    </Dialog>
  );
}
// Confirmação para ações que não têm volta.
export function Confirm({
  title,
  description,
  confirm,
  danger = false,
  busy = false,
  error = "",
  notice = false,
  onConfirm,
  onClose,
}: {
  title: string;
  description: ReactNode;
  confirm: string;
  danger?: boolean;
  busy?: boolean;
  error?: string;
  // Só um aviso: sem o botão Cancelar.
  notice?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      title={title}
      description={description}
      onClose={onClose}
      busy={busy}
    >
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <div className="sheet-actions">
        <button
          type="button"
          className={"button " + (danger ? "danger-solid" : "primary")}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Salvando…" : confirm}
        </button>
        {!notice && (
          <button
            type="button"
            className="button ghost"
            disabled={busy}
            onClick={onClose}
          >
            Cancelar
          </button>
        )}
      </div>
    </Dialog>
  );
}
