import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiEdit2, FiPlus } from "react-icons/fi";
import { farmRecords, saveFarmRecord } from "../../services/apiService.js";
import { localIrrigationDateInput } from "../../utils/irrigationDate.js";
import { fieldIssue, measurement, readMeasurement, taskPriorities, taskStatuses, waterSources } from "../../utils/farmManagement.js";
import frame from "../PageFrame/PageFrame.module.scss";
import { DateTime, ListStatus, Pagination, usePagedRecords } from "./FarmManagement.jsx";
import { EntryDialog, Options, optionalDate, useEntryForm, WateringDialog } from "./FarmManagementDialogs.jsx";
import SectorInput from "./SectorInput.jsx";
import s from "./FarmManagement.module.scss";

const observationKinds = {
  cultivo: "Estado general del cultivo", hidrico: "Estado hídrico", humedad: "Humedad del suelo", plagas: "Plagas",
  enfermedades: "Enfermedades", malezas: "Malezas", nutricion: "Deficiencias nutricionales", clima: "Daños climáticos",
  riego: "Infraestructura de riego", mantenimiento: "Mantenimiento", visita: "Visita técnica", otra: "Otra",
};
const treatmentKinds = {
  fertilizacion: "Fertilización", fungicida: "Fungicida", insecticida: "Insecticida", herbicida: "Herbicida",
  control_biologico: "Control biológico", fitosanitario: "Tratamiento fitosanitario", enmienda: "Enmienda", otro: "Otro",
};
const turnStates = { programado: "Programado", en_curso: "En curso", finalizado: "Finalizado", cancelado: "Cancelado" };
const units = { l: "L", ml: "mL", kg: "kg", g: "g" };
const doseUnits = { ...units, "l/ha": "L/ha", "ml/ha": "mL/ha", "kg/ha": "kg/ha", "g/ha": "g/ha" };
const date = (key, label, required = false) => ({ key, label, kind: "date", required });
const text = (key, label, limit, required = false, multiline = false) => ({ key, label, limit, required, kind: multiline ? "textarea" : "text" });
const options = (key, label, items, fallback = "") => ({ key, label, kind: "options", items, fallback });
const decimal = (key, label) => ({ key, label, kind: "decimal" });
const integer = (key, label) => ({ key, label, kind: "integer" });
const relation = (key, label, resource) => ({ key, label, kind: "relation", resource });
const sector = { key: "sectorId", label: "Sector", kind: "sector" };

export const operationConfig = {
  observaciones: { title: "Cuaderno de campo", anchor: "cuaderno-finca", noun: "observación", kinds: observationKinds,
    fields: [text("titulo", "Título", 120, true), date("realizadoEn", "Fecha y hora de la observación", true), sector,
      options("categoria", "Categoría", observationKinds, "visita"), options("importancia", "Importancia", taskPriorities, "media"),
      text("estadoCultivo", "Estado del cultivo", 120), text("descripcion", "Descripción", 3000, true, true),
      text("problema", "Problema detectado", 1500, false, true), text("recomendacion", "Recomendaciones", 1500, false, true),
      text("accion", "Acción sugerida", 1500, false, true), date("revisionEn", "Próxima revisión")] },
  tratamientos: { title: "Tratamientos", anchor: "tratamientos-finca", noun: "tratamiento", kinds: treatmentKinds,
    fields: [text("producto", "Producto utilizado", 160, true), date("realizadoEn", "Fecha y hora de aplicación", true), sector,
      options("categoria", "Tipo de tratamiento", treatmentKinds, "fertilizacion"),
      text("principioActivo", "Principio activo", 160), text("objetivo", "Objetivo", 500),
      decimal("dosis", "Dosis registrada"), options("unidadDosis", "Unidad de dosis", doseUnits),
      decimal("superficieHa", "Superficie tratada (ha)"), decimal("cantidadTotal", "Cantidad total"), options("unidadTotal", "Unidad del total", units),
      text("metodo", "Método de aplicación", 120), text("responsable", "Responsable", 120),
      integer("carenciaDias", "Carencia informada (días)"), integer("reingresoHoras", "Reingreso informado (horas)"),
      relation("observacionId", "Observación vinculada", "observaciones"), relation("tareaId", "Tarea vinculada", "tareas"),
      text("observaciones", "Observaciones", 2000, false, true)] },
  turnos: { title: "Turnos de agua", anchor: "turnos-finca", noun: "turno", kinds: turnStates,
    fields: [date("inicioEn", "Inicio previsto", true), date("finEn", "Fin previsto", true), sector,
      decimal("caudalLps", "Caudal previsto (L/s)"), options("fuente", "Fuente de agua", waterSources),
      text("observaciones", "Observaciones", 1500, false, true)] },
};
const loaders = Object.fromEntries(Object.keys(operationConfig).map(resource => [
  resource, (id, page, filters, signal) => farmRecords(id, resource, page, filters, signal),
]));
const empty = { q: "", categoria: "", sectorId: "", desde: "", hasta: "" };

