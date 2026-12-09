import React, { useState } from "react";
import { Link } from "react-router-dom";
import { FiArchive, FiEdit2, FiPlus, FiRotateCcw } from "react-icons/fi";
import { farmRecords, saveFarmRecord } from "../../services/apiService.js";
import { measurement } from "../../utils/farmManagement.js";
import frame from "../PageFrame/PageFrame.module.scss";
import { DateTime, ListStatus, Pagination, usePagedRecords } from "./FarmManagement.jsx";
import { EntryDialog, useEntryForm } from "./FarmManagementDialogs.jsx";
import s from "./FarmManagement.module.scss";

const statuses = { implantacion: "En implantación", produccion: "En producción", descanso: "En descanso", otro: "Otro" };
const empty = { nombre: "", superficieHa: "", cultivo: "", codigo: "", variedad: "", sistemaRiego: "",
  implantacion: "", estadoProductivo: "produccion", tipoSuelo: "", observaciones: "" };
const toFields = record => Object.fromEntries(Object.entries(empty).map(([key, fallback]) => [key, String(record?.[key] ?? fallback)]));
const load = (fincaId, page, filters, signal) => farmRecords(fincaId, "sectores", page, filters, signal);

function SectorDialog({ record, onClose, onSave }) {
  const form = useEntryForm(() => toFields(record), fields => ({
    ...fields, superficieHa: fields.superficieHa.trim().replace(",", "."),
  }), onSave, onClose);
  return <EntryDialog title={record ? "Editar sector" : "Nuevo sector"} form={form} label="Guardar sector">
    <label>Nombre <input required maxLength={120} {...form.field("nombre")} /></label>
    <label>Código <input maxLength={32} {...form.field("codigo")} /></label>
    <label>Superficie (ha) <input required inputMode="decimal" maxLength={13} {...form.field("superficieHa")} /></label>
    <label>Cultivo <input required maxLength={120} list="cultivos-habituales" {...form.field("cultivo")} /></label>
    <datalist id="cultivos-habituales">{["Vid", "Olivo", "Frutales", "Hortalizas", "Pasturas"].map(name => <option key={name} value={name} />)}</datalist>
    <label>Variedad <input maxLength={120} {...form.field("variedad")} /></label>
    <label>Sistema de riego <input maxLength={120} {...form.field("sistemaRiego")} /></label>
    <label>Implantación <input type="date" {...form.field("implantacion")} /></label>
    <label>Estado productivo <select {...form.field("estadoProductivo")}>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label>Tipo de suelo <input maxLength={120} {...form.field("tipoSuelo")} /></label>
    <label className={s.full}>Observaciones <textarea rows={3} maxLength={1500} {...form.field("observaciones")} /></label>
  </EntryDialog>;
}

export default function FarmSectors({ fincaId }) {
  const [filters, setFilters] = useState({ q: "", cultivo: "", estado: "activo" });
  const [applied, setApplied] = useState(filters);
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({});
  const list = usePagedRecords(fincaId, load, applied);

  async function archive(record) {
    if (busy) return;
    setBusy(true);
    try {
      await saveFarmRecord(fincaId, "sectores", { archivado: !record.archivadoEn }, record.id, "/estado");
      setNotice({ success: record.archivadoEn ? "Sector reactivado." : "Sector archivado." });
      list.setPage(1);
      list.refresh();
    } catch (error) { setNotice({ error: error.message }); }
    finally { setBusy(false); }
  }

  return <section className={frame.card} aria-labelledby="sectores-finca">
    <div className={s.heading}>
      <h2 id="sectores-finca" tabIndex={-1}>Sectores y cultivos</h2>
      <button className={frame.primary} type="button" onClick={() => setEditor({})}><FiPlus aria-hidden="true" /> Nuevo sector</button>
    </div>
    {list.view && <p className={s.help}>{list.view.totalActivos} activos · {measurement.format(list.view.superficieRegistrada)} ha registradas
      {list.view.superficieDisponible >= 0 && list.view.superficieDisponible !== null && ` · ${measurement.format(list.view.superficieDisponible)} ha disponibles`}</p>}
    {list.view?.superficieDisponible < 0 && <p className={s.error} role="status">Los sectores activos superan la superficie declarada de la finca.</p>}
    <form className={s.wateringFilters} aria-label="Filtrar sectores" onSubmit={event => { event.preventDefault(); setApplied({ ...filters }); list.setPage(1); }}>
      <div className={s.filterFields}>
        <label>Nombre <input type="search" value={filters.q} onChange={event => setFilters({ ...filters, q: event.target.value })} /></label>
        <label>Cultivo <input type="search" value={filters.cultivo} onChange={event => setFilters({ ...filters, cultivo: event.target.value })} /></label>
        <label>Estado <select value={filters.estado} onChange={event => setFilters({ ...filters, estado: event.target.value })}>
          <option value="activo">Activos</option><option value="archivado">Archivados</option><option value="todos">Todos</option>
        </select></label>
      </div>
      <div className={s.actions}><button className={frame.secondary} type="submit">Filtrar</button></div>
    </form>
    {notice.success && <p role="status" className={s.success}>{notice.success}</p>}
    {notice.error && <p role="alert" className={s.error}>{notice.error}</p>}
    <ListStatus list={list} empty="No hay sectores que coincidan con estos filtros." />
    {list.view?.items.length > 0 && <ul className={s.tasks}>{list.view.items.map(record => <li key={record.id}>
      <div className={s.heading}><h3>{record.nombre}{record.codigo && ` · ${record.codigo}`}</h3>
        <span className={s.status}>{record.archivadoEn ? "Archivado" : statuses[record.estadoProductivo]}</span></div>
      <p>{[record.cultivo, record.variedad, `${measurement.format(record.superficieHa)} ha`, record.sistemaRiego].filter(Boolean).join(" · ")}</p>
      <p className={s.help}>Último riego · <DateTime value={record.ultimoRiegoEn} /></p>
      {(record.implantacion || record.tipoSuelo || record.observaciones) && <details><summary>Datos del sector</summary>
        {record.implantacion && <p>Implantación · {record.implantacion.split("-").reverse().join("/")}</p>}
        {record.tipoSuelo && <p>Suelo · {record.tipoSuelo}</p>}{record.observaciones && <p>{record.observaciones}</p>}
      </details>}
      <div className={s.actions}>
        <Link className={frame.secondary} to={{ search: `?sectorId=${record.id}`, hash: "#riegos-finca" }}>Ver riegos</Link>
        <button className={frame.secondary} type="button" onClick={() => setEditor({ record })}><FiEdit2 aria-hidden="true" /> Editar</button>
        <button className={frame.secondary} type="button" disabled={busy} onClick={() => archive(record)}>
          {record.archivadoEn ? <FiRotateCcw aria-hidden="true" /> : <FiArchive aria-hidden="true" />}
          {record.archivadoEn ? "Reactivar" : "Archivar"}
        </button>
      </div>
    </li>)}</ul>}
    <Pagination list={list} />
    {editor && <SectorDialog record={editor.record} onClose={() => setEditor(null)} onSave={async (body, registroId) => {
      await saveFarmRecord(fincaId, "sectores", editor.record ? body : { ...body, registroId }, editor.record?.id);
      setNotice({ success: editor.record ? "Sector actualizado." : "Sector creado." });
      setEditor(null);
      list.setPage(1);
      list.refresh();
    }} />}
  </section>;
}
