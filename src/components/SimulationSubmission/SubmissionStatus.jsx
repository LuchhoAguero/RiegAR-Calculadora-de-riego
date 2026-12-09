import React, { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FaCheckCircle, FaExclamationCircle, FaRegClock } from "react-icons/fa";
import { IrrigationDraftContext } from "../../context/IrrigationDraftContext.jsx";
import { FIELDS } from "../../utils/irrigationV2Form.js";
import Modal from "../Modal/Modal.jsx";
import s from "./SimulationSubmission.module.scss";

const TITLES = {
  pending: "Guardando simulación",
  uncertain: "Guardado sin confirmar",
  rejected: "Revisá los datos de la simulación",
  denied: "No pudimos guardar la simulación",
  confirmed: "Simulación guardada",
  ready: "Podés volver a intentar",
  "pilot-spent": "Límite de guardado alcanzado",
};
export default function SubmissionStatus({ fincaId, onField, autoFocus = false }) {
  const context = useContext(IrrigationDraftContext), root = useRef(null);
  const [confirmRepeat, setConfirmRepeat] = useState(false);
  const submission = context?.submission;
  const visible = submission?.status === "pilot-spent" ||
    (submission?.attempt?.fincaId === String(fincaId) && submission.status !== "idle");
  useEffect(() => {
    if (autoFocus && visible) { root.current?.focus({ preventScroll: true }); root.current?.scrollIntoView({ block: "center" }); }
  }, [autoFocus, visible, submission?.status]);
  if (!visible) return null;
  const { status, message, fields, snapshot } = submission;
  const warning = ["uncertain", "rejected", "denied", "pilot-spent"].includes(status);
  const Icon = status === "confirmed" ? FaCheckCircle : warning ? FaExclamationCircle : FaRegClock;
  return <section className={s.status} data-status={status} ref={root} tabIndex={-1} aria-label={TITLES[status]} aria-busy={status === "pending"}>
    <h2><Icon aria-hidden="true" /> {TITLES[status]}</h2>
    <p role={["uncertain", "rejected", "denied", "pilot-spent"].includes(status) ? "alert" : "status"}>{message}</p>
    {Object.keys(fields).length > 0 && <ul>{Object.entries(fields).map(([path, error]) => {
      const label = path === "irrigatedAt" ? "Fecha y hora del riego" : FIELDS.find(field => field.path === path)?.label;
      return <li key={path}>{onField
        ? <button type="button" className={s.fieldLink} onClick={() => onField(path)}>{label} · {error}</button>
        : `${label} · ${error}`}</li>;
    })}</ul>}
    {submission.issues?.length > 0 && <ul>{submission.issues.map((issue, index) => <li key={index}>{issue.message}</li>)}</ul>}
    <div className={s.actions}>
      {status !== "pilot-spent" && <Link className={s.secondary} to={`/fincas/${fincaId}#historial-simulaciones`}>Revisar el historial de esta finca</Link>}
      {status === "confirmed" ? <Link className={s.secondary} to={`/fincas/${fincaId}/simulaciones/${snapshot.simulation.id}`}>Ver resultado guardado</Link>
        : !onField && status !== "pilot-spent" && <Link className={s.secondary} to={`/fincas/${fincaId}/simulaciones/nueva${submission.attempt?.riegoId ? `?riego=${submission.attempt.riegoId}` : ""}`}>Volver al intento</Link>}
      {status === "pilot-spent" && <Link className={s.secondary} to="/fincas">Ir a Mis fincas</Link>}
      {status === "uncertain" && <button type="button" className={s.secondary} onClick={() => setConfirmRepeat(true)}>Volver a intentar</button>}
    </div>
    <Modal isOpen={status === "uncertain" && confirmRepeat} onClose={() => setConfirmRepeat(false)} title="¿Volver a intentar el guardado?"
      footer={<>
        <button type="button" className={s.secondary} onClick={() => setConfirmRepeat(false)}>Seguir revisando</button>
        <button type="button" className={s.secondary} onClick={() => { context.authorizeRepeat(); setConfirmRepeat(false); }}>Habilitar otro intento</button>
      </>}>
      <p>Si el primer guardado se completó, volver a guardar podría crear una copia en tu historial.</p>
      <p>El próximo intento se hará cuando vuelvas a pulsar <strong>Calcular y guardar</strong>.</p>
    </Modal>
  </section>;
}
