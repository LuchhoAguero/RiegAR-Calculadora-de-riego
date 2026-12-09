import React from "react";
import { FaLayerGroup, FaSeedling } from "react-icons/fa";
import { inspectV1Snapshot, V1_INPUT_FIELDS, V1_METRICS } from "../../utils/irrigationV1Results.js";
import { formatSimulationDate } from "../../utils/irrigationV2Results.js";
import { DiagnosticList, FurrowInfiltration, Metric, Group, ResultReference, SUMMARY_PATHS, WaterBalance } from "./V2Results.jsx";
import s from "./V2Results.module.scss";

export default function V1Results({ snapshot }) {
  if (inspectV1Snapshot(snapshot).status !== "supported") return <section className={s.invalid}><h1>Resultado no disponible</h1><p role="alert">No pudimos verificar los datos de esta simulación histórica.</p></section>;
  const { simulation, output } = snapshot;
  return <article className={s.results} aria-label="Resultados históricos de riego">
    <header className={s.header}><h1>Resultados históricos</h1><p className={s.name}>{simulation.name || "Simulación sin nombre"}</p><time className={s.hint} dateTime={simulation.createdAt}>{formatSimulationDate(simulation.createdAt)}</time></header>
    <WaterBalance application={output.application} />
    <dl className={s.summary}>{SUMMARY_PATHS.map(path => <Metric key={path} snapshot={snapshot} path={path} />)}</dl>
    <section className={s.diagnosticSection} aria-labelledby="irrigation-notices"><h2 id="irrigation-notices">Avisos de la simulación</h2><p>Interpretá estas estimaciones junto con las mediciones del lote.</p><DiagnosticList items={output.diagnostics.items} /></section>
    <div className={`${s.groups} ${s.historicalGroups}`}>
      <Group snapshot={snapshot} category="crop" Icon={FaSeedling} title="Avance y caudal" paths={["diagnostics.advanceRatioPct", "diagnostics.maxNonErosiveFlowLps"]} />
      <Group snapshot={snapshot} category="soil" Icon={FaLayerGroup} title="Agua disponible en el suelo" paths={V1_METRICS.filter(metric => metric.path.startsWith("soilWater.")).map(metric => metric.path)} />
      <FurrowInfiltration snapshot={snapshot} />
    </div>
    <ResultReference snapshot={snapshot} fields={V1_INPUT_FIELDS} />
  </article>;
}
