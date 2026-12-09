import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiCalendar, FiCheck, FiCopy, FiEdit2, FiPlay, FiPlus, FiRotateCcw, FiX } from "react-icons/fi";
import { changeFarmTaskStatus, createFarmTask, farmRecords, getFarmManagementOverview, updateFarmTask } from "../../services/apiService.js";
import { frequencies, localTime, taskCategories, taskPriorities, taskStatuses } from "../../utils/farmManagement.js";
import frame from "../PageFrame/PageFrame.module.scss";
import { DateTime, ListStatus, Pagination, usePagedRecords } from "./FarmManagement.jsx";
import { EntryDialog, Options, TaskDialog, useEntryForm, WateringDialog } from "./FarmManagementDialogs.jsx";
import SectorInput from "./SectorInput.jsx";
import s from "./FarmManagement.module.scss";

const empty = { q: "", estado: "", categoria: "", prioridad: "", sectorId: "", desde: "", hasta: "" };
const load = (id, page, filters, signal) => farmRecords(id, "tareas", page, filters, signal);
const monthFormatter = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" });
const dayFormatter = new Intl.DateTimeFormat("sv-SE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" });
const weekdays = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];
const localDay = date => dayFormatter.format(new Date(date));
const shift = (month, by) => new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + by, 1));
const isoDay = date => date.toISOString().slice(0, 10);
const openTask = task => ["pendiente", "en_progreso"].includes(task.estado);

