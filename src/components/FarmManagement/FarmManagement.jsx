import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiCalendar, FiCheck, FiDroplet, FiFilter, FiPlus } from "react-icons/fi";
import {
  createFarmWatering, getFarmManagementOverview, getFarmWaterings,
  saveFarmRecord, updateFarmWatering,
} from "../../services/apiService.js";
import { fieldIssue, localDate, localTime, measurement, volumeMethods, waterSources } from "../../utils/farmManagement.js";
import frame from "../PageFrame/PageFrame.module.scss";
import { EntryDialog, Options, useEntryForm, WateringDialog } from "./FarmManagementDialogs.jsx";
import styles from "./FarmManagement.module.scss";
import SectorInput from "./SectorInput.jsx";

export function usePagedRecords(fincaId, load, filter) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setView(null);
    setError("");
    Promise.resolve().then(() => load(fincaId, page, filter, controller.signal)).then(data => {
      if (!controller.signal.aborted) setView(data);
    }).catch(reason => {
      if (!controller.signal.aborted) setError(reason.message || "No pudimos consultar los registros.");
    });
    return () => controller.abort();
  }, [fincaId, load, page, filter, revision]);
  return { page, setPage, view, error, refresh: () => setRevision(value => value + 1) };
}

const emptyWateringFilters = { sector: "", sectorId: "", desde: "", hasta: "", sistema: "", fuente: "" };
const loadWateringHistory = (id, page, filters, signal) =>
  getFarmWaterings(id, page, { ...filters, incluirAnulados: true }, signal);

function VoidWateringDialog({ record, onSave, onClose }) {
  const form = useEntryForm({ motivo: "" }, fields => {
    const motivo = fields.motivo.trim();
    if (!motivo) throw fieldIssue("motivo", "Ingresá el motivo de la anulación.");
    return { motivo };
  }, onSave, onClose);

  return <EntryDialog title="Anular riego" description="El riego seguirá en el historial y se descontará de los totales."
    form={form} label="Confirmar anulación" inlineErrors danger>
    <p className={styles.full}><DateTime value={record.realizadoEn} /> · {record.sectorNombre || record.sector || "Toda la finca"}</p>
    <label className={styles.full}>Motivo de la anulación
      <textarea required rows={3} maxLength={500} {...form.field("motivo")} />
      {form.feedback("motivo")}
    </label>
  </EntryDialog>;
}

export function ListStatus({ list, empty }) {
  if (list.error) return <div className={styles.notice}>
    <p className={styles.error} role="alert">{list.error}</p>
    <button className={frame.secondary} type="button" onClick={list.refresh}>Volver a consultar</button>
  </div>;
  if (!list.view) return <p role="status">Cargando registros…</p>;
  if (!list.view.items.length) return <p className={styles.help}>{empty}</p>;
  return null;
}

export function Pagination({ list }) {
  if (!list.view || (list.page === 1 && !list.view.hasMore)) return null;
  return <nav aria-label="Paginación" className={styles.actions}>
    <button type="button" className={frame.secondary} disabled={list.page === 1} onClick={() => list.setPage(list.page - 1)}>Anterior</button>
    <span>Página {list.page}</span>
    <button type="button" className={frame.secondary} disabled={!list.view.hasMore} onClick={() => list.setPage(list.page + 1)}>Siguiente</button>
  </nav>;
}

export function DateTime({ value }) {
  return value ? <time dateTime={value}>{localDate.format(new Date(value))} · {localTime.format(new Date(value))}</time> : "Sin fecha";
}

