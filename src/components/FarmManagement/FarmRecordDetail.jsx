import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getFarmResource, isValidResourceId } from "../../services/apiService.js";
import { taskStatuses } from "../../utils/farmManagement.js";
import Modal from "../Modal/Modal.jsx";
import frame from "../PageFrame/PageFrame.module.scss";
import { DateTime } from "./FarmManagement.jsx";
import s from "./FarmManagement.module.scss";

const titles = { riegos: "Detalle de riego", tareas: "Detalle de tarea", observaciones: "Observación de campo", tratamientos: "Detalle de tratamiento" };
const textFields = { sectorNombre: "Sector", autor: "Registró", descripcion: "Descripción", observaciones: "Observaciones", problema: "Problema",
  recomendacion: "Recomendación", accion: "Acción sugerida", responsable: "Responsable", observacionFinal: "Observación final",
  motivoCancelacion: "Motivo de cancelación", motivoAnulacion: "Motivo de la anulación", sistemaRiego: "Sistema de riego", metodo: "Método de aplicación",
  volumenM3: "Volumen (m³)", duracionMin: "Duración (min)", cantidadTotal: "Cantidad total" };
const dates = { realizadoEn: "Fecha y hora", programadaEn: "Programada", limiteEn: "Fecha límite", cerradaEn: "Cierre",
  anuladoEn: "Anulado el", revisionEn: "Próxima revisión", carenciaHasta: "Fin de carencia informado", reingresoHasta: "Reingreso informado" };

export default function FarmRecordDetail({ fincaId, resource, id, onClose }) {
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!isValidResourceId(id)) { setError("El identificador del registro no es válido."); return; }
    const controller = new AbortController();
    getFarmResource(fincaId, resource + "/" + id, controller.signal).then(record => {
      if (!controller.signal.aborted) { setView(record); setError(""); }
    }).catch(reason => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [fincaId, resource, id, retry]);
  return <Modal isOpen wide title={titles[resource]} onClose={onClose}
    footer={<button className={frame.secondary} type="button" onClick={onClose}>Cerrar</button>}>
    {error ? <><p className={s.error} role="alert">{error}</p>{isValidResourceId(id) &&
      <button className={frame.secondary} type="button" onClick={() => setRetry(value => value + 1)}>Volver a consultar</button>}</>
      : !view ? <p role="status">Cargando registro.</p> : <>
        {(view.titulo || view.producto) && <h3>{view.titulo || view.producto}</h3>}
        {view.anuladoEn && <p>Riego anulado</p>}
        {view.estado && <p>{taskStatuses[view.vencida ? "vencida" : view.estado]}</p>}
        <dl className={s.recordData}>
          {Object.entries(dates).map(([key, label]) => view[key] && <div key={key}><dt>{label}</dt><dd><DateTime value={view[key]} /></dd></div>)}
          {Object.entries(textFields).map(([key, label]) => view[key] != null && view[key] !== "" &&
            <div key={key}><dt>{label}</dt><dd>{view[key]}</dd></div>)}
        </dl>
        {view.tareaId && <Link className={frame.secondary} to={`?registro=${view.tareaId}#tareas-finca`}>Ver tarea vinculada</Link>}
        {view.riegoId && <Link className={frame.secondary} to={`?registro=${view.riegoId}#riegos-finca`}>Ver riego vinculado</Link>}
        {view.observacionId && <Link className={frame.secondary} to={`?registro=${view.observacionId}#cuaderno-finca`}>Ver observación vinculada</Link>}
        {view.historial?.length > 0 && <><h3>Historial de estados</h3><ul>{view.historial.map(row => <li key={row.id}>
          <DateTime value={row.fecha} /> · {taskStatuses[row.anterior]} → {taskStatuses[row.estado]}{row.nota && ` · ${row.nota}`}
        </li>)}</ul></>}
      </>}
  </Modal>;
}
