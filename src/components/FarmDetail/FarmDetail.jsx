import React, { lazy, Suspense, useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiArrowRight, FiBarChart2, FiBookOpen, FiCalendar, FiClock, FiCloud, FiDroplet, FiEdit2, FiFileText, FiHome, FiLayers, FiMapPin, FiPlay, FiShield, FiZap } from "react-icons/fi";
import { LuTractor } from "react-icons/lu";
import { AuthContext } from "../../context/AuthContext";
import { IrrigationDraftContext } from "../../context/IrrigationDraftContext.jsx";
import useOwnedFarm from "../../hooks/useOwnedFarm.js";
import { getFarmSimulationOverview } from "../../services/apiService.js";
import { formatFarmSurface } from "../../utils/farmSurface.js";
import { farmLocation, irrigationShare } from "../../utils/farmProfile.js";
import { validateFarmSimulationOverview } from "../../utils/irrigationHistory.js";
import { IRRIGATION_MODULE_NAME, isSimulationSandbox, localSimulationPreparation, realSimulationPreparation, simulationPreparationAvailable, SIMULATION_SANDBOX_NOTICE } from "../../utils/irrigationAvailability.js";
import EditFarmDialog from "../Dashboard/EditFarmDialog.jsx";
import RecentSimulationTable from "../SimulationHistory/RecentSimulationTable.jsx";
import SimulationHistory from "../SimulationHistory/SimulationHistory.jsx";
import { FarmManagementOverview, FarmWaterings } from "../FarmManagement/FarmManagement.jsx";
import FarmSectors from "../FarmManagement/FarmSectors.jsx";
import FarmIndicators from "../FarmManagement/FarmIndicators.jsx";
import FarmRecordDetail from "../FarmManagement/FarmRecordDetail.jsx";
import useFarmManagementAvailability from "../../hooks/useFarmManagementAvailability.js";
import common from "./FarmDetail.module.scss";
import s from "./FarmOverview.module.scss";

const SubmissionStatus = simulationPreparationAvailable ? lazy(() => import("../SimulationSubmission/SubmissionStatus.jsx")) : null;
const FarmWeather = lazy(() => import("../FarmManagement/FarmWeather.jsx"));
const FarmReports = lazy(() => import("../FarmManagement/FarmReports.jsx"));
const FarmTasks = lazy(() => import("../FarmManagement/FarmTasks.jsx"));
const FarmOperations = lazy(() => import("../FarmManagement/FarmOperations.jsx"));
const historyAnchor = "#historial-simulaciones";
const detailResources = { "#riegos-finca": "riegos", "#tareas-finca": "tareas", "#cuaderno-finca": "observaciones", "#tratamientos-finca": "tratamientos" };
const sections = [
  { hash: "#resumen-finca", title: "Resumen", Icon: FiHome },
  { hash: "#datos-finca", title: "Datos de la finca", Icon: LuTractor },
  { hash: "#simulaciones-finca", title: "Simulaciones", Icon: FiPlay },
  { hash: historyAnchor, title: "Riegos", Icon: FiBarChart2 },
];
const number = new Intl.NumberFormat("es-AR");
const percent = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 2 });

function FarmMetrics({ farm, overview }) {
  const metrics = [
    { label: "Superficie total", value: formatFarmSurface(farm.superficie_ha), Icon: LuTractor },
    { label: "Sistema de riego", value: farm.sistema_riego || "Sin cargar", Icon: FiDroplet },
    { label: "Simulaciones", value: overview ? number.format(overview.count) : "—", Icon: FiLayers },
    { label: "Eficiencia promedio", value: overview?.averageEfficiencyPct != null ? percent.format(overview.averageEfficiencyPct / 100) : "—", Icon: FiBarChart2 },
  ];
  return <dl className={s.metrics}>{metrics.map(({ label, value, Icon }) => (
    <div key={label} className={s.metric}>
      <dt><span className={s.metricIcon}><Icon aria-hidden="true" /></span>{label}</dt>
      <dd>{value}</dd>
    </div>
  ))}</dl>;
}

