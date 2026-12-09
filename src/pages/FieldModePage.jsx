import React, { useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { FiMapPin, FiPlus, FiRefreshCw } from "react-icons/fi";
import { AuthContext } from "../context/AuthContext.jsx";
import { FieldModeContext } from "../context/FieldModeContext.jsx";
import { isTokenCurrent } from "../context/session.js";
import PageFrame from "../components/PageFrame/PageFrame.jsx";
import frame from "../components/PageFrame/PageFrame.module.scss";
import Field, { focusVisible } from "../components/SimulationWizard/IrrigationField.jsx";
import { WateringDialog } from "../components/FarmManagement/FarmManagementDialogs.jsx";
import { useOnline } from "../components/Pwa/ConnectionNotice.jsx";
import useFarmManagementAvailability from "../hooks/useFarmManagementAvailability.js";
import { getFincas } from "../services/apiService.js";
import { FIELDS, fieldId, reviewValue, STEPS, validateValues } from "../utils/irrigationV2Form.js";
import { realSimulationPreparation } from "../utils/irrigationAvailability.js";
import { editFieldDate, editFieldRecord, newFieldRecord, prepareFarm, queueFieldRecord, queueFieldWatering, reopenFieldRecord } from "../utils/fieldStorage.js";
import { clearFieldAccess, enableFieldAccess } from "../utils/fieldAccess.js";
import { localIrrigationDateInput, parseLocalIrrigationDate } from "../utils/irrigationDate.js";
import s from "./FieldModePage.module.scss";

const recordStatus = {
  draft: "Borrador en este dispositivo",
  queued: "Pendiente de sincronizar",
  rejected: "Requiere corrección",
  blocked: "Requiere revisión",
  synced: "Guardado en el historial",
};
const recordDate = new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short" });
const dateStep = STEPS.length - 1;
const loginState = { from: { pathname: "/modo-de-campo" } };

function PrepareFarm({ online, farms, ownerId, reload, accessUntil, preferredFarmId }) {
  const { token } = useContext(AuthContext);
  const [available, setAvailable] = useState(null);
  const [chosen, setChosen] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!online || !token) return;
    let active = true;
    setAvailable(null);
    setError("");
    getFincas().then(items => {
      if (active) setAvailable(items);
    }).catch(() => {
      if (active) { setAvailable([]); setError("No pudimos consultar tus fincas."); }
    });
    return () => { active = false; };
  }, [online, token]);

  const unprepared = Array.isArray(available) ? available.filter(item => !farms.some(farm => farm.id === String(item.id))) : [];
  const selection = unprepared.find(item => String(item.id) === (chosen || preferredFarmId)) || unprepared[0];
  async function save(event) {
    event.preventDefault();
    if (!selection || busy || !online || !token) return;
    setBusy(true);
    setError("");
    try { await prepareFarm(ownerId, selection); await reload(); }
    catch { setError("No pudimos preparar la finca en este dispositivo."); }
    finally { setBusy(false); }
  }

  function enable() {
    if (!navigator.onLine || !isTokenCurrent(token) || localStorage.getItem("token") !== token) return;
    setError("");
    try { enableFieldAccess(ownerId); }
    catch { setError("No pudimos habilitar el acceso sin señal en este dispositivo."); }
  }

  return <section className={frame.card} aria-labelledby="prepare-farm-title">
    <h2 id="prepare-farm-title">Fincas para trabajar sin señal</h2>
    {farms.length > 0 && <ul className={s.farmList}>{farms.map(farm => <li key={farm.id}>{farm.name}</li>)}</ul>}
    {(!online || !token) ? <p>Necesitás conexión y una sesión activa para preparar otra finca.</p>
      : available === null ? <p role="status">Cargando tus fincas…</p>
        : selection ? <form className={s.actions} onSubmit={save}>
          <label className={s.select}>Seleccioná una finca
            <select value={String(selection.id)} onChange={event => setChosen(event.target.value)}>
              {unprepared.map(farm => <option key={farm.id} value={farm.id}>{farm.nombre_finca}</option>)}
            </select>
          </label>
          <button type="submit" className={frame.secondary} disabled={busy}>{busy ? "Preparando…" : "Preparar finca"}</button>
        </form>
          : !error && !available.length ? <Link className={frame.secondary} to="/fincas">Ir a Mis fincas</Link> : null}
    {farms.length > 0 && <>
      {accessUntil && <div className={s.note}>
        <span>Acceso de campo habilitado hasta el {recordDate.format(accessUntil)}.</span>
        <button className={frame.secondary} type="button" onClick={() => clearFieldAccess()}>Desactivar acceso</button>
      </div>}
      {online && token && Array.isArray(available) && available.some(item => farms.some(farm => farm.id === String(item.id))) && <>
        <p className={s.help}>Habilitá 24 horas de acceso para seguir cargando si vence tu sesión. Activá esta opción solo en un dispositivo personal.</p>
        <button className={frame.secondary} type="button" onClick={enable}>{accessUntil ? "Renovar acceso por 24 horas" : "Habilitar acceso durante 24 horas"}</button>
      </>}
    </>}
    {error && <p className={s.error} role="alert">{error}</p>}
  </section>;
}

