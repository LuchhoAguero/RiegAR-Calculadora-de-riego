import React from "react";
import { Link } from "react-router-dom";
import { FiCalendar, FiEye } from "react-icons/fi";
import { V1_CONTRACT } from "../../utils/irrigationV1Results.js";
import { V2_CONTRACT, formatSimulationDate } from "../../utils/irrigationV2Results.js";
import s from "./RecentSimulationTable.module.scss";

const date = new Intl.DateTimeFormat("es-AR", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Argentina/Buenos_Aires" });
const hour = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires" });
const volume = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 });
const percent = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 1 });

export default function RecentSimulationTable({ items, labelledBy, showFarm = false, history = false }) {
  const headers = [...(history ? ["Fecha del riego", "Hora"] : ["Fecha"]), ...(showFarm ? ["Finca"] : []),
    "Simulación", "Volumen aplicado", "Eficiencia", "Acciones"];
  return (
    <div className={s.tableFrame}>
      <table className={`${s.table} ${showFarm ? "" : s.withoutFarm} ${history ? s.history : ""}`} role="table" aria-labelledby={labelledBy}>
        <thead role="rowgroup">
          <tr role="row">
            {headers.map(label => (
              <th key={label} scope="col" role="columnheader">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {items.map(({ farmName, simulation, model, summary }) => {
            const isV2 = model.contractVersion === V2_CONTRACT;
            const isV1 = model.contractVersion === V1_CONTRACT;
            const known = isV2 || isV1;
            const applied = isV2 ? summary.totalAppliedVolumeL : summary.appliedVolumeL;
            const name = simulation.name || (history ? "Simulación sin nombre" : "Riego por surcos");
            const dateValue = simulation.irrigatedAt || (history ? null : simulation.createdAt);
            const warnings = known && summary.diagnostics.severities.includes("warning");
            return (
              <tr key={simulation.id} role="row" data-simulation={history ? simulation.id : undefined}>
                <td role="cell">
                  {history && <span className={s.mobileLabel} aria-hidden="true">Fecha del riego</span>}
                  {dateValue ? <time className={s.date} dateTime={dateValue}><FiCalendar aria-hidden="true" />{date.format(new Date(dateValue))}</time> : "Sin registrar"}
                </td>
                {history && <td role="cell">
                  <span className={s.mobileLabel} aria-hidden="true">Hora</span>
                  {dateValue ? <time dateTime={dateValue}>{hour.format(new Date(dateValue))}</time> : "—"}
                </td>}
                {showFarm && <td role="cell" className={s.farmName}>{farmName}</td>}
                <td role="cell" className={s.scenario}>
                  {name}
                  {history && isV1 && <small className={s.historical}>Histórica</small>}
                  {history && known && <details className={s.details}>
                    <summary>Datos de la simulación</summary>
                    <p>Guardada el {formatSimulationDate(simulation.createdAt)}</p>
                    <p>Lámina objetivo {volume.format(summary.targetDepthMm)} mm</p>
                    {isV2 && <>
                      <p>Aplicado por surco {volume.format(summary.appliedVolumeL)} L</p>
                      <p data-summary="furrowCount">{volume.format(summary.furrowCount)} surcos</p>
                    </>}
                    {summary.diagnostics.count > 0 && <p>{summary.diagnostics.count === 1 ? "1 aviso" : `${summary.diagnostics.count} avisos`}{warnings && " · Incluye advertencias"}</p>}
                  </details>}
                  {history && !known && <p className={s.unavailable}>El detalle de esta simulación histórica no está disponible.</p>}
                </td>
                <td role="cell" className={s.metric}>
                  <span className={s.mobileLabel} aria-hidden="true">Volumen aplicado</span>
                  {known ? <span data-summary={history && isV2 ? "totalAppliedVolumeL" : undefined}>{volume.format(applied / 1000)} m³{!isV2 && <small className={s.perFurrow}> por surco</small>}</span> : "—"}
                </td>
                <td role="cell" className={s.metric}>
                  <span className={s.mobileLabel} aria-hidden="true">Eficiencia</span>
                  {known ? <span className={s.efficiency}>{percent.format(summary.applicationEfficiencyPct / 100)}</span> : "—"}
                </td>
                <td role="cell" className={s.actions}>
                  {known && <Link className={s.resultLink} to={`/fincas/${simulation.fincaId}/simulaciones/${simulation.id}`}
                    aria-label={`Ver resultado de ${simulation.name || (history ? `simulación ${simulation.id}` : name)}${showFarm ? ` en ${farmName}` : ""}`}>
                    <FiEye aria-hidden="true" />{(showFarm || history) && " Ver resultado"}
                  </Link>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
