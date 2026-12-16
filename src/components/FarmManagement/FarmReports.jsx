import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiDownload, FiPrinter } from "react-icons/fi";
import { farmRecords } from "../../services/apiService.js";
import { farmLocation } from "../../utils/farmProfile.js";
import { buildFarmCsv, orderReportTasks } from "../../utils/farmReport.js";
import { localDate, localTime, measurement, taskStatuses, volumeMethods, waterSources } from "../../utils/farmManagement.js";
import frame from "../PageFrame/PageFrame.module.scss";
import { Options } from "./FarmManagementDialogs.jsx";
import SectorInput from "./SectorInput.jsx";
import s from "./FarmManagement.module.scss";

const types = { general: "General de finca", riegos: "Riegos realizados", consumo: "Consumo hídrico", sector: "Por sector",
  tareas: "Tareas", observaciones: "Cuaderno de campo", tratamientos: "Tratamientos", simulaciones: "Simulaciones" };
const reportResources = ["riegos", "tareas", "observaciones", "tratamientos", "simulaciones"];
const initial = { type: "general", sectorId: "", desde: "", hasta: "" };
const dateText = value => value ? `${localDate.format(new Date(value))} ${localTime.format(new Date(value))}` : "";
const dateOnly = value => value.split("-").reverse().join("/");
function reportPeriod({ desde, hasta }) {
  if (desde && hasta) return `${dateOnly(desde)} a ${dateOnly(hasta)}`;
  if (desde) return `Desde ${dateOnly(desde)}`;
  if (hasta) return `Hasta ${dateOnly(hasta)}`;
  return "Completo";
}
const area = value => value == null ? "" : measurement.format(value) + " ha";
const columns = {
  riegos: ["Fecha y hora", "Sector", "Duración (min)", "Volumen (m³)", "Fuente", "Método de volumen"],
  tareas: ["Fecha programada", "Tarea", "Estado", "Prioridad", "Responsable"],
  observaciones: ["Fecha y hora", "Título", "Importancia", "Descripción", "Próxima revisión"],
  tratamientos: ["Fecha y hora", "Producto", "Dosis informada", "Superficie", "Responsable"],
  simulaciones: ["Fecha y hora", "Nombre", "Referencia"],
};
const rowValues = {
  riegos: row => [dateText(row.realizadoEn), row.sectorNombre ?? row.sector, row.duracionMin, row.volumenM3, waterSources[row.fuente], volumeMethods[row.metodoVolumen]],
  tareas: row => [dateText(row.programadaEn), row.titulo, taskStatuses[row.vencida ? "vencida" : row.estado], row.prioridad, row.responsable],
  observaciones: row => [dateText(row.realizadoEn), row.titulo, row.importancia, row.descripcion, dateText(row.revisionEn)],
  tratamientos: row => [dateText(row.realizadoEn), row.producto, row.dosis == null ? "" : `${row.dosis} ${row.unidadDosis}`, area(row.superficieHa), row.responsable],
  simulaciones: row => [dateText(row.creadoEn), row.nombre, row.id],
};

async function collect(fincaId, section, filters, signal) {
  const items = [];
  const resource = section === "simulaciones" ? "simulaciones-informe" : section;
  for (let page = 1; page <= 25; page++) {
    const result = await farmRecords(fincaId, resource, page, filters, signal);
    items.push(...result.items);
    if (!result.hasMore) return items;
  }
  throw new Error("La selección supera los 500 registros por sección. Acotá el rango de fechas y volvé a generar el informe.");
}

function waterTable(items) {
  const measured = items.filter(item => item.volumenM3 !== null);
  const durations = items.filter(item => item.duracionMin !== null);
  const grouped = new Map();
  for (const record of items) {
    const key = record.sectorId ?? record.sector ?? "none";
    const totals = grouped.get(key) ?? { nombre: record.sectorNombre ?? record.sector ?? "Sin sector asignado", count: 0, missing: 0, volume: null };
    totals.count++;
    if (record.volumenM3 === null) totals.missing++;
    else totals.volume = (totals.volume ?? 0) + record.volumenM3;
    grouped.set(key, totals);
  }
  const round = value => Math.round(value * 1000) / 1000;
  return [{
    title: "Balance de riegos realizados", headers: ["Riegos", "Con volumen", "Sin volumen", "Volumen (m³)", "Horas informadas"],
    rows: [[items.length, measured.length, items.length - measured.length,
      measured.length ? round(measured.reduce((sum, item) => sum + item.volumenM3, 0)) : null,
      durations.length ? round(durations.reduce((sum, item) => sum + item.duracionMin, 0) / 60) : null]],
  }, { title: "Volumen por sector", headers: ["Sector", "Riegos", "Sin volumen", "Volumen (m³)"],
    rows: [...grouped.values()].map(group => [group.nombre, group.count, group.missing, group.volume === null ? null : round(group.volume)]) }];
}

