import React, { useContext, useEffect, useRef, useState } from "react";
import { Link, Navigate, useBeforeUnload, useBlocker, useNavigate, useSearchParams } from "react-router-dom";
import { FaArrowLeft, FaArrowRight, FaCheck, FaMapMarkerAlt, FaSeedling, FaLayerGroup, FaStream, FaTint, FaClipboardCheck, FaTable } from "react-icons/fa";
import { AuthContext } from "../../context/AuthContext";
import { IrrigationDraftContext } from "../../context/IrrigationDraftContext.jsx";
import useOwnedFarm from "../../hooks/useOwnedFarm.js";
import Modal from "../Modal/Modal.jsx";
import Field, { focusVisible } from "./IrrigationField.jsx";
import SectorInput from "../FarmManagement/SectorInput.jsx";
import { STEPS, buildV2Payload, fieldId, reviewValue, validateValues } from "../../utils/irrigationV2Form.js";
import { parseLocalIrrigationDate } from "../../utils/irrigationDate.js";
import { localDate, localTime } from "../../utils/farmManagement.js";
import { getFarmWatering } from "../../services/apiService.js";
import s from "./SimulationWizard.module.scss";
import farmStyles from "../FarmDetail/FarmDetail.module.scss";
import { isSimulationSandbox, realSimulationPreparation, ACADEMIC_DEMO_RESULTS_PATH } from "../../utils/irrigationAvailability.js";
import SubmissionStatus from "../SimulationSubmission/SubmissionStatus.jsx";

const ICONS = [FaSeedling, FaLayerGroup, FaStream, FaTint, FaClipboardCheck];
const SOIL_MOISTURE_RANGES = [
  { texture: "Arenoso", fieldCapacity: "10–15", wiltingPoint: "4–6" },
  { texture: "Franco-arenoso", fieldCapacity: "15–20", wiltingPoint: "6–10" },
  { texture: "Franco", fieldCapacity: "20–28", wiltingPoint: "10–14" },
  { texture: "Franco-arcilloso", fieldCapacity: "27–35", wiltingPoint: "13–19" },
  { texture: "Arcilloso", fieldCapacity: "35–45", wiltingPoint: "20–25" },
];

function SoilMoistureReference() {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return <div className={s.soilReference}>
    <button type="button" className={s.secondary} aria-haspopup="dialog" onClick={() => setIsOpen(true)}>
      <FaTable aria-hidden="true" /> Consultar rangos de CC y PMP
    </button>
    <Modal isOpen={isOpen} onClose={close} title="Capacidad de campo y punto de marchitez" wide
      footer={<button type="button" className={s.secondary} onClick={close}>Volver al formulario</button>}>
      <p className={s.soilReferenceNote}>Usá esta tabla si necesitás estimar los valores por textura. Si tenés un análisis, cargá los gramos de agua por cada 100 g de suelo seco.</p>
      <table className={s.soilReferenceTable} aria-label="Rangos de humedad por textura">
        <thead>
          <tr>
            <th scope="col">Textura</th>
            <th scope="col">CC (%)</th>
            <th scope="col">PMP (%)</th>
          </tr>
        </thead>
        <tbody>
          {SOIL_MOISTURE_RANGES.map(({ texture, fieldCapacity, wiltingPoint }) => <tr key={texture}>
            <th scope="row">{texture}</th>
            <td>{fieldCapacity}</td>
            <td>{wiltingPoint}</td>
          </tr>)}
        </tbody>
      </table>
    </Modal>
  </div>;
}