export function FarmManagementOverview({ fincaId }) {
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [revision, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    getFarmManagementOverview(fincaId, controller.signal).then(data => {
      if (!controller.signal.aborted) setView(data);
    }).catch(reason => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [fincaId, revision]);
  if (error) return <div className={styles.notice}>
    <p role="alert">{error}</p>
    <button type="button" className={frame.secondary} onClick={() => retry(value => value + 1)}>Volver a consultar</button>
  </div>;
  if (!view) return <p role="status">Consultando riegos y tareas…</p>;
  return <div className={styles.overview}>
    <Link className={frame.card} to="#riegos-finca">
      <FiDroplet aria-hidden="true" /><span>Último riego<strong>{view.ultimoRiego ? <DateTime value={view.ultimoRiego.realizadoEn} /> : "Sin riegos registrados"}</strong></span>
    </Link>
    <Link className={frame.card} to="#tareas-finca">
      <FiCalendar aria-hidden="true" /><span>Próxima tarea<strong>{view.proximaTarea?.titulo || "Sin tareas programadas"}</strong>
      {view.proximaTarea && <DateTime value={view.proximaTarea.programadaEn} />}</span>
    </Link>
    <Link className={frame.card} to="#tareas-finca">
      <FiCheck aria-hidden="true" /><span>Tareas vencidas<strong>{view.vencidas}</strong></span>
    </Link>
  </div>;
}

export function FarmWaterings({ fincaId, canSimulate, initialSector = "", initialCreate = false }) {
  const [filters, setFilters] = useState(() => ({ ...emptyWateringFilters, sectorId: initialSector }));
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const list = usePagedRecords(fincaId, loadWateringHistory, appliedFilters);
  const [editor, setEditor] = useState(initialCreate ? {} : null);
  const [message, setMessage] = useState("");
  const filtersActive = Object.values(appliedFilters).some(Boolean);

  function saved(notice) {
    setMessage(notice);
    setEditor(null);
    list.setPage(1);
    list.refresh();
  }

  function changeFilter(event) {
    const { name, value } = event.target;
    setFilters(current => ({ ...current, [name]: value }));
  }

  function filterHistory(event) {
    event.preventDefault();
    const next = { ...filters, sector: filters.sector.trim() };
    setFilters(next);
    setAppliedFilters(next);
    list.setPage(1);
  }

  function clearFilters() {
    setFilters(emptyWateringFilters);
    setAppliedFilters(emptyWateringFilters);
    list.setPage(1);
  }

  return <section className={frame.card} aria-labelledby="riegos-finca">
    <div className={styles.heading}>
      <h2 id="riegos-finca" tabIndex={-1}>Riegos</h2>
      <button className={frame.primary} type="button" onClick={() => { setMessage(""); setEditor({}); }}><FiPlus aria-hidden="true" /> Registrar riego</button>
    </div>
    {message && <p className={styles.success} role="status">{message}</p>}
    <form className={styles.wateringFilters} aria-label="Filtrar historial de riegos" onSubmit={filterHistory}>
      <div className={styles.filterFields}>
        <SectorInput fincaId={fincaId} input={{ name: "sectorId", value: filters.sectorId, onChange: changeFilter }} empty="Todos los sectores" />
        <label>Sector o lote
          <input type="search" name="sector" value={filters.sector} onChange={changeFilter} maxLength={120} placeholder="Ej. Cuadro Norte" />
        </label>
        <label>Desde
          <input type="date" name="desde" value={filters.desde} onChange={changeFilter} min="1000-01-01" max={filters.hasta || "9999-12-31"} />
        </label>
        <label>Hasta
          <input type="date" name="hasta" value={filters.hasta} onChange={changeFilter} min={filters.desde || "1000-01-01"} max="9999-12-31" />
        </label>
        <label>Sistema de riego <input type="search" name="sistema" value={filters.sistema} onChange={changeFilter} maxLength={120} /></label>
        <label>Fuente <select name="fuente" value={filters.fuente} onChange={changeFilter}><Options items={waterSources} empty="Todas" /></select></label>
      </div>
      <div className={styles.actions}>
        <button className={frame.secondary} type="submit"><FiFilter aria-hidden="true" /> Filtrar</button>
        {(filtersActive || Object.values(filters).some(Boolean)) &&
          <button className={frame.secondary} type="button" onClick={clearFilters}>Limpiar filtros</button>}
      </div>
    </form>
    <ListStatus list={list} empty={filtersActive ? "No hay riegos que coincidan con estos filtros." : "Todavía no hay riegos registrados para esta finca."} />
    {list.view?.items.length > 0 && <div className={styles.tableFrame}>
      <table className={styles.table} role="table" aria-labelledby="riegos-finca">
        <thead role="rowgroup"><tr role="row">
          {["Fecha", "Hora", "Sector", "Duración", "Volumen", "Acciones"].map(label => <th role="columnheader" scope="col" key={label}>{label}</th>)}
        </tr></thead>
        <tbody role="rowgroup">{list.view.items.map(item => {
          const date = new Date(item.realizadoEn);
          const fields = [
            ["Fecha", <time dateTime={item.realizadoEn}>{localDate.format(date)}</time>],
            ["Hora", <time dateTime={item.realizadoEn}>{localTime.format(date)}</time>],
            ["Sector", item.sectorNombre || item.sector || "Sin indicar"],
            ["Duración", item.duracionMin == null ? "—" : measurement.format(item.duracionMin) + " min"],
            ["Volumen", item.volumenM3 == null ? "—" : measurement.format(item.volumenM3) + " m³"],
          ];
          return <tr key={item.id} role="row">
            {fields.map(([label, value]) => <td role="cell" key={label}><span className={styles.mobileLabel} aria-hidden="true">{label}</span>{value}</td>)}
            <td role="cell" className={styles.tableActions}>
              <div className={styles.actions}>
                {item.anuladoEn ? <span className={styles.status}>Anulado</span> : <>
                  <button className={frame.secondary} type="button" onClick={() => { setMessage(""); setEditor({ record: item }); }}>Editar</button>
                  <button className={styles.taskAction} data-tone="red" type="button" onClick={() => {
                    setMessage(""); setEditor({ record: item, void: true });
                  }}>Anular</button>
                </>}
                {item.simulacionId ? <Link className={frame.secondary} to={"/fincas/" + fincaId + "/simulaciones/" + item.simulacionId}>Ver simulación</Link>
                  : canSimulate && !item.anuladoEn && <Link className={frame.secondary} to={"/fincas/" + fincaId + "/simulaciones/nueva?riego=" + item.id}>Iniciar simulación <FiArrowRight aria-hidden="true" /></Link>}
              </div>
              {item.anuladoEn && <details><summary>Detalles de la anulación</summary>
                <p><DateTime value={item.anuladoEn} /></p><p>{item.motivoAnulacion}</p>
              </details>}
              {item.observaciones && <details><summary>Observaciones</summary><p>{item.observaciones}</p></details>}
              {(item.fuente || item.metodoVolumen || item.sistemaRiego || item.caudalLps || item.superficieHa || item.responsable || item.finalizadoEn) &&
                <details><summary>Datos de aplicación</summary>
                  <p>{[waterSources[item.fuente], item.sistemaRiego,
                    item.caudalLps && `${measurement.format(item.caudalLps)} L/s`,
                    item.superficieHa && `${measurement.format(item.superficieHa)} ha`,
                    volumeMethods[item.metodoVolumen], item.responsable].filter(Boolean).join(" · ")}</p>
                  {item.finalizadoEn && <p>Fin · <DateTime value={item.finalizadoEn} /></p>}
                </details>}
            </td>
          </tr>;
        })}</tbody>
      </table>
    </div>}
    <Pagination list={list} />
    {editor?.void && <VoidWateringDialog record={editor.record} onClose={() => setEditor(null)} onSave={async body => {
      await saveFarmRecord(fincaId, "riegos", body, editor.record.id, "/anulacion");
      saved("Riego anulado. Se descontó de los totales.");
    }} />}
    {editor && !editor.void && <WateringDialog fincaId={fincaId} record={editor.record} onClose={() => setEditor(null)} onSave={async (body, registroId) => {
      if (editor.record) await updateFarmWatering(fincaId, editor.record.id, body);
      else await createFarmWatering(fincaId, { ...body, registroId });
      saved(editor.record ? "Riego actualizado." : "Riego registrado.");
    }} />}
  </section>;
}
