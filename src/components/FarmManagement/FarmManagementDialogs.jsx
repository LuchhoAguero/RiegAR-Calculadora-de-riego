import React, { useEffect, useId, useRef, useState } from "react";
import Modal from "../Modal/Modal.jsx";
import frame from "../PageFrame/PageFrame.module.scss";
import { fieldIssue, frequencies, readMeasurement, taskCategories, taskFields, taskPayload, taskPriorities, volumeMethods,
  wateringFields, wateringPayload, waterSources } from "../../utils/farmManagement.js";
import { localIrrigationDateInput, parseLocalIrrigationDate } from "../../utils/irrigationDate.js";
import styles from "./FarmManagement.module.scss";
import SectorInput from "./SectorInput.jsx";

export function useEntryForm(initial, transform, onSave, onClose) {
  const [original] = useState(initial);
  const [fields, setFields] = useState(original);
  const [error, setError] = useState(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const errorId = useId();
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const [registroId] = useState(() => globalThis.crypto.randomUUID());
  function field(name) {
    return {
      name, value: fields[name],
      ...(error?.field === name && { "aria-invalid": true, "aria-describedby": errorId }),
      onChange: event => {
        const value = event.target.value;
        setFields(previous => ({ ...previous, [name]: value }));
        setError(current => current?.field === name ? null : current);
      },
    };
  }
  async function submit(event) {
    event.preventDefault();
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError(null);
    try { await onSave(transform(fields), registroId); }
    catch (failure) {
      setError({ message: failure.message || "No pudimos guardar el registro.",
        field: Object.hasOwn(fields, failure.field) ? failure.field : undefined });
    }
    finally { active.current = false; setBusy(false); }
  }
  function close() {
    if (active.current) return;
    if (confirmClose) setConfirmClose(false);
    else if (Object.keys(fields).some(name => fields[name] !== original[name])) setConfirmClose(true);
    else onClose();
  }
  function feedback(name) {
    return error?.field === name && <span className={styles.fieldError} role="alert" id={errorId}>{error.message}</span>;
  }
  return { fields, field, submit, error, errorId, feedback, busy, close, confirmClose, discard: onClose };
}

export function Options({ items, empty }) {
  return <>
    {empty && <option value="">{empty}</option>}
    {Object.entries(items).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
  </>;
}

export function optionalDate(value, label, field) {
  if (!value) return null;
  const date = parseLocalIrrigationDate(value);
  if (!date) throw fieldIssue(field, "Revisá la fecha de " + label + ".");
  return date;
}

export function EntryDialog({ title, description, form, label, children, inlineErrors = false, danger = false }) {
  const formId = useId();
  const formRef = useRef(null);
  const closeChoice = useRef(null);
  const previousFocus = useRef(null);
  const { error, confirmClose } = form;
  useEffect(() => {
    if (confirmClose) {
      previousFocus.current = document.activeElement;
      closeChoice.current?.focus();
    } else if (previousFocus.current) {
      previousFocus.current.focus();
      previousFocus.current = null;
    }
  }, [confirmClose]);
  useEffect(() => {
    if (confirmClose || !error) return;
    const control = error.field && formRef.current?.elements.namedItem(error.field);
    if (control instanceof HTMLElement) {
      const details = control.closest("details");
      if (details) details.open = true;
      control.focus();
    }
  }, [confirmClose, error]);

  return <Modal isOpen wide title={confirmClose ? "¿Descartar los cambios?" : title} onClose={form.close}
    footer={confirmClose ? <>
      <button ref={closeChoice} className={frame.secondary} type="button" onClick={form.close}>Seguir editando</button>
      <button className={styles.taskAction} data-tone="red" type="button" onClick={form.discard}>Descartar cambios</button>
    </> : <>
      <button className={frame.secondary} type="button" disabled={form.busy} onClick={form.close}>Cerrar</button>
      <button className={danger ? styles.taskAction : frame.primary} data-tone={danger ? "red" : undefined}
        type="submit" form={formId} disabled={form.busy}>{form.busy ? "Guardando…" : label}</button>
    </>}>
    {confirmClose && <p>Se perderán los cambios de este formulario.</p>}
    {!confirmClose && description && <p className={styles.help}>{description}</p>}
    <form ref={formRef} hidden={confirmClose} id={formId} onSubmit={form.submit} aria-busy={form.busy}>
      {error && !(inlineErrors && error.field) && <p id={form.errorId} className={styles.error} role="alert">{error.message}</p>}
      <fieldset disabled={form.busy} className={styles.form}>
        {children}
      </fieldset>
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
      finalizadoEn: optionalDate(fields.finalizadoEn, "finalización", "finalizadoEn"), fuente: fields.fuente || null,
      caudalLps: readMeasurement(fields.caudalLps, "El caudal", 1e9, "caudalLps"),
      superficieHa: readMeasurement(fields.superficieHa, "La superficie", 1e9, "superficieHa"),
      metodoVolumen: fields.metodoVolumen || null, responsable: fields.responsable,
    }),
  }), onSave, onClose);
  return <EntryDialog title={title ?? (record ? "Editar riego" : "Registrar riego")} description={description}
    form={form} label={submitLabel ?? "Guardar riego"} inlineErrors>
    <label>Fecha y hora del riego
      <input type="datetime-local" required {...form.field("realizadoEn")} />{form.feedback("realizadoEn")}
    </label>
    {fincaId && <SectorInput fincaId={fincaId} input={form.field("sectorId")} feedback={form.feedback("sectorId")} />}
    <label>{fincaId ? "Referencia del sector" : "Sector o lote"} <small>Opcional</small>
      <input type="text" maxLength={120} {...form.field("sector")} />{form.feedback("sector")}
    </label>
    <label>Duración en minutos <small>Opcional</small>
      <input type="text" inputMode="decimal" maxLength={14} {...form.field("duracionMin")} />{form.feedback("duracionMin")}
    </label>
    <label>Volumen aplicado en m³ <small>Opcional</small>
      <input type="text" inputMode="decimal" maxLength={14} {...form.field("volumenM3")} />{form.feedback("volumenM3")}
    </label>
    {fincaId && <details className={styles.full}>
      <summary>Datos de aplicación y origen del agua</summary>
      <div className={styles.form}>
        <label>Fin del riego <input type="datetime-local" {...form.field("finalizadoEn")} />{form.feedback("finalizadoEn")}</label>
        <label>Caudal (L/s) <input inputMode="decimal" {...form.field("caudalLps")} />{form.feedback("caudalLps")}</label>
        <label>Cómo se obtuvo el volumen <select {...form.field("metodoVolumen")}><Options items={volumeMethods} empty="Sin indicar" /></select>{form.feedback("metodoVolumen")}</label>
        <label>Fuente de agua <select {...form.field("fuente")}><Options items={waterSources} empty="Sin indicar" /></select>{form.feedback("fuente")}</label>
        <label>Sistema de riego <input maxLength={120} {...form.field("sistemaRiego")} />{form.feedback("sistemaRiego")}</label>
        <label>Superficie regada (ha) <input inputMode="decimal" {...form.field("superficieHa")} />{form.feedback("superficieHa")}</label>
        <label>Responsable <input maxLength={120} {...form.field("responsable")} />{form.feedback("responsable")}</label>
      </div>
      <p className={styles.help}>Con caudal y duración, RiegAR puede calcular el volumen aplicado.</p>
    </details>}
    <label className={styles.full}>Observaciones <small>Opcional</small>
      <textarea rows={3} maxLength={1500} {...form.field("observaciones")} />{form.feedback("observaciones")}
    </label>
  </EntryDialog>;
}

