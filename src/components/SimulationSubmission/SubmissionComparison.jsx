import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { IrrigationDraftContext } from "../../context/IrrigationDraftContext.jsx";
import { compareSubmissionInputs } from "../../utils/irrigationSubmission.js";
import { formatSimulationDate } from "../../utils/irrigationV2Results.js";
import s from "./SimulationSubmission.module.scss";

const show = (value, path) => {
  if (value === null) return "Sin indicar";
  return path === "irrigatedAt" ? formatSimulationDate(value) : String(value).replace(".", ",");
};
export default function SubmissionComparison({ snapshot, fincaId }) {
  const context = useContext(IrrigationDraftContext), submission = context?.submission;
  if (submission?.status !== "uncertain" || submission.attempt?.fincaId !== String(fincaId)) return null;
  const rows = compareSubmissionInputs(submission.attempt, snapshot);
  return <section className={s.comparison} aria-labelledby="submission-comparison-title">
    <h2 id="submission-comparison-title">Comparar con tu último intento</h2>
    {!rows ? <p role="status">No pudimos comparar este resultado con los datos de tu último intento. El guardado sigue sin confirmar.</p> : <>
      <p role="status">{rows.every(row => row.matches) ? "Los datos coinciden con tu último intento. Revisá la fecha de la simulación antes de volver a guardar." : "Los datos de esta simulación son distintos a los de tu último intento. Seguí revisando el historial."}</p>
      <details className={s.comparisonData}><summary>Ver comparación de datos</summary><ul className={s.comparisonList}>{rows.map(({ field, sent, stored, matches }) => <li key={field.path}>
        <h3>{field.label}{field.unit && ` (${field.unit})`}</h3><dl><div><dt>Enviado</dt><dd>{show(sent, field.path)}</dd></div><div><dt>Guardado</dt><dd>{show(stored, field.path)}</dd></div></dl><p>{matches ? "Coincide" : "Difiere"}</p>
      </li>)}</ul></details>
    </>}
    <Link className={s.secondary} to={`/fincas/${fincaId}/simulaciones/nueva`}>Volver al borrador</Link>
  </section>;
}
