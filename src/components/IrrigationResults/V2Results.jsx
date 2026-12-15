import React from "react";
import { FaChartBar, FaTint, FaSeedling, FaLayerGroup, FaExclamationTriangle, FaInfoCircle, FaTimesCircle } from "react-icons/fa";
import { FIELDS } from "../../utils/irrigationV2Form.js";
import { METRICS, formatResult, formatSimulationDate, inspectV2Snapshot, valueAt } from "../../utils/irrigationV2Results.js";
import s from "./V2Results.module.scss";

const SEVERITIES = { info: { label: "Información", Icon: FaInfoCircle }, warning: { label: "Advertencia", Icon: FaExclamationTriangle }, error: { label: "Error", Icon: FaTimesCircle } };
const POINTS = { start: "Inicio del surco", middle: "Mitad del surco", end: "Final del surco" };
const DIAGNOSTIC_TITLES = {
  P01: "Caudal por encima del límite estimado",
  P02: "Lámina insuficiente al final del surco",
  P03: "Infiltración por encima de la necesidad estimada",
  P04: "Necesidad de agua por encima del umbral",
  P05: "Infiltración por encima de la lámina del umbral",
};
export const SUMMARY_PATHS = ["waterNeed.targetDepthMm", "efficiency.applicationEfficiencyPct"];
const WATER_BALANCE_ROWS = [
  { key: "appliedVolumeL", label: "Volumen aplicado", tone: "applied" },
  { key: "estimatedUsefulVolumeL", label: "Volumen infiltrado estimado", tone: "useful" },
  { key: "residualLossVolumeL", label: "Saldo estimado", tone: "lost" },
];
const INFILTRATION_PATHS = METRICS.filter(metric => metric.path.startsWith("application.infiltratedDepth")).map(metric => metric.path);

export function DiagnosticList({ items }) {
  if (!items.length) return <p className={s.neutral}>La simulación no generó avisos.</p>;
  return <ul className={s.diagnostics}>{items.map((item, index) => {
    const { label, Icon } = SEVERITIES[item.severity];
    const point = POINTS[item.evidence.point];
    return <li className={s[item.severity]} key={`${item.id}:${item.evidence.point || "general"}:${index}`} data-diagnostic={item.id} data-severity={item.severity}>
      <p className={s.diagnosticLabel}><Icon aria-hidden="true" /> {label}{point && ` · ${point}`}</p>
      <h3>{DIAGNOSTIC_TITLES[item.id]}</h3>
      {item.message && <p className={s.diagnosticMessage}>{item.message}</p>}
    </li>;
  })}</ul>;
}

export function Amount({ value, unit, label, large = false, showPrecision = true }) {
  const formatted = formatResult(value, unit);
  return <div className={large ? s.largeAmount : s.amount}>
    <p className={s.number}>{formatted.approximate && <span aria-label="aproximadamente">≈ </span>}{formatted.text}{value !== null && <span className={s.unit}> {unit}</span>}</p>
    {value === null && <p className={s.hint}>No aplica: el consumo diario del escenario es cero.</p>}
    {showPrecision && formatted.approximate && <details className={s.precision}><summary aria-label={`Ver valor completo de ${label}`}>Ver valor completo</summary><p>{formatted.full} {unit}</p></details>}
  </div>;
}

export function WaterBalance({ application }) {
  const scale = Math.max(...WATER_BALANCE_ROWS.map(({ key }) => application[key]));

  return <section className={s.balance} aria-labelledby="water-balance-title">
    <h2 id="water-balance-title"><FaChartBar aria-hidden="true" /> Balance de agua por surco</h2>
    <dl className={s.balanceValues}>
      {WATER_BALANCE_ROWS.map(({ key, label, tone }) => {
        const value = application[key];
        return <div className={`${s.balanceRow} ${s[tone]}`} key={key}
          data-metric={`application.${key}`} style={{ "--bar-width": `${(value / scale) * 100}%` }}>
          <dt>{label}</dt>
          <dd><Amount value={value} unit="L" label={label} /></dd>
        </div>;
      })}
    </dl>
    <p className={s.balanceNote}>El modelo estima el volumen infiltrado a partir de la lámina en la mitad del surco. El saldo es la diferencia respecto del volumen aplicado. El modelo no distingue escurrimiento, percolación profunda ni cuánto queda en la zona radicular.</p>
    <p className={s.hint}>Como cada cifra en litros se redondea por separado, la suma del infiltrado y el saldo visibles puede diferir en 1 L del volumen aplicado por surco.</p>
  </section>;
}