function SimulationActions({ fincaId, quick = false, farmManagement = false }) {
  const context = useContext(IrrigationDraftContext);
  const availability = context?.availability;
  const saveLimitReached = context?.submission?.status === "pilot-spent";
  const canCreate = !saveLimitReached && (realSimulationPreparation ? availability?.status === "enabled" : localSimulationPreparation);

  return <section className={s.panel} aria-labelledby={quick ? "acciones-finca" : "simulaciones-finca"}>
    <h2 id={quick ? "acciones-finca" : "simulaciones-finca"} tabIndex={quick ? undefined : -1}>
      <span className={s.panelIcon}>{quick ? <FiZap aria-hidden="true" /> : <FiPlay aria-hidden="true" />}</span>
      {quick ? "Acciones rápidas" : IRRIGATION_MODULE_NAME}
    </h2>
    {!quick && canCreate && <p>Cargá los datos de cultivo, suelo, surcos y riego para evaluar un escenario de esta finca.</p>}
    {saveLimitReached && <p>Alcanzaste el límite de guardado del piloto.</p>}
    {!saveLimitReached && realSimulationPreparation && !canCreate && <p role="status">{availability?.message}</p>}
    {!realSimulationPreparation && !localSimulationPreparation && <p>Podés consultar las simulaciones guardadas en esta finca.</p>}
    <div className={s.quickActions}>
      {quick && farmManagement && <>
        <Link className={s.secondary} to="?nuevo=1#riegos-finca"><FiDroplet aria-hidden="true" /> Registrar riego</Link>
        <Link className={s.secondary} to="?nuevo=1#tareas-finca"><FiCalendar aria-hidden="true" /> Crear tarea</Link>
        <Link className={s.secondary} to="?nuevo=1#cuaderno-finca"><FiBookOpen aria-hidden="true" /> Nueva observación</Link>
        <Link className={s.secondary} to="?nuevo=1#tratamientos-finca"><FiShield aria-hidden="true" /> Registrar tratamiento</Link>
      </>}
      {canCreate && <Link className={s.primary} to={`/fincas/${fincaId}/simulaciones/nueva`}>
        <FiPlay aria-hidden="true" />{realSimulationPreparation ? "Nueva simulación" : "Preparar simulación (solo local)"}
      </Link>}
      {realSimulationPreparation && !saveLimitReached && availability?.fieldSync === true &&
        <Link className={s.secondary} to={`/modo-de-campo?finca=${fincaId}`}><FiMapPin aria-hidden="true" /> Registrar riego en campo</Link>}
      {realSimulationPreparation && !saveLimitReached && availability?.status === "disabled" && (
        <button className={s.secondary} type="button" onClick={context.refreshCapability}>Volver a comprobar</button>
      )}
      <Link className={s.secondary} to={farmManagement ? "#riegos-finca" : historyAnchor}><FiBarChart2 aria-hidden="true" /> Ver riegos</Link>
    </div>
  </section>;
}

function FarmSummary({ farm, fincaId, sessionToken, farmManagement }) {
  const [overview, setOverview] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const current = () => !controller.signal.aborted && localStorage.getItem("token") === sessionToken;
    getFarmSimulationOverview(fincaId, { signal: controller.signal })
      .then(result => validateFarmSimulationOverview(result, fincaId))
      .then(result => { if (current()) setOverview(result); })
      .catch(() => { if (current()) setFailed(true); });
    return () => controller.abort();
  }, [attempt, fincaId, sessionToken]);

  return <>
    <div className={s.heading}>
      <h2 id="resumen-finca" tabIndex={-1}>Resumen de la finca</h2>
      <p>Información general, datos de riego y últimas simulaciones.</p>
    </div>
    <FarmMetrics farm={farm} overview={overview} />
    {farmManagement && <><FarmManagementOverview fincaId={fincaId} /><FarmIndicators fincaId={fincaId} /></>}
    <div className={s.summaryGrid}>
      <section className={s.panel} aria-labelledby="ultimas-simulaciones">
        <h2 id="ultimas-simulaciones"><span className={s.panelIcon}><FiClock aria-hidden="true" /></span>Últimas simulaciones</h2>
        {failed ? <div className={s.failed}>
          <p role="alert">No pudimos cargar el resumen de simulaciones.</p>
          <button className={s.secondary} type="button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>Volver a consultar</button>
        </div> : !overview ? <p role="status">Cargando simulaciones…</p>
          : overview.count === 0 ? <p role="status">Todavía no hay simulaciones de riego guardadas para esta finca.</p>
            : <RecentSimulationTable items={overview.items} labelledBy="ultimas-simulaciones" />}
        <Link className={s.historyLink} to={historyAnchor}>Ver historial completo <FiArrowRight aria-hidden="true" /></Link>
      </section>
      <SimulationActions fincaId={fincaId} farmManagement={farmManagement} quick />
    </div>
  </>;
}