function RecordSelect({ fincaId, definition, input, feedback }) {
  const [view, setView] = useState({ loading: true, items: [] });
  useEffect(() => {
    const controller = new AbortController();
    const resource = definition.resource;
    farmRecords(fincaId, resource, 1, {}, controller.signal).then(page => {
      if (!controller.signal.aborted) setView({ items: page.items });
    }).catch(() => { if (!controller.signal.aborted) setView({ items: [], error: true }); });
    return () => controller.abort();
  }, [fincaId, definition.resource]);
  return <label>{definition.label}
    <select {...input}>
      <option value="">Sin vincular</option>
      {input.value && !view.items.some(item => String(item.id) === input.value)
        && <option value={input.value}>Registro #{input.value}</option>}
      {view.items.map(item => <option key={item.id} value={item.id}>{item.titulo}</option>)}
    </select>
    {feedback}
    {view.error && <small>No pudimos consultar los registros.</small>}
    {view.loading && <small>Cargando.</small>}
  </label>;
}

function RecordField({ fincaId, definition, input, feedback, onSectorSelected }) {
  const { key, label, kind, required, items, fallback, limit } = definition;
  if (kind === "sector") return <SectorInput fincaId={fincaId} input={input} feedback={feedback} onSelected={onSectorSelected} />;
  if (kind === "relation") return <RecordSelect fincaId={fincaId} definition={definition} input={input} feedback={feedback} />;
  if (kind === "options") return <label>{label}<select {...input}><Options items={items} empty={!fallback && "Sin indicar"} /></select>{feedback}</label>;
  if (kind === "textarea") return <label className={s.full}>{label}<textarea rows={3} required={required} maxLength={limit} {...input} />{feedback}</label>;
  const props = kind === "integer" ? { type: "number", min: 0, max: 3650 }
    : kind === "decimal" ? { inputMode: "decimal", maxLength: 13 }
    : kind === "date" ? { type: "datetime-local" } : { maxLength: limit };
  return <label>{label}<input name={key} required={required} {...props} {...input} />{feedback}</label>;
}

function RecordDialog({ fincaId, farmArea, config, record, onClose, onSave }) {
  const [sector, setSector] = useState(null);
  function initial() {
    return Object.fromEntries(config.fields.map(field => {
      const value = record?.[field.key];
      if (field.kind === "date") return [field.key, localIrrigationDateInput(value ?? (field.key === "realizadoEn" ? new Date() : null))];
      return [field.key, String(value ?? field.fallback ?? "")];
    }));
  }
  function payload(fields) {
    const values = Object.fromEntries(config.fields.map(({ key, label, kind }) => {
      const value = fields[key];
      if (kind === "date") return [key, optionalDate(value, label.toLowerCase(), key)];
      if (["integer", "sector", "relation"].includes(kind)) return [key, value === "" ? null : Number(value)];
      if (kind === "decimal") return [key, readMeasurement(value, label, 1e9, key)];
      return [key, value || null];
    }));
    if (values.superficieHa != null) {
      if (farmArea != null && values.superficieHa > Number(farmArea)) {
        throw fieldIssue("superficieHa", "La superficie tratada no puede superar la superficie total de la finca.");
      }
      if (sector && sector.id === values.sectorId && values.superficieHa > sector.superficieHa) {
        throw fieldIssue("superficieHa", "La superficie tratada no puede superar la superficie del sector.");
      }
    }
    return values;
  }
  const form = useEntryForm(initial, payload, onSave, onClose);
  return <EntryDialog title={(record ? "Editar " : "Registrar ") + config.noun} form={form} label="Guardar" inlineErrors>
    {config.fields.map(definition => <RecordField key={definition.key} fincaId={fincaId} definition={definition}
      input={form.field(definition.key)} feedback={form.feedback(definition.key)} onSectorSelected={setSector} />)}
  </EntryDialog>;
}

export default function FarmOperations({ fincaId, resource, farmArea, initialCreate = false, standalone = true }) {
  const config = operationConfig[resource];
  const turns = resource === "turnos";
  const observations = resource === "observaciones";
  const [filters, setFilters] = useState(turns ? { estado: "" } : empty);
  const [applied, setApplied] = useState(filters);
  const [editor, setEditor] = useState(initialCreate ? {} : null);
  const [notice, setNotice] = useState({});
  const [busy, setBusy] = useState(false);
  const list = usePagedRecords(fincaId, loaders[resource], applied);
  const close = () => setEditor(null);
  function change(event) {
    const { name, value } = event.target;
    setFilters(current => ({ ...current, [name]: value }));
  }
  function success(text) {
    setNotice({ success: text }); close(); list.setPage(1); list.refresh();
  }
  async function action(record, body, path, successMessage) {
    if (busy) return;
    setBusy(true);
    try { await saveFarmRecord(fincaId, resource, body, record.id, path); success(successMessage); }
    catch (error) { setNotice({ error: error.message }); }
    finally { setBusy(false); }
  }
  return <section className={standalone ? frame.card : s.subsection} aria-labelledby={config.anchor}>
    <div className={s.heading}><h2 id={config.anchor} tabIndex={-1}>{config.title}</h2>
      <button type="button" className={frame.primary} onClick={() => setEditor({})}><FiPlus aria-hidden="true" /> Registrar {config.noun}</button></div>
    {resource === "tratamientos" && <p className={s.help}>Cargá la dosis y los intervalos informados por el fabricante y el profesional responsable.</p>}
    <form className={s.wateringFilters} aria-label={`Filtrar ${config.title}`}
      onSubmit={event => { event.preventDefault(); setApplied({ ...filters }); list.setPage(1); }}>
      <div className={s.filterFields}>
        {turns ? <label>Estado <select name="estado" value={filters.estado} onChange={change}><Options items={turnStates} empty="Todos" /></select></label>
          : <>
            <label>{observations ? "Buscar título" : "Buscar producto"} <input type="search" name="q" maxLength={160} value={filters.q} onChange={change} /></label>
            <label>Categoría <select name="categoria" value={filters.categoria} onChange={change}><Options items={config.kinds} empty="Todas" /></select></label>
            <SectorInput fincaId={fincaId} empty="Todos los sectores" input={{ name: "sectorId", value: filters.sectorId, onChange: change }} />
            <label>Desde <input type="date" name="desde" value={filters.desde} max={filters.hasta || undefined} onChange={change} /></label>
            <label>Hasta <input type="date" name="hasta" value={filters.hasta} min={filters.desde || undefined} onChange={change} /></label>
          </>}
      </div>
      <div className={s.actions}><button type="submit" className={frame.secondary}>Filtrar</button></div>
    </form>
    {notice.success && <p role="status" className={s.success}>{notice.success}</p>}
    {notice.error && <p role="alert" className={s.error}>{notice.error}</p>}
    <ListStatus list={list} empty="No hay registros con estos filtros." />
    {list.view?.items.length > 0 && <ul className={s.tasks}>{list.view.items.map(record => <li key={record.id}>
      <div className={s.heading}><h3>{turns ? <DateTime value={record.inicioEn} /> : record.titulo || record.producto}</h3>
        <span className={s.status} data-state={turns ? record.estado === "en_curso" ? "en_progreso" : record.estado : undefined}>
          {config.kinds[record.estado ?? record.categoria]}</span></div>
      <p className={s.help}>{turns ? <>Fin previsto · <DateTime value={record.finEn} /></> : <DateTime value={record.realizadoEn} />}
        {record.sectorNombre && ` · ${record.sectorNombre}`}</p>
      {record.revisionEn && <p>Próxima revisión · <DateTime value={record.revisionEn} /></p>}
      {record.descripcion && <p>{record.descripcion}</p>}
      {record.autor && <p className={s.help}>Registró · {record.autor}</p>}
      {record.carenciaHasta && <p>Fin de carencia informado · <DateTime value={record.carenciaHasta} /></p>}
      {record.reingresoHasta && <p>Reingreso informado · <DateTime value={record.reingresoHasta} /></p>}
      <details><summary>Detalle del registro</summary><dl>
        {config.fields.filter(field => !["titulo", "producto", "realizadoEn", "categoria", "inicioEn", "finEn", "revisionEn", "descripcion", "sectorId"].includes(field.key) && record[field.key] != null)
          .map(field => <div key={field.key}><dt>{field.label}</dt><dd>{field.items?.[record[field.key]]
            ?? (field.kind === "decimal" ? measurement.format(record[field.key]) : record[field.key])}</dd></div>)}
      </dl></details>
      <div className={s.actions}>
        {(!turns || record.estado === "programado") && <button className={frame.secondary} type="button" onClick={() => setEditor({ record })}><FiEdit2 aria-hidden="true" /> Editar</button>}
        {observations && (record.tareaId ? <Link className={frame.secondary} to={`?registro=${record.tareaId}#tareas-finca`}>Tarea {taskStatuses[record.estadoTarea]?.toLowerCase()}</Link>
          : <button className={frame.secondary} type="button" disabled={busy} onClick={() => action(record, { registroId: crypto.randomUUID() }, "/tarea", "Tarea creada desde la observación.")}>Crear tarea vinculada</button>)}
        {turns && record.estado === "programado" && <button type="button" className={s.taskAction} data-tone="blue" disabled={busy}
          onClick={() => action(record, { estado: "en_curso" }, "/estado", "Turno iniciado.")}>Iniciar</button>}
        {turns && ["programado", "en_curso"].includes(record.estado) && <>
          <button type="button" className={frame.primary} onClick={() => setEditor({ record, closeTurn: true })}>Registrar riego realizado</button>
          <button type="button" className={s.taskAction} data-tone="red" onClick={() => setEditor({ record, cancelTurn: true })}>Cancelar turno</button>
        </>}
        {turns && record.riegoId && <Link className={frame.secondary} to={`?registro=${record.riegoId}#riegos-finca`}>Ver riego vinculado</Link>}
      </div>
      {editor?.cancelTurn && editor.record.id === record.id && <div className={s.actions} role="group" aria-label="Confirmar cancelación">
        <span>¿Cancelar este turno?</span>
        <button className={s.taskAction} data-tone="red" type="button" disabled={busy} onClick={() => action(record, { estado: "cancelado" }, "/estado", "Turno cancelado.")}>Confirmar</button>
        <button className={frame.secondary} type="button" onClick={close}>Volver</button>
      </div>}
    </li>)}</ul>}
    <Pagination list={list} />
    {editor && !editor.closeTurn && !editor.cancelTurn &&
      <RecordDialog fincaId={fincaId} farmArea={farmArea} config={config} record={editor.record} onClose={close} onSave={async (body, registroId) => {
        await saveFarmRecord(fincaId, resource, editor.record ? body : { ...body, registroId }, editor.record?.id);
        success(editor.record ? "Cambios guardados." : "Registro guardado.");
      }} />}
    {editor?.closeTurn && <WateringDialog fincaId={fincaId} title="Finalizar turno y registrar riego" onClose={close}
      record={{ sectorId: editor.record.sectorId, fuente: editor.record.fuente }}
      onSave={async (body, registroId) => {
        await saveFarmRecord(fincaId, resource, { estado: "finalizado", riego: { ...body, registroId } }, editor.record.id, "/estado");
        success("Turno finalizado y riego registrado.");
      }} />}
  </section>;
}