function FieldEditor({ ownerId, record, onClose, onQueued }) {
  const [values, setValues] = useState(record.values);
  const [resolutions, setResolutions] = useState(record.resolutions);
  const [errors, setErrors] = useState(record.fields || {});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [storage, setStorage] = useState("saved");
  const [step, setStep] = useState(() => {
    const rejected = STEPS.findIndex(({ fields }, index) =>
      fields.some(field => record.fields?.[field.path]) || (index === dateStep && record.fields?.irrigatedAt));
    const incomplete = STEPS.findIndex((_step, index) => Object.keys(validateValues(record.values, record.resolutions, index).errors).length);
    return rejected >= 0 ? rejected : incomplete >= 0 ? incomplete : dateStep;
  });
  const [date, setDate] = useState(() => localIrrigationDateInput(record.irrigatedAt === undefined ? record.createdAt : record.irrigatedAt));
  const operations = useRef(new Map());
  const failures = useRef(new Set());

  function change(path, raw, kind) {
    const resolution = kind ? { raw, kind } : undefined;
    setValues(previous => ({ ...previous, [path]: raw }));
    setResolutions(previous => ({ ...previous, [path]: resolution }));
    setErrors(previous => ({ ...previous, [path]: undefined }));
    track(path, editFieldRecord(ownerId, record.id, path, raw, resolution));
  }

  function changeDate(raw) {
    setDate(raw);
    setErrors(previous => ({ ...previous, irrigatedAt: undefined }));
    track("irrigatedAt", editFieldDate(ownerId, record.id, parseLocalIrrigationDate(raw)));
  }

  function track(path, operation) {
    failures.current.delete(path);
    setStorage("saving");
    operations.current.set(path, operation);
    const settle = failed => {
      if (operations.current.get(path) !== operation) return;
      operations.current.delete(path);
      if (failed) failures.current.add(path);
      setStorage(failures.current.size ? "error" : operations.current.size ? "saving" : "saved");
    };
    operation.then(() => settle(false), () => settle(true));
  }

  function move(next) {
    setMessage("");
    setStep(next);
    requestAnimationFrame(() => document.getElementById("field-step-title")?.focus());
  }

  function showErrors(fields) {
    setErrors(fields);
    const path = Object.keys(fields)[0];
    const index = path === "irrigatedAt" ? dateStep : STEPS.findIndex(item => item.fields.some(field => field.path === path));
    if (index >= 0) {
      setStep(index);
      requestAnimationFrame(() => {
        const element = document.getElementById(fieldId(path));
        if (element) focusVisible(element);
      });
    }
  }

  async function queue(event) {
    event.preventDefault();
    if (saving || failures.current.size) return;
    if (step < dateStep) {
      const { errors: fields } = validateValues(values, resolutions, step);
      if (Object.keys(fields).length) showErrors(fields);
      else move(step + 1);
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      await Promise.all(operations.current.values());
      await queueFieldRecord(ownerId, record.id);
      await onQueued();
    } catch (error) {
      setMessage(error.message || "No pudimos guardar este registro.");
      if (error.fields && Object.keys(error.fields).length) showErrors(error.fields);
    } finally { setSaving(false); }
  }

  return <section className={frame.card} aria-labelledby="field-editor-title">
    <h2 id="field-editor-title">Riego en {record.farmName}</h2>
    <p role={storage === "error" ? "alert" : "status"} className={storage === "error" ? s.error : s.note}>
      {{ saved: "Borrador guardado en este dispositivo.", saving: "Guardando borrador…", error: "Algunos cambios no se guardaron. Volvé a editar el campo indicado antes de continuar." }[storage]}
    </p>
    {storage === "error" && <ul>{[...failures.current].map(path => <li key={path}>{path === "irrigatedAt" ? "Fecha y hora del riego" : FIELDS.find(field => field.path === path)?.label}</li>)}</ul>}
    <form onSubmit={queue} noValidate>
      <p className={s.stepCount}>Paso {step + 1} de {STEPS.length}</p>
      <fieldset className={s.fieldset} disabled={saving} key={step}>
        <legend id="field-step-title" tabIndex={-1}>{STEPS[step].title}</legend>
        <div className={s.fields}>
          {step === dateStep && <label className={s.select}>Fecha y hora del riego
            <input id={fieldId("irrigatedAt")} type="datetime-local" value={date} onChange={event => changeDate(event.target.value)} required
              aria-invalid={Boolean(errors.irrigatedAt)} aria-describedby={errors.irrigatedAt ? "field-date-error" : undefined} />
            {errors.irrigatedAt && <span className={s.error} id="field-date-error">{errors.irrigatedAt}</span>}
          </label>}
          {STEPS[step].fields.map(field => <Field key={field.path} field={field} raw={values[field.path]} resolution={resolutions[field.path]} error={errors[field.path]}
            onChange={raw => change(field.path, raw)} onResolve={kind => change(field.path, values[field.path], kind)} />)}
        </div>
        {step === dateStep && <div className={s.review}>{STEPS.slice(0, dateStep).map(({ title, fields }, index) => <details key={title}>
          <summary>{title}</summary>
          <dl>{fields.map(field => <div key={field.path}><dt>{field.label}</dt><dd>{reviewValue(field, values[field.path] ?? "", resolutions[field.path])} {field.unit}</dd></div>)}</dl>
          <button type="button" className={frame.secondary} onClick={() => move(index)}>Editar {title.toLowerCase()}</button>
        </details>)}</div>}
      </fieldset>
      {message && <p role="alert" className={s.error}>{message}</p>}
      <div className={s.actions}>
        <button className={frame.primary} type="submit" disabled={saving || storage !== "saved"}>
          {saving ? "Guardando…" : step === dateStep ? "Guardar registro" : "Continuar"}
        </button>
        {step > 0 && <button className={frame.secondary} type="button" disabled={saving || storage === "saving"} onClick={() => move(step - 1)}>Atrás</button>}
        <button className={frame.secondary} type="button" disabled={saving || storage === "saving"} onClick={onClose}>Volver a registros</button>
      </div>
    </form>
  </section>;
}

