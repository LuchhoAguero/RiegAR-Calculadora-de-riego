import React, { useContext, useState } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { IrrigationDraftContext } from "../context/IrrigationDraftContext.jsx";
import { ActiveWizard } from "../components/SimulationWizard/SimulationWizard.jsx";
import V2Results from "../components/IrrigationResults/V2Results.jsx";
import { academicReference, createAcademicDemoDraft } from "../utils/academicDemo.js";
import { ACADEMIC_DEMO_FORM_PATH, ACADEMIC_DEMO_RESULTS_PATH } from "../utils/irrigationAvailability.js";
import resultStyles from "../components/IrrigationResults/V2Results.module.scss";

const idleSubmission = Object.freeze({ status: "idle", fields: {} });

function AcademicWizard() {
  const { draft } = useContext(IrrigationDraftContext);
  return <ActiveWizard farm={{ id: "demo", nombre_finca: draft.farmName }} academicDemo />;
}

function AcademicResults() {
  return <div className={`${resultStyles.demo} container`}>
    <Link className={resultStyles.backLink} to={ACADEMIC_DEMO_FORM_PATH}>Volver al asistente de demostración</Link>
    <aside className={resultStyles.demoNotice} aria-label="Resultados de ejemplo"><strong>Resultados de ejemplo</strong><p>Estos valores son fijos. Encontrá tus resultados guardados en <Link to="/fincas">Mis fincas</Link>.</p></aside>
    <V2Results snapshot={academicReference.snapshot} example />
  </div>;
}

export default function AcademicDemoPage() {
  const [draft, setDraft] = useState(createAcademicDemoDraft);
  const reset = () => setDraft(createAcademicDemoDraft());
  return <IrrigationDraftContext.Provider value={{ draft, setDraft, discard: reset, submission: idleSubmission }}>
    <Routes>
      <Route index element={<Navigate to={ACADEMIC_DEMO_FORM_PATH} replace />} />
      <Route path="simulacion-v2" element={<AcademicWizard />} />
      <Route path="resultados-v2" element={<AcademicResults />} />
      <Route path="*" element={<div className="container"><h1>Demostración no encontrada</h1><p><Link to={ACADEMIC_DEMO_RESULTS_PATH}>Ver resultados de demostración</Link></p></div>} />
    </Routes>
  </IrrigationDraftContext.Provider>;
}