export function TaskDialog({ fincaId, task, onSave, onClose }) {
  const form = useEntryForm(() => ({
    ...taskFields(task), sectorId: String(task?.sectorId ?? ""), categoria: task?.categoria ?? task?.tipo ?? "general",
    prioridad: task?.prioridad ?? "media", descripcion: task?.descripcion ?? "", responsable: task?.responsable ?? "",
    limiteEn: localIrrigationDateInput(task?.limiteEn), frecuencia: task?.frecuencia ?? "",
    intervaloDias: String(task?.intervaloDias ?? ""),
  }), fields => {
    const task = taskPayload({ ...fields, tipo: fields.categoria === "riego" ? "riego" : "general" });
    const limiteEn = optionalDate(fields.limiteEn, "límite", "limiteEn");
    if (limiteEn && task.programadaEn && limiteEn < task.programadaEn) {
      throw fieldIssue("limiteEn", "La fecha límite debe ser posterior o igual a la programada.");
    }
    return {
      ...task, limiteEn, sectorId: fields.sectorId ? Number(fields.sectorId) : null,
      categoria: fields.categoria, prioridad: fields.prioridad, descripcion: fields.descripcion, responsable: fields.responsable,
      frecuencia: fields.frecuencia || null, intervaloDias: fields.frecuencia === "intervalo" ? Number(fields.intervaloDias) : null,
    };
  }, onSave, onClose);
  return <EntryDialog title={task ? "Editar tarea" : "Nueva tarea"} form={form} label="Guardar tarea" inlineErrors>
    <label className={styles.full}>Título
      <input type="text" required maxLength={120} {...form.field("titulo")} />{form.feedback("titulo")}
    </label>
    <label>Categoría
      <select {...form.field("categoria")}><Options items={taskCategories} /></select>{form.feedback("categoria")}
    </label>
    <label>Prioridad <select {...form.field("prioridad")}><Options items={taskPriorities} /></select>{form.feedback("prioridad")}</label>
    <label>Fecha y hora previstas <small>Opcional</small>
      <input type="datetime-local" {...form.field("programadaEn")} />{form.feedback("programadaEn")}
    </label>
    <label>Fecha límite <input type="datetime-local" {...form.field("limiteEn")} />{form.feedback("limiteEn")}</label>
    {fincaId && <SectorInput fincaId={fincaId} input={form.field("sectorId")} feedback={form.feedback("sectorId")} />}
    <label>Responsable <input maxLength={120} {...form.field("responsable")} />{form.feedback("responsable")}</label>
    <label>Repetición <select {...form.field("frecuencia")}><Options items={frequencies} empty="Una sola vez" /></select>{form.feedback("frecuencia")}</label>
    {form.fields.frecuencia === "intervalo" && <label>Intervalo en días <input type="number" min="1" max="365" required {...form.field("intervaloDias")} />{form.feedback("intervaloDias")}</label>}
    <label className={styles.full}>Descripción <textarea rows={2} maxLength={1500} {...form.field("descripcion")} />{form.feedback("descripcion")}</label>
    <label className={styles.full}>Observaciones <small>Opcional</small>
      <textarea rows={3} maxLength={1500} {...form.field("observaciones")} />{form.feedback("observaciones")}
    </label>
  </EntryDialog>;
}