function FieldWorkspace({ context, online, isLoggedIn, preferredFarmId, editing, setEditing, farmManagement }) {
  const { ownerId, accessUntil, data, reload, sync, syncStatus } = context;
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [wateringEditor, setWateringEditor] = useState(null);
  const preferred = selected ?? preferredFarmId;
  const farm = data.farms.find(item => item.id === preferred) || (!preferred ? data.farms[0] : null);
  const pending = data.records.filter(record => record.status === "queued").length;
  const openRecord = data.records.find(item => item.id === editing && item.status === "draft");

  async function open(action) {
    if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const record = await action();
      await reload();
      if (record) setEditing(record.id);
    } catch { setError("No pudimos abrir el borrador en este dispositivo."); }
    finally { setBusy(false); }
  }

  if (openRecord) return <FieldEditor key={openRecord.id} ownerId={ownerId} record={openRecord}
    onClose={() => { setEditing(null); void reload(); }}
    onQueued={async () => {
      setEditing(null);
      setMessage("Guardamos el registro en este dispositivo.");
      await reload();
      void sync();
    }} />;

  return <div className={s.layout}>
    <PrepareFarm online={online} farms={data.farms} ownerId={ownerId} reload={reload}
      accessUntil={accessUntil} preferredFarmId={preferredFarmId} />
    <section className={frame.card} aria-labelledby="field-records-title">
      <h2 id="field-records-title">Registros en este dispositivo</h2>
      {data.farms.length > 0 && <div className={s.actions}>
        <label className={s.select}>Finca del nuevo registro
          <select value={farm?.id || ""} onChange={event => setSelected(event.target.value)}>
            {!farm && <option value="" disabled>Elegí una finca preparada</option>}
            {data.farms.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        {farmManagement && <button className={frame.primary} type="button" disabled={busy || !farm} onClick={() => setWateringEditor({ farm })}><FiPlus aria-hidden="true" /> Registrar riego rápido</button>}
        <button className={farmManagement ? frame.secondary : frame.primary} type="button" disabled={busy || !farm} onClick={() => open(() => newFieldRecord(ownerId, farm))}><FiPlus aria-hidden="true" /> {farmManagement ? "Simular riego" : "Registrar riego"}</button>
        {farm?.template && <button className={frame.secondary} type="button" disabled={busy}
          onClick={() => open(() => newFieldRecord(ownerId, farm, true))}>Reutilizar suelo y surcos</button>}
      </div>}
      {message && !syncStatus.busy && !syncStatus.syncedCount && <p className={s.note} role="status">{message}</p>}
      {error && <p className={s.error} role="alert">{error}</p>}
      {syncStatus.syncedCount > 0 && <p className={s.note} role="status">
        {syncStatus.syncedCount === 1
          ? "Registro sincronizado. Ya está guardado en tu finca."
          : `${syncStatus.syncedCount} registros sincronizados. Ya están guardados en tus fincas.`}
      </p>}
      {syncStatus.message && <p className={s.error} role="status">{syncStatus.message}</p>}
      {!isLoggedIn && <div className={s.note} role="status">
        Podés seguir registrando riegos en este dispositivo. Volvé a entrar con la misma cuenta para sincronizarlos.
        {online && <Link className={frame.secondary} to="/login" state={loginState}>Iniciar sesión</Link>}
      </div>}
      {pending > 0 && <div className={s.syncBar}>
        <span role="status">{pending === 1 ? "1 registro pendiente" : `${pending} registros pendientes`}</span>
        {isLoggedIn && online && <button className={frame.secondary} type="button" disabled={syncStatus.busy} onClick={sync}>
          <FiRefreshCw aria-hidden="true" /> {syncStatus.busy ? "Sincronizando…" : "Sincronizar pendientes"}
        </button>}
        {!online && <small>Se sincronizarán cuando vuelvas a tener conexión y una sesión activa.</small>}
      </div>}
      {data.records.length ? <ul className={s.records}>{data.records.map(record => <li key={record.id}>
        <div><strong>{record.name || record.values?.name || record.farmName}</strong>
          <p>{record.farmName} · {recordDate.format(new Date(record.irrigatedAt || record.createdAt))}</p>
          <p className={s.recordStatus} data-status={record.status}>{record.kind === "watering" && record.status === "synced" ? "Guardado en la finca" : recordStatus[record.status]}</p>
          {record.error && <p>{record.error}</p>}
        </div>
        {record.status === "draft" && <button className={frame.secondary} type="button" onClick={() => setEditing(record.id)}>Continuar</button>}
        {record.status === "rejected" && <button className={frame.secondary} type="button" disabled={busy} onClick={() => {
          if (record.kind === "watering") setWateringEditor({ farm: { id: record.farmId, name: record.farmName }, record });
          else void open(() => reopenFieldRecord(ownerId, record.id));
        }}>Corregir</button>}
        {record.status === "synced" && online && isLoggedIn && (record.kind === "watering"
          ? <Link className={frame.secondary} to={`/fincas/${record.farmId}#riegos-finca`}>Ver riegos de la finca</Link>
          : <Link className={frame.secondary} to={`/fincas/${record.farmId}/simulaciones/${record.simulationId}`}>Ver resultado</Link>)}
      </li>)}</ul> : <p>Elegí una finca preparada para registrar un riego.</p>}
    </section>
    {wateringEditor && <WateringDialog record={wateringEditor.record?.payload} title={wateringEditor.record ? "Corregir riego" : "Registrar riego sin simulación"}
      description={`${wateringEditor.farm.name}. Se guarda en este dispositivo y se sincroniza cuando recuperás conexión.`}
      onClose={() => setWateringEditor(null)} onSave={async (body, id) => {
        const previous = wateringEditor.record;
        await queueFieldWatering(ownerId, wateringEditor.farm, body, previous?.id ?? id, Boolean(previous));
        setWateringEditor(null);
        setMessage("Riego guardado en este dispositivo. Pendiente de sincronizar.");
        await reload();
        void sync();
      }} />}
  </div>;
}