function FarmData({ farm }) {
  const share = irrigationShare(farm.superficie_ha, farm.superficie_irrigada_ha);
  const details = [
    ["Nombre de la finca", farm.nombre_finca],
    ["Provincia", farm.provincia],
    ["Departamento", farm.departamento],
    ["Localidad", farm.localidad_finca],
    ["Superficie total", formatFarmSurface(farm.superficie_ha)],
    ["Superficie irrigada", formatFarmSurface(farm.superficie_irrigada_ha, { allowZero: true })],
    ["Proporción bajo riego", share === null ? null : percent.format(share)],
    ["Cultivo principal", farm.cultivo_principal],
    ["Sistema de riego", farm.sistema_riego],
  ];
  if (farm.ubicacion && !farm.provincia && !farm.departamento && !farm.localidad_finca) details.splice(1, 0, ["Ubicación registrada", farm.ubicacion]);

  return <section className={s.panel} aria-labelledby="datos-finca">
    <h2 tabIndex={-1} id="datos-finca"><span className={s.panelIcon}><LuTractor aria-hidden="true" /></span>Datos de la finca</h2>
    <dl className={s.profile}>
      {details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Sin cargar"}</dd></div>)}
      {farm.observaciones && <div className={s.notes}><dt>Observaciones</dt><dd>{farm.observaciones}</dd></div>}
    </dl>
  </section>;
}

function PreviousCalculations({ fincaId }) {
  return <details className={common.previous} onKeyDown={event => {
    if (event.key === "Escape" && event.currentTarget.open) {
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.open = false;
      event.currentTarget.querySelector("summary").focus();
    }
  }}>
    <summary>Cálculos anteriores - Manning</summary>
    <div className={common.previousContent}>
      <p>Consultá los cálculos Manning vinculados a esta finca.</p>
      <Link className={common.secondary} to={`/finca/${fincaId}`}>Ver cálculos Manning</Link>
    </div>
  </details>;
}

function FarmWorkspace({ originalFarm, fincaId, sessionToken }) {
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  const farmManagement = useFarmManagementAvailability();
  const { availability } = useContext(IrrigationDraftContext) ?? {};
  const visibleSections = farmManagement ? [...sections.slice(0, 2),
    { hash: "#sectores-finca", title: "Sectores y cultivos", Icon: FiLayers },
    { hash: "#riegos-finca", title: "Riegos", Icon: FiDroplet },
    { hash: "#tareas-finca", title: "Tareas", Icon: FiCalendar },
    { hash: "#cuaderno-finca", title: "Cuaderno de campo", Icon: FiBookOpen },
    { hash: "#tratamientos-finca", title: "Tratamientos", Icon: FiShield },
    { hash: "#clima-finca", title: "Clima", Icon: FiCloud }, sections[2],
    { hash: "#informes-finca", title: "Informes", Icon: FiFileText }] : sections;
  const section = hash === historyAnchor || (farmManagement && hash === "#turnos-finca")
    ? hash : visibleSections.find(item => item.hash === hash)?.hash ?? sections[0].hash;
  const params = new URLSearchParams(search);
  const initialCreate = params.get("nuevo") === "1";
  const detailId = params.get("registro");
  const content = useRef(null);
  const [farm, setFarm] = useState(originalFarm);
  const [editOpen, setEditOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const location = farmLocation(farm);

  useEffect(() => {
    if (hash !== section || section === historyAnchor) return;
    const heading = content.current?.querySelector(section);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  }, [hash, section]);

  return <div className={s.page}>
    <header className={s.hero}>
      <div className={s.heroInner}>
        <Link className={s.back} to="/fincas"><FiArrowLeft aria-hidden="true" /> Volver a Mis fincas</Link>
        <div className={s.heroRow}>
          <span className={s.heroIcon}><LuTractor aria-hidden="true" /></span>
          <div className={s.heroTitle}>
            <h1>{farm.nombre_finca}</h1>
            <p><FiMapPin aria-hidden="true" /> {location || "Sin ubicación"}</p>
          </div>
          <button type="button" className={s.editButton} aria-haspopup="dialog" onClick={() => { setSaved(false); setEditOpen(true); }}>
            <FiEdit2 aria-hidden="true" /> Editar finca
          </button>
        </div>
      </div>
    </header>
    <div className={s.layout}>
      <label className={s.mobileSections}>Sección de la finca
        <select value={section === "#turnos-finca" ? "#riegos-finca" : farmManagement && section === historyAnchor ? "#simulaciones-finca" : section}
          onChange={event => navigate({ hash: event.target.value })}>
          {visibleSections.map(item => <option key={item.hash} value={item.hash}>{item.title}</option>)}
        </select>
      </label>
      <nav className={s.sidebar} aria-label="Secciones de la finca">
        {visibleSections.map(({ hash: anchor, title, Icon }) => (
          <Link to={anchor} key={anchor} aria-current={section === anchor ||
            (farmManagement && section === historyAnchor && anchor === "#simulaciones-finca") ||
            (section === "#turnos-finca" && anchor === "#riegos-finca") ? "location" : undefined}>
            <Icon aria-hidden="true" /> {title}
          </Link>
        ))}
      </nav>
      <div className={s.content} ref={content}>
        {isSimulationSandbox() && <p className={common.loading} role="note">{SIMULATION_SANDBOX_NOTICE}</p>}
        {saved && <p className={common.saved} role="status">Finca actualizada.</p>}
        {SubmissionStatus && <Suspense fallback={null}><SubmissionStatus fincaId={fincaId} /></Suspense>}
        {section === "#resumen-finca" && <FarmSummary farm={farm} fincaId={fincaId} sessionToken={sessionToken} farmManagement={farmManagement} />}
        {section === "#datos-finca" && <FarmData farm={farm} />}
        {section === "#sectores-finca" && <FarmSectors fincaId={fincaId} />}
        {["#riegos-finca", "#turnos-finca"].includes(section) && <nav className={s.quickActions} aria-label="Gestión del agua">
          <Link className={section === "#riegos-finca" ? s.primary : s.secondary} to="#riegos-finca">Riegos realizados</Link>
          <Link className={section === "#turnos-finca" ? s.primary : s.secondary} to="#turnos-finca">Turnos de agua</Link>
        </nav>}
        {section === "#riegos-finca" && <FarmWaterings key={search} fincaId={fincaId} initialSector={params.get("sectorId") || ""} initialCreate={initialCreate} canSimulate={availability?.wateringLink === true} />}
        <Suspense fallback={<p role="status">Abriendo sección.</p>}>
          {section === "#turnos-finca" && <FarmOperations fincaId={fincaId} resource="turnos" />}
          {section === "#tareas-finca" && <FarmTasks key={search} fincaId={fincaId} initialCreate={initialCreate} />}
          {section === "#cuaderno-finca" && <FarmOperations key={section + search} fincaId={fincaId} resource="observaciones" initialCreate={initialCreate} />}
          {section === "#tratamientos-finca" && <FarmOperations key={section + search} fincaId={fincaId} resource="tratamientos" farmArea={farm.superficie_ha} initialCreate={initialCreate} />}
          {section === "#clima-finca" && <FarmWeather fincaId={fincaId}
            key={JSON.stringify([farm.localidad_finca, farm.departamento, farm.provincia])} />}
          {section === "#informes-finca" && <FarmReports fincaId={fincaId} farm={farm} />}
        </Suspense>
        {detailId && detailResources[section] && <FarmRecordDetail key={section + detailId} fincaId={fincaId}
          resource={detailResources[section]} id={detailId} onClose={() => navigate({ hash: section }, { replace: true })} />}
        {section === "#simulaciones-finca" && <SimulationActions fincaId={fincaId} farmManagement={farmManagement} />}
        {(section === historyAnchor || (farmManagement && section === "#simulaciones-finca")) && <>
          <SimulationHistory fincaId={fincaId} sessionToken={sessionToken} title={farmManagement ? "Simulaciones guardadas" : "Riegos"} />
          <PreviousCalculations fincaId={fincaId} />
        </>}
      </div>
    </div>
    {editOpen && <EditFarmDialog farm={farm} sessionToken={sessionToken} onClose={() => setEditOpen(false)}
      onSaved={changes => {
        setFarm(previous => ({ ...previous, ...changes }));
        setEditOpen(false);
        setSaved(true);
      }} />}
  </div>;
}

function OwnedFarm({ fincaId, sessionToken }) {
  const view = useOwnedFarm(fincaId, sessionToken);
  if (view.farm) return <FarmWorkspace originalFarm={view.farm} fincaId={fincaId} sessionToken={sessionToken} />;
  return <div className={`${common.detail} container`}>
    <Link className={common.backLink} to="/fincas">Volver a Mis fincas</Link>
    {!view.validId ? <><h1>Finca no disponible</h1><p role="alert" className={common.error}>Abrí la finca desde Mis fincas para continuar.</p></>
      : view.loading ? <><h1>Detalle de finca</h1><p role="status" className={common.loading}>Cargando los datos de la finca…</p></>
      : view.error ? <><h1>No pudimos cargar la finca</h1><p role="alert" className={common.error}>{view.error.message}</p><button className={common.secondary} type="button" onClick={view.retry}>Volver a consultar</button></>
      : <><h1>Finca no disponible</h1><p role="status" className={common.loading}>No encontramos esta finca entre las disponibles para tu sesión.</p></>}
  </div>;
}

export default function FarmDetail() {
  const { fincaId } = useParams();
  const { token } = useContext(AuthContext);
  return <OwnedFarm key={JSON.stringify([token, fincaId])} fincaId={fincaId} sessionToken={token} />;
}
