import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { IRRIGATION_MODULE_NAME, realSimulationPreparation } from "../utils/irrigationAvailability.js";
import s from "../components/FarmDetail/FarmDetail.module.scss";

export default function IrrigationPage() {
  const { isLoggedIn } = useContext(AuthContext);

  return (
    <div className={`${s.detail} container`}>
      <header className={s.pageHead}>
        <h1>{IRRIGATION_MODULE_NAME}</h1>
        <p>Evaluá el riego por surcos con los datos de tu cultivo, suelo, terreno y aplicación de agua.</p>
      </header>
      <section className={s.simulations} aria-labelledby="irrigation-farm-title">
        <h2 id="irrigation-farm-title">Empezá por tu finca</h2>
        {realSimulationPreparation
          ? <p>Elegí una finca para consultar su historial y la disponibilidad de nuevas simulaciones para tu cuenta.</p>
          : <p>El guardado de nuevas simulaciones está desactivado. Podés consultar los resultados ya guardados en el historial de cada finca.</p>}
        <Link className={s.secondary} to={isLoggedIn ? "/fincas" : "/login"}>
          {isLoggedIn ? "Elegir una finca" : "Iniciar sesión para acceder a mis fincas"}
        </Link>
      </section>
    </div>
  );
}