export default function FieldModePage() {
  const context = useContext(FieldModeContext);
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isLoggedIn } = useContext(AuthContext);
  const online = useOnline();
  const farmManagement = useFarmManagementAvailability(online, true);
  function setEditing(id) {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (id) next.set("registro", id);
      else next.delete("registro");
      return next;
    }, { replace: true, preventScrollReset: true });
  }
  return <PageFrame title="Modo de campo" description={online
    ? "Prepará tus fincas y registrá mediciones para sincronizarlas con tu historial."
    : "Sin conexión. Los borradores y registros pendientes se guardan en este dispositivo."} icon={FiMapPin}>
    {!realSimulationPreparation
      ? <p className={frame.card}>El modo de campo está disponible en el entorno de RiegAR con guardado por cuenta habilitado.</p>
      : !isLoggedIn && !context ? <div className={frame.card}>
        <p>Ingresá con la cuenta que preparó las fincas en este dispositivo. Si tenés registros pendientes, se conservan hasta que vuelvas a entrar.</p>
        {online && <Link className={frame.primary} to="/login" state={{ from: { pathname: location.pathname } }}>Iniciar sesión</Link>}
      </div>
        : !context ? <p className={frame.card} role="alert">Este navegador no ofrece el almacenamiento que necesita el modo de campo.</p>
          : context.storageError ? <div className={frame.card}>
            <p className={s.error} role="alert">{context.storageError}</p>
            <button className={frame.secondary} type="button" onClick={context.reload}>Reintentar</button>
          </div>
            : !context.data ? <p role="status">Abriendo registros de campo…</p>
              : <FieldWorkspace context={context} online={online} isLoggedIn={isLoggedIn} preferredFarmId={searchParams.get("finca")}
                editing={searchParams.get("registro")} setEditing={setEditing} farmManagement={farmManagement} />}
  </PageFrame>;
}
