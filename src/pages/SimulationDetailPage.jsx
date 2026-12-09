import React, { lazy, Suspense, useContext, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FaCheckCircle } from "react-icons/fa";
import { AuthContext } from "../context/AuthContext";
import { IrrigationDraftContext } from "../context/IrrigationDraftContext.jsx";
import { ApiError, getIrrigationSimulationDetail, isValidResourceId } from "../services/apiService.js";
import { readErrorMessage } from "../utils/irrigationHistory.js";
import SimulationResults from "../components/IrrigationResults/SimulationResults.jsx";
import s from "../components/FarmDetail/FarmDetail.module.scss";
import { isSimulationSandbox, simulationPreparationAvailable, SIMULATION_SANDBOX_NOTICE } from "../utils/irrigationAvailability.js";
const SubmissionComparison = simulationPreparationAvailable ? lazy(() => import("../components/SimulationSubmission/SubmissionComparison.jsx")) : null;

function OwnedSimulation({ fincaId, simulationId, sessionToken }) {
  const { submission, real } = useContext(IrrigationDraftContext) ?? {};
  const justSaved = real && submission?.status === "confirmed" &&
    submission.attempt.fincaId === fincaId && String(submission.snapshot.simulation.id) === simulationId;
  const [view, setView] = useState({ loading: true, snapshot: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const root = useRef(null);
  const validIds = isValidResourceId(fincaId) && isValidResourceId(simulationId);
  useEffect(() => {
    if (!validIds) return;
    let current = true;
    setView({ loading: true, snapshot: null, error: null });
    getIrrigationSimulationDetail(fincaId, simulationId).then(snapshot => {
      if (!current || localStorage.getItem("token") !== sessionToken) return;
      if (String(snapshot?.simulation?.fincaId) !== fincaId || String(snapshot?.simulation?.id) !== simulationId) throw new ApiError("El detalle recibido no corresponde al recurso solicitado.", { code: "INVALID_DETAIL_RESPONSE" });
      setView({ loading: false, snapshot, error: null });
    }).catch(error => { if (current && localStorage.getItem("token") === sessionToken) setView({ loading: false, snapshot: null, error }); });
    return () => { current = false; };
  }, [fincaId, simulationId, sessionToken, validIds, attempt]);
  useEffect(() => {
    if (!view.loading || !validIds) { const title = root.current?.querySelector("h1"); if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); window.scrollTo(0, 0); } }
  }, [view.loading, validIds]);
  return <div className={`${s.detail} container`} ref={root}>
    <Link className={s.backLink} to={isValidResourceId(fincaId) ? `/fincas/${fincaId}#historial-simulaciones` : "/fincas"}>Volver al historial de la finca</Link>
    {isSimulationSandbox() && <p className={s.loading} role="note">{SIMULATION_SANDBOX_NOTICE}</p>}
    {!validIds ? <><h1>Simulación no disponible</h1><p className={s.error} role="alert">Abrí la simulación desde el historial de la finca.</p></>
      : view.loading ? <><h1>Detalle de simulación</h1><p className={s.loading} role="status">Consultando la simulación guardada...</p></>
      : view.error ? <><h1>No pudimos consultar la simulación</h1><p className={s.error} role="alert">{readErrorMessage(view.error)}</p><button className={s.secondary} type="button" onClick={() => setAttempt(value => value + 1)}>Volver a consultar</button></>
      : <>
        {justSaved && <p className={s.saved} role="status"><FaCheckCircle aria-hidden="true" /> Simulación guardada en el historial de tu finca.</p>}
        {isValidResourceId(view.snapshot?.simulation?.riegoId) && <p>
          <Link className={s.secondary} to={`/fincas/${fincaId}#riegos-finca`}>Ver riegos de la finca</Link>
        </p>}
        {SubmissionComparison && <Suspense fallback={null}><SubmissionComparison snapshot={view.snapshot} fincaId={fincaId} /></Suspense>}
        <SimulationResults snapshot={view.snapshot} />
      </>}
  </div>;
}
export default function SimulationDetailPage() {
  const { fincaId, simulationId } = useParams();
  const { token } = useContext(AuthContext);
  return <OwnedSimulation key={JSON.stringify([token, fincaId, simulationId])} fincaId={fincaId} simulationId={simulationId} sessionToken={token} />;
}
