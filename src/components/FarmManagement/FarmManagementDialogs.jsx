import React, { useId, useRef, useState } from "react";
import Modal from "../Modal/Modal.jsx";
import frame from "../PageFrame/PageFrame.module.scss";
import { frequencies, readMeasurement, taskCategories, taskFields, taskPayload, taskPriorities, volumeMethods,
  wateringFields, wateringPayload, waterSources } from "../../utils/farmManagement.js";
import { localIrrigationDateInput, parseLocalIrrigationDate } from "../../utils/irrigationDate.js";
import styles from "./FarmManagement.module.scss";
import SectorInput from "./SectorInput.jsx";

export function useEntryForm(initial, transform, onSave, onClose) {
  const [fields, setFields] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const [registroId] = useState(() => globalThis.crypto.randomUUID());
  function field(name) {
    return {
      name, value: fields[name],
      onChange: event => {
        const value = event.target.value;
        setFields(previous => ({ ...previous, [name]: value }));
      },
    };
  }
  async function submit(event) {
    event.preventDefault();
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError("");
    try { await onSave(transform(fields), registroId); }
    catch (error) { setError(error.message || "No pudimos guardar el registro."); }
    finally { active.current = false; setBusy(false); }
  }
  return { fields, field, submit, error, busy, close: () => { if (!active.current) onClose(); } };
}

