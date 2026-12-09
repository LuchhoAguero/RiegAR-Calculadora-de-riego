import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getFarmResource } from "../../services/apiService.js";
import { measurement, taskStatuses } from "../../utils/farmManagement.js";
import frame from "../PageFrame/PageFrame.module.scss";
import { DateTime } from "./FarmManagement.jsx";
import s from "./FarmManagement.module.scss";

const value = (number, unit = "") => number === null ? "Sin datos" : measurement.format(number) + (unit ? " " + unit : "");
const sections = { Riego: "riegos", "Tarea completada": "tareas", Observación: "cuaderno", Tratamiento: "tratamientos", Simulación: "simulaciones" };

function Bars({ title, items, unit }) {
  const max = Math.max(1, ...items.map(item => item.value ?? 0));
  return <div><h3>{title}</h3>{items.length === 0 ? <p>Sin registros para este período.</p>
    : <ul className={s.bars}>{items.map(item => <li key={item.key ?? item.label}>
      <span>{item.label}</span>
      {item.value !== null && <meter aria-label={item.label} value={item.value} max={max} />}
      <strong>{value(item.value, unit)}</strong>
    </li>)}</ul>}</div>;
}

export default function FarmIndicators({ fincaId }) {
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getFarmResource(fincaId, "indicadores", controller.signal).then(result => {
      if (!controller.signal.aborted) { setView(result); setError(""); }
    }).catch(reason => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [fincaId, retry]);
  if (error) return <section className={frame.card}><p role="alert">{error}</p><button type="button" className={frame.secondary}
    onClick={() => setRetry(value => value + 1)}>Volver a consultar indicadores</button></section>;
  if (!view) return <p role="status">Cargando indicadores de la finca.</p>;
  const counts = view.tareas;
  return <section className={frame.card} aria-labelledby="indicadores-finca">
    <h2 id="indicadores-finca">Agua y trabajo en la finca</h2>
    <dl className={s.cards}>
      <div><dt>Volumen del mes</dt><dd>{value(view.mes.volumen, "m³")}</dd></div>
      <div><dt>Volumen del año</dt><dd>{value(view.anio.volumen, "m³")}</dd></div>
      <div><dt>Horas de riego del mes</dt><dd>{value(view.mes.horas, "h")}</dd></div>
      <div><dt>Riegos del mes</dt><dd>{view.mes.cantidad} · {view.mes.sinVolumen} sin volumen</dd></div>
      <div><dt>Consumo mensual por hectárea de finca</dt><dd>{value(view.volumenPorHa, "m³/ha")}</dd></div>
      <div><dt>Sectores activos</dt><dd>{view.sectores.activos} · {value(view.sectores.superficie, "ha")}</dd></div>
    </dl>
    {view.clima && <p><Link to="#clima-finca">Clima · {value(view.clima.actual.temperatura, "°C")}</Link>
      {view.clima.proximoDia && ` · Lluvia prevista ${value(view.clima.proximoDia.lluvia, "mm")}`} · {view.clima.fuente}</p>}
    <div className={s.charts}>
      <Bars title="Evolución mensual" unit="m³" items={view.tendencia.map(row => ({ label: row.periodo, value: row.volumen }))} />
      <Bars title="Volumen por sector este mes" unit="m³" items={view.porSector.map(row => ({ key: row.id ?? "none", label: row.nombre, value: row.volumen }))} />
      <Bars title="Tareas por estado" items={Object.entries(taskStatuses).filter(([key]) => key !== "vencida")
        .map(([key, label]) => ({ label, value: counts[key] ?? 0 }))} />
    </div>
    <div className={s.charts}>
      <div><h3>Próximos trabajos</h3>
        <p>Turno de agua · {view.proximoTurno ? <Link to="#turnos-finca"><DateTime value={view.proximoTurno.fecha} /></Link> : "Sin turnos próximos"}</p>
        {view.revisiones.map(row => <p key={row.id}><Link to="#cuaderno-finca">{row.titulo}</Link> · <DateTime value={row.fecha} /></p>)}
      </div>
      <div><h3>Actividad reciente</h3>
        {view.actividad.length ? <ul>{view.actividad.map(row => <li key={`${row.tipo}-${row.id}`}>
          <Link to={row.tipo === "Simulación" ? `/fincas/${fincaId}/simulaciones/${row.id}` : `?registro=${row.id}#${sections[row.tipo]}-finca`}>{row.titulo}</Link>
          {" · "}<DateTime value={row.fecha} />
        </li>)}</ul> : <p>Todavía no hay actividad registrada.</p>}
      </div>
    </div>
  </section>;
}