function TaskCalendar({ fincaId, filters, revision, render }) {
  const [month, setMonth] = useState(() => new Date(localDay(Date.now()).slice(0, 7) + "-01T00:00:00Z"));
  const [day, setDay] = useState(() => localDay(Date.now()));
  const [records, setRecords] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const monthEnd = new Date(shift(month, 1).getTime() - 86400000);
  const monthStart = isoDay(month);
  const lastDay = isoDay(monthEnd);
  useEffect(() => {
    const controller = new AbortController();
    setRecords(null);
    setError("");
    async function fetchMonth() {
      const result = [];
      const desde = filters.desde > monthStart ? filters.desde : monthStart;
      const hasta = filters.hasta && filters.hasta < lastDay ? filters.hasta : lastDay;
      if (desde <= hasta) {
        let page = 1;
        let response;
        do {
          response = await load(fincaId, page++, { ...filters, desde, hasta }, controller.signal);
          result.push(...response.items);
        } while (response.hasMore && !controller.signal.aborted);
      }
      if (!controller.signal.aborted) setRecords(result);
    }
    fetchMonth().catch(reason => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [fincaId, filters, monthStart, lastDay, revision, retry]);
  const counts = new Map();
  for (const item of records ?? []) {
    const date = localDay(item.programadaEn);
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  function navigate(by) {
    const next = shift(month, by);
    setMonth(next);
    setDay(isoDay(next));
  }
  return <div className={s.calendar}>
    <div className={s.heading}>
      <button type="button" className={frame.secondary} onClick={() => navigate(-1)}>Mes anterior</button>
      <strong>{monthFormatter.format(month)}</strong>
      <button type="button" className={frame.secondary} onClick={() => navigate(1)}>Mes siguiente</button>
    </div>
    <div className={s.calendarGrid} aria-label="Calendario mensual">
      {weekdays.map(name => <span key={name}>{name}</span>)}
      {Array.from({ length: (month.getUTCDay() + 6) % 7 }, (_, i) => <span key={i} aria-hidden="true" />)}
      {Array.from({ length: monthEnd.getUTCDate() }, (_, i) => {
        const date = monthStart.slice(0, 8) + String(i + 1).padStart(2, "0");
        return <button key={date} type="button" aria-pressed={day === date} className={frame.secondary}
          aria-label={date.split("-").reverse().join("/") + (counts.has(date) ? ` · ${counts.get(date)} actividades` : "")}
          onClick={() => setDay(date)}>{i + 1}{counts.has(date) && <small>{counts.get(date)}</small>}</button>;
      })}
    </div>
    <h3>Actividades del {day.split("-").reverse().join("/")}</h3>
    {error ? <><p className={s.error} role="alert">{error}</p><button className={frame.secondary} type="button" onClick={() => setRetry(retry + 1)}>Volver a consultar</button></>
      : !records ? <p role="status">Cargando calendario.</p>
      : render(records.filter(task => localDay(task.programadaEn) === day), "No hay actividades para ese día.")}
  </div>;
}

function CloseTaskDialog({ fincaId, editor, onClose, save }) {
  const { task, action } = editor;
  const [waterings, setWaterings] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState("");
  const form = useEntryForm(() => ({ note: "", riegoId: "" }), fields => ({
    estado: action === "cancel" ? "cancelada" : "completada",
    ...(action === "cancel" ? { motivoCancelacion: fields.note } : { observacionFinal: fields.note }),
    ...(fields.riegoId && { riegoId: Number(fields.riegoId) }),
  }), save, onClose);
  useEffect(() => {
    if (action !== "link") return;
    const controller = new AbortController();
    setLoadError("");
    setWaterings(null);
    const timeout = setTimeout(() => {
      farmRecords(fincaId, "riegos", 1, { sector: filter }, controller.signal).then(data => {
        if (!controller.signal.aborted) setWaterings(data.items);
      }).catch(error => { if (!controller.signal.aborted) setLoadError(error.message); });
    }, 200);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [fincaId, action, filter]);
  const title = action === "link" ? "Vincular riego realizado" : action === "cancel" ? "Cancelar tarea" : "Completar tarea";
  return <EntryDialog title={title} description={task.titulo} form={form} label={title}>
    {action === "link" && <>
      <label>Buscar por referencia del sector <input type="search" value={filter} onChange={event => setFilter(event.target.value)} /></label>
      <label>Riegos recientes <select required {...form.field("riegoId")}>
        <option value="">{loadError || (waterings?.length ? "Seleccioná un riego" : waterings ? "Sin coincidencias" : "Cargando riegos")}</option>
        {(waterings ?? []).map(item => <option value={item.id} key={item.id}>{item.sectorNombre || item.sector || "Riego"} · {localDay(item.realizadoEn)} {localTime.format(new Date(item.realizadoEn))}</option>)}
      </select></label>
    </>}
    <label className={s.full}>{action === "cancel" ? "Motivo de cancelación" : "Observación final"} <small>Opcional</small>
      <textarea maxLength={1500} rows={3} {...form.field("note")} />
    </label>
  </EntryDialog>;
}

export default function FarmTasks({ fincaId, initialCreate = false }) {
  const [draft, setDraft] = useState(empty);
  const [filters, setFilters] = useState(empty);
  const [calendar, setCalendar] = useState(false);
  const [editor, setEditor] = useState(initialCreate ? { action: "new" } : null);
  const [notice, setNotice] = useState({});
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [summary, setSummary] = useState(null);
  const list = usePagedRecords(fincaId, load, filters);
  useEffect(() => {
    const controller = new AbortController();
    getFarmManagementOverview(fincaId, controller.signal).then(data => {
      if (!controller.signal.aborted) setSummary(data);
    }).catch(() => { if (!controller.signal.aborted) setSummary(null); });
    return () => controller.abort();
  }, [fincaId, revision]);

  function success(text) {
    setEditor(null);
    setNotice({ success: text });
    list.setPage(1);
    list.refresh();
    setRevision(value => value + 1);
  }
  async function setState(task, body, text) {
    await changeFarmTaskStatus(fincaId, task.id, body);
    success(text);
  }
  async function instant(task, state) {
    if (busy) return;
    setBusy(true);
    try { await setState(task, { estado: state }, state === "en_progreso" ? "Tarea iniciada." : "Tarea reabierta."); }
    catch (error) { setNotice({ error: error.message }); }
    finally { setBusy(false); }
  }
  function setFilter(event) {
    const { name, value } = event.target;
    setDraft(current => ({ ...current, [name]: value }));
  }
  function render(items, emptyMessage = "") {
    if (!items?.length) return emptyMessage && <p className={s.help}>{emptyMessage}</p>;
    return <ul className={s.tasks}>{items.map(task => {
      const state = task.vencida ? "vencida" : task.estado;
      return <li key={task.id}>
        <div className={s.heading}><h3>{task.titulo}</h3><span data-state={state} className={s.status}>{taskStatuses[state]}</span></div>
        <p>{taskCategories[task.categoria ?? task.tipo]} · Prioridad {taskPriorities[task.prioridad ?? "media"].toLowerCase()}</p>
        <p className={s.help}>Programada · <DateTime value={task.programadaEn} />{task.limiteEn && <> · Límite <DateTime value={task.limiteEn} /></>}</p>
        {(task.descripcion || task.responsable || task.observaciones || task.observacionFinal || task.motivoCancelacion || task.cerradaEn || task.frecuencia) &&
          <details><summary>Detalle de la tarea</summary>
            {task.descripcion && <p>{task.descripcion}</p>}{task.responsable && <p>Responsable · {task.responsable}</p>}
            {task.observaciones && <p>{task.observaciones}</p>}{task.observacionFinal && <p>Observación final · {task.observacionFinal}</p>}
            {task.motivoCancelacion && <p>Motivo · {task.motivoCancelacion}</p>}{task.cerradaEn && <p>Cierre · <DateTime value={task.cerradaEn} /></p>}
            {task.frecuencia && <p>Repetición · {frequencies[task.frecuencia]}{task.intervaloDias && ` (${task.intervaloDias} días)`}</p>}
          </details>}
        <div className={s.actions}>
          <Link className={frame.secondary} to={`?registro=${task.id}#tareas-finca`}>Ver detalle</Link>
          {openTask(task) && <>
            <button className={frame.secondary} type="button" onClick={() => setEditor({ task, action: "edit" })}><FiEdit2 aria-hidden="true" /> Editar</button>
            {task.estado === "pendiente" && <button className={s.taskAction} data-tone="blue" type="button" disabled={busy} onClick={() => instant(task, "en_progreso")}><FiPlay aria-hidden="true" /> Iniciar</button>}
            <button className={s.taskAction} data-tone="green" type="button" onClick={() => setEditor({ task, action: "complete" })}><FiCheck aria-hidden="true" /> Completar</button>
            {task.tipo === "riego" && <>
              <button className={frame.primary} type="button" onClick={() => setEditor({ task, action: "water" })}>Completar y registrar riego</button>
              <button className={frame.secondary} type="button" onClick={() => setEditor({ task, action: "link" })}>Vincular riego realizado</button>
            </>}
            <button className={s.taskAction} data-tone="red" type="button" onClick={() => setEditor({ task, action: "cancel" })}><FiX aria-hidden="true" /> Cancelar tarea</button>
          </>}
          {!openTask(task) && !task.riegoId && <button className={s.taskAction} data-tone="blue" type="button" disabled={busy} onClick={() => instant(task, "pendiente")}><FiRotateCcw aria-hidden="true" /> Reabrir</button>}
          <button className={frame.secondary} type="button" onClick={() => setEditor({ task: { ...task, id: undefined, programadaEn: null, limiteEn: null, frecuencia: null }, action: "new" })}><FiCopy aria-hidden="true" /> Duplicar</button>
        </div>
      </li>;
    })}</ul>;
  }

  return <section className={frame.card} aria-labelledby="tareas-finca">
    <div className={s.heading}><h2 id="tareas-finca" tabIndex={-1}>Tareas</h2>
      <button className={frame.primary} type="button" onClick={() => setEditor({ action: "new" })}><FiPlus aria-hidden="true" /> Nueva tarea</button></div>
    {summary && <dl className={s.cards}>
      {Object.entries({ pendiente: "Pendientes", en_progreso: "En progreso", completada: "Completadas", vencida: "Vencidas" })
        .map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{key === "vencida" ? summary.vencidas : summary.tareas?.[key] ?? 0}</dd></div>)}
    </dl>}
    <div className={s.actions}>
      <button type="button" className={calendar ? frame.secondary : frame.primary} aria-pressed={!calendar} onClick={() => setCalendar(false)}>Lista</button>
      <button type="button" className={calendar ? frame.primary : frame.secondary} aria-pressed={calendar} onClick={() => setCalendar(true)}><FiCalendar aria-hidden="true" /> Calendario</button>
    </div>
    <form className={s.wateringFilters} aria-label="Filtrar tareas" onSubmit={event => { event.preventDefault(); setFilters({ ...draft }); list.setPage(1); }}>
      <div className={s.filterFields}>
        <label>Buscar tarea <input type="search" name="q" maxLength={120} value={draft.q} onChange={setFilter} /></label>
        <label>Estado <select name="estado" value={draft.estado} onChange={setFilter}><Options items={taskStatuses} empty="Todos" /></select></label>
        <label>Categoría <select name="categoria" value={draft.categoria} onChange={setFilter}><Options items={taskCategories} empty="Todas" /></select></label>
        <label>Prioridad <select name="prioridad" value={draft.prioridad} onChange={setFilter}><Options items={taskPriorities} empty="Todas" /></select></label>
        <SectorInput fincaId={fincaId} empty="Todos los sectores" input={{ name: "sectorId", value: draft.sectorId, onChange: setFilter }} />
        <label>Desde <input type="date" name="desde" value={draft.desde} max={draft.hasta || undefined} onChange={setFilter} /></label>
        <label>Hasta <input type="date" name="hasta" value={draft.hasta} min={draft.desde || undefined} onChange={setFilter} /></label>
      </div>
      <div className={s.actions}><button type="submit" className={frame.secondary}>Filtrar</button>
        {Object.values(draft).some(Boolean) || Object.values(filters).some(Boolean) ? <button type="button" className={frame.secondary}
          onClick={() => { setDraft(empty); setFilters(empty); list.setPage(1); }}>Limpiar filtros</button> : null}
      </div>
    </form>
    {notice.success && <p role="status" className={s.success}>{notice.success}</p>}
    {notice.error && <p role="alert" className={s.error}>{notice.error}</p>}
    {calendar ? <TaskCalendar fincaId={fincaId} filters={filters} revision={revision} render={render} />
      : <><ListStatus list={list} empty="No hay tareas que coincidan con estos filtros." />{render(list.view?.items)}<Pagination list={list} /></>}
    {["new", "edit"].includes(editor?.action) && <TaskDialog fincaId={fincaId} task={editor.task} onClose={() => setEditor(null)}
      onSave={async (body, registroId) => {
        if (editor.action === "edit") await updateFarmTask(fincaId, editor.task.id, body);
        else await createFarmTask(fincaId, { ...body, registroId });
        success(editor.action === "edit" ? "Tarea actualizada." : "Tarea creada.");
      }} />}
    {editor?.action === "water" && <WateringDialog fincaId={fincaId} record={{ sectorId: editor.task.sectorId }} title="Completar y registrar riego"
      onClose={() => setEditor(null)} onSave={(body, registroId) => setState(editor.task, { estado: "completada", riego: { ...body, registroId } }, "Tarea completada y riego registrado.")} />}
    {["link", "complete", "cancel"].includes(editor?.action) && <CloseTaskDialog fincaId={fincaId} editor={editor} onClose={() => setEditor(null)}
      save={body => setState(editor.task, body, body.estado === "cancelada" ? "Tarea cancelada." : "Tarea completada.")} />}
  </section>;
}