export function Options({ items, empty }) {
  return <>
    {empty && <option value="">{empty}</option>}
    {Object.entries(items).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
  </>;
}

export function optionalDate(value, label) {
  if (!value) return null;
  const date = parseLocalIrrigationDate(value);
  if (!date) throw new Error("Revisá la fecha de " + label + ".");
  return date;
}

export function EntryDialog({ title, description, form, label, children }) {
  const formId = useId();
  return <Modal isOpen wide title={title} onClose={form.close}
    footer={<>
      <button className={frame.secondary} type="button" disabled={form.busy} onClick={form.close}>Cerrar</button>
      <button className={frame.primary} type="submit" form={formId} disabled={form.busy}>{form.busy ? "Guardando…" : label}</button>
    </>}>
    {description && <p className={styles.help}>{description}</p>}
    <form id={formId} onSubmit={form.submit} aria-busy={form.busy}>
      <fieldset disabled={form.busy} className={styles.form}>
        {children}
      </fieldset>
      {form.error && <p className={styles.error} role="alert">{form.error}</p>}
    </form>
  </Modal>;
}

export function WateringDialog({ fincaId, record, onSave, onClose, title, description, submitLabel }) {
  const form = useEntryForm(() => ({
    ...wateringFields(record), sectorId: String(record?.sectorId ?? ""),
    finalizadoEn: localIrrigationDateInput(record?.finalizadoEn), sistemaRiego: record?.sistemaRiego ?? "",
    fuente: record?.fuente ?? "", caudalLps: String(record?.caudalLps ?? ""), superficieHa: String(record?.superficieHa ?? ""),
    metodoVolumen: record?.metodoVolumen ?? "", responsable: record?.responsable ?? "",
  }), fields => ({
    ...wateringPayload(fields), ...(fincaId && {
      sectorId: fields.sectorId ? Number(fields.sectorId) : null, sistemaRiego: fields.sistemaRiego,
      finalizadoEn: optionalDate(fields.finalizadoEn, "finalización"), fuente: fields.fuente || null,
      caudalLps: readMeasurement(fields.caudalLps, "El caudal"), superficieHa: readMeasurement(fields.superficieHa, "La superficie"),
      metodoVolumen: fields.metodoVolumen || null, responsable: fields.responsable,
    }),
  }), onSave, onClose);
  return <EntryDialog title={title ?? (record ? "Editar riego" : "Registrar riego")} description={description}
    form={form} label={submitLabel ?? "Guardar riego"}>
    <label>Fecha y hora del riego
      <input type="datetime-local" required {...form.field("realizadoEn")} />
    </label>
    {fincaId && <SectorInput fincaId={fincaId} input={form.field("sectorId")} />}
    <label>{fincaId ? "Referencia del sector" : "Sector o lote"} <small>Opcional</small>
      <input type="text" maxLength={120} {...form.field("sector")} />
    </label>
    <label>Duración en minutos <small>Opcional</small>
      <input type="text" inputMode="decimal" maxLength={14} {...form.field("duracionMin")} />
    </label>
    <label>Volumen aplicado en m³ <small>Opcional</small>
      <input type="text" inputMode="decimal" maxLength={14} {...form.field("volumenM3")} />
    </label>
    {fincaId && <details className={styles.full}>
      <summary>Datos de aplicación y origen del agua</summary>
      <div className={styles.form}>
        <label>Fin del riego <input type="datetime-local" {...form.field("finalizadoEn")} /></label>
        <label>Caudal (L/s) <input inputMode="decimal" {...form.field("caudalLps")} /></label>
        <label>Cómo se obtuvo el volumen <select {...form.field("metodoVolumen")}><Options items={volumeMethods} empty="Sin indicar" /></select></label>
        <label>Fuente de agua <select {...form.field("fuente")}><Options items={waterSources} empty="Sin indicar" /></select></label>
        <label>Sistema de riego <input maxLength={120} {...form.field("sistemaRiego")} /></label>
        <label>Superficie regada (ha) <input inputMode="decimal" {...form.field("superficieHa")} /></label>
        <label>Responsable <input maxLength={120} {...form.field("responsable")} /></label>
      </div>
      <p className={styles.help}>Con caudal y duración, RiegAR puede calcular el volumen aplicado.</p>
    </details>}
    <label className={styles.full}>Observaciones <small>Opcional</small>
      <textarea rows={3} maxLength={1500} {...form.field("observaciones")} />
    </label>
  </EntryDialog>;
}

export function TaskDialog({ fincaId, task, onSave, onClose }) {
  const form = useEntryForm(() => ({
    ...taskFields(task), sectorId: String(task?.sectorId ?? ""), categoria: task?.categoria ?? task?.tipo ?? "general",
    prioridad: task?.prioridad ?? "media", descripcion: task?.descripcion ?? "", responsable: task?.responsable ?? "",
    limiteEn: localIrrigationDateInput(task?.limiteEn), frecuencia: task?.frecuencia ?? "",
    intervaloDias: String(task?.intervaloDias ?? ""),
  }), fields => ({
    ...taskPayload({ ...fields, tipo: fields.categoria === "riego" ? "riego" : "general" }),
    sectorId: fields.sectorId ? Number(fields.sectorId) : null,
    categoria: fields.categoria, prioridad: fields.prioridad, descripcion: fields.descripcion, responsable: fields.responsable,
    limiteEn: optionalDate(fields.limiteEn, "límite"), frecuencia: fields.frecuencia || null,
    intervaloDias: fields.frecuencia === "intervalo" ? Number(fields.intervaloDias) : null,
  }), onSave, onClose);
  return <EntryDialog title={task ? "Editar tarea" : "Nueva tarea"} form={form} label="Guardar tarea">
    <label className={styles.full}>Título
      <input type="text" required maxLength={120} {...form.field("titulo")} />
    </label>
    <label>Categoría
      <select {...form.field("categoria")}><Options items={taskCategories} /></select>
    </label>
    <label>Prioridad <select {...form.field("prioridad")}><Options items={taskPriorities} /></select></label>
    <label>Fecha y hora previstas <small>Opcional</small>
      <input type="datetime-local" {...form.field("programadaEn")} />
    </label>
    <label>Fecha límite <input type="datetime-local" {...form.field("limiteEn")} /></label>
    {fincaId && <SectorInput fincaId={fincaId} input={form.field("sectorId")} />}
    <label>Responsable <input maxLength={120} {...form.field("responsable")} /></label>
    <label>Repetición <select {...form.field("frecuencia")}><Options items={frequencies} empty="Una sola vez" /></select></label>
    {form.fields.frecuencia === "intervalo" && <label>Intervalo en días <input type="number" min="1" max="365" required {...form.field("intervaloDias")} /></label>}
    <label className={styles.full}>Descripción <textarea rows={2} maxLength={1500} {...form.field("descripcion")} /></label>
    <label className={styles.full}>Observaciones <small>Opcional</small>
      <textarea rows={3} maxLength={1500} {...form.field("observaciones")} />
    </label>
  </EntryDialog>;
}