export function Metric({ snapshot, path }) {
  const metric = METRICS.find(item => item.path === path);
  return <div className={s.metric} data-metric={path}><dt>{metric.label}</dt><dd><Amount value={valueAt(snapshot.output, path)} unit={metric.unit} label={metric.label} /></dd></div>;
}
export function Group({ snapshot, title, description, category, paths, Icon }) {
  return <section className={`${s.group} ${s[category]}`} aria-label={title}>
    <h2><Icon aria-hidden="true" /> {title}</h2>{description && <p>{description}</p>}
    <dl className={s.metrics}>{paths.map(path => <Metric key={path} snapshot={snapshot} path={path} />)}</dl>
  </section>;
}

export function FurrowInfiltration({ snapshot }) {
  return <Group snapshot={snapshot} category="water" Icon={FaTint} title="Infiltración a lo largo del surco" paths={INFILTRATION_PATHS} />;
}

export function ResultReference({ snapshot, fields = FIELDS.filter(field => field.path !== "name") }) {
  return <section className={s.reference} aria-labelledby="simulation-inputs-title"><h2 id="simulation-inputs-title">Datos del escenario</h2>
    <details><summary>Ver datos ingresados</summary><dl className={s.inputList}>{fields.map(field => {
      const value = valueAt(snapshot.input, field.path);
      const unit = field.unit === "adimensional" ? "" : field.unit;
      return <div key={field.path}><dt>{field.label}</dt><dd>{field.type === "text" ? value || "Sin indicar" : `${formatResult(value).full}${unit ? ` ${unit}` : ""}`}</dd></div>;
    })}</dl></details>
  </section>;
}

export default function V2Results({ snapshot, example = false }) {
  const inspected = inspectV2Snapshot(snapshot);
  if (inspected.status !== "supported") return <section className={s.invalid} aria-label="Estado de resultados">
    <h1>Resultado no disponible</h1>
    <p role="alert">{inspected.status === "unsupported" ? "Esta simulación se hizo con una versión que ya no se puede consultar." : "No pudimos verificar los datos de esta simulación."}</p>
    {inspected.fatalItems && <><h2>Avisos de la simulación</h2><DiagnosticList items={inspected.fatalItems} /></>}
  </section>;
  const { simulation, input, output } = snapshot;
  return <article className={s.results} aria-label="Resultados de riego por surcos">
    <header className={s.header}><h1>Resultados del escenario</h1>{!example && <>
      <p className={s.name}>{simulation.name || "Simulación sin nombre"}</p>
      {simulation.irrigatedAt && <p className={s.hint}>Riego del <time dateTime={simulation.irrigatedAt}>{formatSimulationDate(simulation.irrigatedAt)}</time></p>}
      <time className={s.hint} dateTime={simulation.createdAt}>{simulation.irrigatedAt && "Guardado el "}{formatSimulationDate(simulation.createdAt)}</time>
    </>}</header>
    <section className={s.total} aria-label="Volumen total del escenario">
      <div><h2>Volumen total aplicado</h2><div data-metric="totals.totalAppliedVolumeM3"><Amount value={output.totals.totalAppliedVolumeM3} unit="m³" label="Volumen total en m³" large /></div></div>
      <div className={s.totalContext}><div data-metric="totals.totalAppliedVolumeL"><Amount value={output.totals.totalAppliedVolumeL} unit="L" label="Volumen total en litros" /></div><p>En <strong>{formatResult(input.furrow.furrowCount).full} {input.furrow.furrowCount === 1 ? "surco" : "surcos"}</strong></p></div>
    </section>
    <WaterBalance application={output.application} />
    <dl className={s.summary}>{SUMMARY_PATHS.map(path => <Metric key={path} snapshot={snapshot} path={path} />)}</dl>
    <p className={s.hint}>La eficiencia estimada expresa qué porcentaje del volumen aplicado representa el volumen infiltrado estimado.</p>
    <section className={s.diagnosticSection} aria-labelledby="irrigation-notices"><h2 id="irrigation-notices">Avisos de la simulación</h2><p>Interpretá estas estimaciones junto con las mediciones del lote.</p><DiagnosticList items={output.diagnostics.items} /></section>
    <div className={s.groups}>
      <Group snapshot={snapshot} category="crop" Icon={FaSeedling} title="Necesidad hídrica" description="Consumo diario estimado para el cultivo." paths={["waterNeed.dailyCropWaterUseMmPerDay"]} />
      <Group snapshot={snapshot} category="crop" Icon={FaSeedling} title="Avance y caudal" paths={["diagnostics.advanceRatioPct", "diagnostics.maxNonErosiveFlowLps"]} />
      <Group snapshot={snapshot} category="soil" Icon={FaLayerGroup} title="Agua disponible en el suelo" description="Los plazos teóricos se cuentan desde la capacidad de campo." paths={METRICS.filter(metric => metric.path.startsWith("soilWater.")).map(metric => metric.path)} />
      <FurrowInfiltration snapshot={snapshot} />
    </div>
    <ResultReference snapshot={snapshot} />
  </article>;
}
