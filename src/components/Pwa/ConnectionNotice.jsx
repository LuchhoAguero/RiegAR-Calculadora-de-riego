import React, { useContext, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { FiWifiOff } from "react-icons/fi";
import { realSimulationPreparation } from "../../utils/irrigationAvailability.js";
import { FieldModeContext } from "../../context/FieldModeContext.jsx";
import s from "./Pwa.module.scss";

function subscribe(listener) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

const isOnline = () => navigator.onLine;

export function useOnline() {
  return useSyncExternalStore(subscribe, isOnline);
}

export default function ConnectionNotice() {
  const online = useOnline();
  const field = useContext(FieldModeContext);
  if (!import.meta.env.PROD || online) return null;

  return <div className={s.notice}>
    <span role="status"><FiWifiOff aria-hidden="true" /> {field?.data?.farms.length > 0
      ? "Sin conexión. Podés registrar un riego en una finca preparada."
      : "Sin conexión. Podés consultar la guía de riego."}</span>
    {realSimulationPreparation ? <Link to="/modo-de-campo">Ir al modo de campo</Link> : <Link to="/guia">Abrir guía de riego</Link>}
  </div>;
}