function ReportBody({ report }) {
  return <>
    <header><strong>RiegAR</strong><h2>{report.title}</h2><p>{report.farm} · {report.location}</p>
      <p>Período {report.period} · Emitido {dateText(report.issued)}</p></header>
    {report.tables.map(table => <section key={table.title}>
      <h3>{table.title}</h3>
      {table.rows.length ? <div className={s.reportTable}><table><thead><tr>{table.headers.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{table.rows.map((row, index) => <tr key={index}>{row.map((cell, i) => <td key={i}>{cell ?? "—"}</td>)}</tr>)}</tbody>
      </table></div> : <p>No hay registros para este período.</p>}
    </section>)}
    <p>Los volúmenes corresponden a riegos realizados. Los datos faltantes se indican con un guion.</p>
  </>;
}

export default function FarmReports({ fincaId, farm }) {
  const [filters, setFilters] = useState(initial);
  const [included, setIncluded] = useState(reportResources);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef(null);
  useEffect(() => () => active.current?.abort(), []);
  function change(event) {
    const { name, value } = event.target;
    setFilters(current => ({ ...current, [name]: value }));
    setReport(null);
  }
  async function generate(event) {
    event.preventDefault();
    if (active.current && !active.current.signal.aborted) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true); setReport(null); setError("");
    try {
      const { type, ...constraints } = filters;
      if (type === "sector" && !constraints.sectorId) throw new Error("Elegí un sector para generar el informe.");
      const sections = ["general", "sector"].includes(type)
        ? reportResources.filter(section => included.includes(section))
        : [type === "consumo" ? "riegos" : type];
      if (!sections.length) throw new Error("Elegí por lo menos una sección.");
      const data = await Promise.all(sections.map(section => collect(fincaId, section, constraints, controller.signal)));
      const tables = [];
      if (type === "general") tables.push({ title: "Datos de la finca", headers: ["Superficie total", "Superficie irrigada", "Cultivo"],
        rows: [[area(farm.superficie_ha), area(farm.superficie_irrigada_ha), farm.cultivo_principal]] });
      for (const [index, section] of sections.entries()) {
        const items = section === "tareas" ? orderReportTasks(data[index]) : data[index];
        if (section === "riegos") tables.push(...waterTable(items));
        if (type !== "consumo") tables.push({ title: types[section], headers: columns[section], rows: items.map(rowValues[section]) });
      }
      if (!controller.signal.aborted) setReport({ title: types[type], farm: farm.nombre_finca,
        location: farmLocation(farm) || "Ubicación sin indicar", period: reportPeriod(constraints),
        issued: new Date().toISOString(), tables });
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
      controller.abort();
    } finally {
      if (active.current === controller) { active.current = null; setBusy(false); }
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([buildFarmCsv(report.tables, { ...report, issued: dateText(report.issued) })], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "riegar-informe.csv"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className={frame.card} aria-labelledby="informes-finca">
    <h2 id="informes-finca" tabIndex={-1}>Informes</h2>
    <form className={s.wateringFilters} onSubmit={generate} aria-busy={busy}>
      <fieldset className={s.form} disabled={busy}>
        <label>Tipo de informe <select name="type" value={filters.type} onChange={change}><Options items={types} /></select></label>
        <SectorInput fincaId={fincaId} empty="Todos los sectores" input={{ name: "sectorId", value: filters.sectorId, onChange: change }} />
        <label>Desde <input type="date" name="desde" value={filters.desde} max={filters.hasta || undefined} onChange={change} /></label>
        <label>Hasta <input type="date" name="hasta" value={filters.hasta} min={filters.desde || undefined} onChange={change} /></label>
        {["general", "sector"].includes(filters.type) && <fieldset className={`${s.full} ${s.reportSections}`}>
          <legend>Secciones del informe</legend>
          <div className={s.reportSectionOptions}>
            {reportResources.map(resource => <label className={s.reportSectionOption} key={resource}>
              <input type="checkbox" checked={included.includes(resource)} onChange={event => {
                const { checked } = event.target;
                setIncluded(current => checked ? [...current, resource] : current.filter(value => value !== resource));
                setReport(null);
              }} />
              <span>{types[resource]}</span>
            </label>)}
          </div>
        </fieldset>}
        <button type="submit" className={`${frame.primary} ${s.reportSubmit}`}>{busy ? "Generando informe…" : "Generar informe"}</button>
      </fieldset>
    </form>
    {error && <p role="alert" className={s.error}>{error}</p>}
    {report && <>
      <div className={s.actions}><button className={frame.secondary} type="button" onClick={download}><FiDownload aria-hidden="true" /> Descargar CSV</button>
        <button className={frame.secondary} type="button" onClick={() => window.print()}><FiPrinter aria-hidden="true" /> Imprimir o guardar PDF</button></div>
      <div className={s.reportPreview}><ReportBody report={report} /></div>
      {createPortal(<div className={s.printReport}><ReportBody report={report} /></div>, document.body)}
    </>}
  </section>;
}