export function ActiveWizard({ farm, sessionToken, academicDemo = false }) {
  const { draft, setDraft, discard, submission, submit, clearField, availability, refreshCapability } = useContext(IrrigationDraftContext);
  const { isLoggedIn } = useContext(AuthContext);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [preparedSignature, setPreparedSignature] = useState(null);
  const [editingFromReview, setEditingFromReview] = useState(false);
  const title = useRef(null);
  const navigate = useNavigate();
  const step = draft.step, current = STEPS[step], Icon = ICONS[step];
  const validation = validateValues(draft.values, draft.resolutions, step);
  const complete = buildV2Payload(draft.values, draft.resolutions);
  const signature = JSON.stringify([draft.values, draft.resolutions]);
  const rawIrrigationDate = draft.irrigatedAtInput || "";
  const irrigatedAt = parseLocalIrrigationDate(rawIrrigationDate);
  const dateError = submission.fields.irrigatedAt || (submitted && rawIrrigationDate && !irrigatedAt ? "Ingresá una fecha y hora válidas." : null);
  const dirty = Boolean(rawIrrigationDate || draft.sectorId) || Object.entries(draft.values).some(([path, value]) => value !== (draft.initialValues?.[path] ?? ""));
  const sandbox = !academicDemo && isSimulationSandbox();
  const real = !academicDemo && realSimulationPreparation;
  const prepareOnly = !academicDemo && !sandbox && !real;
  const canSend = sandbox || (real && availability?.status === "enabled" && (!draft.watering || availability.wateringLink));
  const locked = ["pending", "uncertain"].includes(submission.status);
  const pilotSpent = submission.status === "pilot-spent";
  const sessionCurrent = () => isLoggedIn && localStorage.getItem("token") === sessionToken;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => !academicDemo && sessionCurrent() && dirty &&
    (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search));
  useBeforeUnload(event => {
    if (dirty && (academicDemo || sessionCurrent())) { event.preventDefault(); event.returnValue = ""; }
  });

  useEffect(() => { focusVisible(title.current); setSubmitted(false); }, [step]);
  const update = (path, value) => { clearField?.(path); setDraft(previous => {
    const resolutions = { ...previous.resolutions }; delete resolutions[path];
    return { ...previous, values: { ...previous.values, [path]: value }, resolutions };
  }); };
  const resolve = (path, kind) => {
    setDraft(previous => ({ ...previous, resolutions: { ...previous.resolutions, [path]: { raw: previous.values[path], kind } } }));
    focusVisible(document.getElementById(fieldId(path)));
  };
  const go = (target, fromReview = false) => {
    setEditingFromReview(fromReview);
    setDraft(previous => ({ ...previous, step: target, reached: Math.max(target, previous.reached) }));
  };
  const continueStep = event => {
    event.preventDefault();
    if (Object.keys(validation.errors).length) {
      setSubmitted(true);
      requestAnimationFrame(() => focusVisible(document.getElementById(fieldId(Object.keys(validation.errors)[0]))));
    } else go(editingFromReview ? STEPS.length - 1 : step + 1);
  };
  const prepare = () => {
    setSubmitted(true);
    if (complete.ok) setPreparedSignature(signature);
    else requestAnimationFrame(() => focusVisible(document.getElementById("v2-review-errors")));
  };
  const leave = shouldDiscard => {
    // Navegar primero; el proveedor permanece montado y puede vaciarse sin reiniciar el asistente.
    blocker.proceed();
    if (shouldDiscard) discard();
  };

  return <div className={`${s.wizard} container`}>
    <nav className={s.breadcrumb} aria-label="Ubicación del asistente">
      {academicDemo ? <Link to="/"><FaArrowLeft aria-hidden="true" /> Volver al inicio</Link> : <>
        <Link to="/fincas">Mis fincas</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/fincas/${farm.id}`}>Detalle de finca</Link>
      </>}
    </nav>
    <header className={s.header}>
      <h1>{academicDemo ? "Demostración de riego por surcos" : "Nueva simulación de riego por surcos"}</h1>
      <p className={s.farm}><FaMapMarkerAlt aria-hidden="true" /> {farm.nombre_finca}</p>
      {draft.watering && <p className={s.availability}>Riego registrado el {localDate.format(new Date(draft.watering.realizadoEn))} a las {localTime.format(new Date(draft.watering.realizadoEn))}{draft.watering.sector && ` · ${draft.watering.sector}`}.</p>}
    </header>
    {(sandbox || real) && <SubmissionStatus fincaId={farm.id} autoFocus onField={path => {
      const index = path === "irrigatedAt" ? STEPS.length - 1 : STEPS.findIndex(item => item.fields.some(field => field.path === path));
      go(index);
      requestAnimationFrame(() => focusVisible(document.getElementById(fieldId(path))));
    }} />}
    <nav aria-label="Pasos de la simulación">
      <ol className={s.progress}>
        {STEPS.map((item, index) => {
          const reviewed = index < step && item.fields.every(field => !complete.errors?.[field.path]);
          return <li key={item.title}>
            <button type="button" disabled={locked || index > draft.reached}
              aria-current={index === step ? "step" : undefined}
              aria-label={`Paso ${index + 1} de ${STEPS.length}: ${item.title}`}
              data-visited={reviewed || undefined} onClick={() => go(index)}>
              <span className={s.stepNumber} aria-hidden="true">{reviewed ? <FaCheck /> : index + 1}</span>
              <span>{item.title}</span>
            </button>
          </li>;
        })}
      </ol>
    </nav>
    <div className={s.workspace}>
      <section className={s.panel} aria-labelledby="v2-step-title">
        <div className={s.panelHeader}>
          <span className={`${s.categoryIcon} ${s[`category${step}`]}`}><Icon aria-hidden="true" /></span>
          <div>
            <p className={s.eyebrow}>Paso {step + 1} de {STEPS.length}</p>
            <h2 id="v2-step-title" tabIndex={-1} ref={title}>{current.title}</h2>
          </div>
        </div>
        <p className={s.description}>{step === 4 ? "Revisá los datos y corregí lo que haga falta." : current.description}</p>
        <fieldset className={s.editable} disabled={locked} aria-label="Datos de la simulación">
        {step < 4 ? <form onSubmit={continueStep} noValidate>
          <p className={s.formHint}>* Campos obligatorios. Podés usar coma o punto decimal.</p>
          {submitted && Object.keys(validation.errors).length > 0 && <p role="alert" className={s.error}>Revisá los datos indicados antes de continuar.</p>}
          {step === 1 && <SoilMoistureReference />}
          <div className={s.fields}>{current.fields.map(field => <Field key={field.path} field={field} raw={draft.values[field.path]} resolution={draft.resolutions[field.path]}
            error={submission.fields[field.path] || ((submitted || touched[field.path]) ? validation.errors[field.path] : null)}
            onBlur={() => setTouched(previous => ({ ...previous, [field.path]: true }))}
            onChange={value => update(field.path, value)} onResolve={kind => resolve(field.path, kind)} />)}</div>
          <div className={s.actions}>
            {step > 0 && !editingFromReview && <button className={s.secondary} type="button" onClick={() => go(step - 1)}><FaArrowLeft aria-hidden="true" /> Atrás</button>}
            <button className={s.primary} type="submit">{editingFromReview ? "Volver a revisión" : "Continuar"} <FaArrowRight aria-hidden="true" /></button>
          </div>
        </form> : <>
          <Field field={current.fields[0]} raw={draft.values.name} onChange={value => update("name", value)} onBlur={() => setTouched(previous => ({ ...previous, name: true }))} error={submission.fields.name || (submitted || touched.name ? validation.errors.name : null)} />
          {real && !draft.watering && availability?.wateringLink && <div className={s.field}>
            <SectorInput fincaId={farm.id} input={{ value: draft.sectorId ?? "", onChange: event => {
              const sectorId = event.target.value;
              setDraft(previous => ({ ...previous, sectorId }));
            } }} />
          </div>}
          {real && !draft.watering && (availability?.irrigationDate || rawIrrigationDate) && <div className={`${s.field} ${s.irrigationDate}`}>
            <label htmlFor={fieldId("irrigatedAt")}>Fecha y hora del riego <small>Opcional</small></label>
            <input id={fieldId("irrigatedAt")} type="datetime-local" value={rawIrrigationDate}
              aria-describedby={dateError ? "v2-irrigatedAt-error v2-irrigatedAt-hint" : "v2-irrigatedAt-hint"}
              aria-invalid={Boolean(dateError)} onChange={event => {
                const value = event.target.value;
                clearField("irrigatedAt");
                setDraft(previous => ({ ...previous, irrigatedAtInput: value }));
              }} />
            <p className={s.hint} id="v2-irrigatedAt-hint">Completalo si estás registrando un riego que realizaste. Podés dejarlo vacío para una simulación de prueba.</p>
            {dateError && <p id="v2-irrigatedAt-error" className={s.fieldError} role="alert">{dateError}</p>}
          </div>}
          {!complete.ok && <div className={s.error} id="v2-review-errors" tabIndex={-1} role="alert"><strong>Hay datos pendientes de corrección.</strong><ul>{Object.entries(complete.errors).map(([path, message]) => {
            const index = STEPS.findIndex(item => item.fields.some(field => field.path === path));
            const field = STEPS[index].fields.find(item => item.path === path);
            return <li key={path}><button type="button" onClick={() => { go(index, index < step); requestAnimationFrame(() => focusVisible(document.getElementById(fieldId(path)))); }}>{field.label}: {message}</button></li>;
          })}</ul></div>}
          <div className={s.review}>
            {STEPS.slice(0, 4).map((item, index) => {
              const GroupIcon = ICONS[index];
              return <section key={item.title} aria-labelledby={`v2-review-${index}`}>
                <div className={s.reviewHead}>
                  <h3 id={`v2-review-${index}`}><GroupIcon aria-hidden="true" /> {item.title}</h3>
                  <button type="button" className={s.edit} onClick={() => go(index, true)} aria-label={`Corregir ${item.title}`}>Editar</button>
                </div>
                <dl>{item.fields.map(field => {
                  const value = reviewValue(field, draft.values[field.path], draft.resolutions[field.path]);
                  return <div key={field.path}><dt>{field.label}</dt><dd>{value}{field.unit && field.unit !== "adimensional" && !complete.errors?.[field.path] && ` ${field.unit}`}</dd></div>;
                })}</dl>
            </section>;
          })}
        </div>
        {real && availability?.status !== "enabled" && <div className={s.availability}>
          <p role="status">{availability?.message}</p>
          {availability?.status === "disabled" && <button type="button" className={s.secondary} disabled={locked} onClick={refreshCapability}>Volver a comprobar</button>}
        </div>}
        {draft.watering && availability?.status === "enabled" && !availability.wateringLink && <p role="status">El vínculo con este riego no está disponible en este momento.</p>}
        <div className={s.actions}>
          <button className={s.secondary} type="button" onClick={() => go(3)}><FaArrowLeft aria-hidden="true" /> Atrás</button>
          {academicDemo
            ? <button className={s.primary} type="button" disabled={!complete.ok} onClick={() => navigate(ACADEMIC_DEMO_RESULTS_PATH)}>Ver resultados del ejemplo <FaArrowRight aria-hidden="true" /></button>
            : prepareOnly
              ? <button className={s.primary} type="button" onClick={prepare}>Validar preparación</button>
              : <button className={s.primary} type="button" disabled={!canSend || locked || pilotSpent} onClick={() => {
                setSubmitted(true);
                if (rawIrrigationDate && !irrigatedAt) focusVisible(document.getElementById(fieldId("irrigatedAt")));
                else if (complete.ok) submit(irrigatedAt ?? undefined);
                else focusVisible(document.getElementById("v2-review-errors"));
              }}>{submission.status === "pending" ? "Guardando…" : "Calcular y guardar"}</button>}
        </div>
        {prepareOnly && preparedSignature === signature && complete.ok && <p role="status" className={s.success}>Los datos están completos. Podés volver a editarlos.</p>}
      </>}
      </fieldset>
      </section>
      <aside className={s.guidance} aria-labelledby="v2-guidance-title">
        {academicDemo ? <>
          <h2 id="v2-guidance-title">Modo demostración</h2>
          <p>Practicá con los datos de ejemplo. Al final vas a ver sus resultados de referencia.</p>
          <button type="button" className={s.secondary} onClick={() => { setEditingFromReview(false); discard(); }}>Restablecer ejemplo</button>
        </> : <>
          <h2 id="v2-guidance-title">Tu borrador</h2>
          <p>Podés perder los cambios si recargás o cerrás la pestaña.</p>
          {!real && <p>{sandbox ? "Los datos de esta demostración son de prueba." : "En esta vista podés completar y revisar los campos."}</p>}
        </>}
      </aside>
    </div>
    <Modal isOpen={blocker.state === "blocked"} onClose={() => blocker.reset()} title="¿Salir de la simulación?"
      footer={<>
        <button type="button" className={s.secondary} onClick={() => blocker.reset()}>Cancelar salida</button>
        <button type="button" className={s.primary} onClick={() => leave(false)}>Salir y conservar</button>
        <button type="button" className={s.secondary} disabled={submission.status === "pending"} onClick={() => leave(true)}>Descartar y salir</button>
      </>}>
      <p>Si conservás el borrador, podés retomarlo en esta pestaña durante la sesión.</p>
      {["pending", "uncertain"].includes(submission.status) && <p>El guardado puede completarse aunque salgas. Revisá el historial de tu finca antes de volver a intentarlo.</p>}
    </Modal>
  </div>;
}

export default function SimulationWizard({ fincaId, sessionToken }) {
  const [params] = useSearchParams();
  const riego = params.get("riego");
  return <FarmWizard key={`${fincaId}:${riego ?? ""}`} fincaId={fincaId} sessionToken={sessionToken} riego={riego} />;
}

function FarmWizard({ fincaId, sessionToken, riego }) {
  const view = useOwnedFarm(fincaId, sessionToken);
  const { draft, start, submission } = useContext(IrrigationDraftContext);
  const [wateringState, setWateringState] = useState({ loading: Boolean(riego), watering: null, error: false });
  const navigate = useNavigate();
  const initialized = useRef(false);
  const hadDraft = useRef(false);
  const { loading, watering, error } = wateringState;
  const matchesDraft = draft?.fincaId === fincaId && (draft.watering ? String(draft.watering.id) : null) === riego;
  if (matchesDraft) hadDraft.current = true;
  useEffect(() => {
    if (!riego) return;
    const abort = new AbortController();
    Promise.resolve().then(() => getFarmWatering(fincaId, riego, abort.signal)).then(result => {
      if (!abort.signal.aborted && String(result?.id) === riego && String(result.fincaId) === fincaId && !result.anuladoEn && Number.isFinite(Date.parse(result.realizadoEn))) {
        setWateringState({ loading: false, watering: result, error: false });
      } else if (!abort.signal.aborted) setWateringState({ loading: false, watering: null, error: true });
    }).catch(() => {
      if (!abort.signal.aborted) setWateringState({ loading: false, watering: null, error: true });
    });
    return () => abort.abort();
  }, [fincaId, riego]);
  useEffect(() => {
    if (!view.farm || loading || error || initialized.current) return;
    initialized.current = true;
    if (!draft) start(view.farm, watering);
  }, [view.farm, loading, error, draft, start, watering]);
  if (view.loading) return <div className={`${farmStyles.detail} container`}><h1>Preparación de simulación</h1><p role="status" className={farmStyles.loading}>Consultando la finca...</p></div>;
  if (view.error) return <div className={`${farmStyles.detail} container`}><h1>No pudimos consultar la finca</h1><p role="alert" className={farmStyles.error}>{view.error.message}</p><button className={farmStyles.secondary} type="button" onClick={view.retry}>Volver a consultar</button><p><Link className={farmStyles.backLink} to="/fincas">Volver a Mis fincas</Link></p></div>;
  if (!view.farm) return <div className={`${farmStyles.detail} container`}><h1>Finca no disponible</h1><p className={farmStyles.loading}>No encontramos esta finca entre las disponibles para tu sesión.</p><Link className={farmStyles.backLink} to="/fincas">Volver a Mis fincas</Link></div>;
  if (loading) return <p className="container" role="status">Consultando el riego registrado.</p>;
  if (error) return <div className={`${farmStyles.detail} container`}><h1>Riego no disponible</h1><p role="alert">No pudimos cargar ese riego para esta finca.</p><Link className={farmStyles.backLink} to={`/fincas/${fincaId}#riegos-finca`}>Volver a Riegos</Link></div>;
  if (hadDraft.current && submission.status === "confirmed" && submission.attempt.fincaId === fincaId) return <Navigate to={`/fincas/${fincaId}/simulaciones/${submission.snapshot.simulation.id}`} replace />;
  if (!draft) return <p className="container" role="status">Preparando el borrador...</p>;
  if (!matchesDraft) return <Modal isOpen title="Ya tenés otro borrador de simulación"
    onClose={() => navigate(`/fincas/${fincaId}`, { replace: true })}
    footer={<>
      <button type="button" className={s.primary} onClick={() => navigate(`/fincas/${draft.fincaId}/simulaciones/nueva${draft.watering ? `?riego=${draft.watering.id}` : ""}`, { replace: true })}>Volver al borrador</button>
      <button type="button" className={s.secondary} disabled={submission.status === "pending"} onClick={() => start(view.farm, watering)}>Descartar y comenzar aquí</button>
      <button type="button" className={s.secondary} onClick={() => navigate(`/fincas/${fincaId}`, { replace: true })}>Cancelar</button>
    </>}>
    <p>Tenés una simulación en curso en {draft.farmName}. Podés retomarla o empezar una nueva.</p>
    {["pending", "uncertain"].includes(submission.status) && <p>El envío anterior puede haberse guardado. Descartar datos locales no revierte ese guardado.</p>}
  </Modal>;
  return <ActiveWizard farm={view.farm} sessionToken={sessionToken} />;
}
