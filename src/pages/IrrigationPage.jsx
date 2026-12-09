import React, { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiBarChart2, FiBookOpen, FiCheckSquare, FiClock, FiDroplet, FiLayers, FiList, FiPlay } from "react-icons/fi";
import { LuLeaf, LuTractor } from "react-icons/lu";
import { AuthContext } from "../context/AuthContext";
import { getRecentIrrigationSimulations } from "../services/apiService.js";
import { IRRIGATION_MODULE_NAME, realSimulationPreparation, simulationPreparationAvailable } from "../utils/irrigationAvailability.js";
import { validateRecentSimulations } from "../utils/irrigationHistory.js";
import { STEPS } from "../utils/irrigationV2Form.js";
import RecentSimulationTable from "../components/SimulationHistory/RecentSimulationTable.jsx";
import s from "./IrrigationPage.module.scss";

const stepIcons = [LuLeaf, FiLayers, LuTractor, FiDroplet, FiCheckSquare];
const benefits = [
  { Icon: FiDroplet, title: "Uso eficiente del agua", description: "Evaluá el volumen aplicado y la lámina de riego." },
  { Icon: LuLeaf, title: "Análisis de rendimiento", description: "Estimá el agua aprovechada y las pérdidas." },
  { Icon: FiBarChart2, title: "Toma de decisiones", description: "Consultá el historial para comparar escenarios." },
];

function RecentSimulations({ token }) {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    getRecentIrrigationSimulations({ signal: controller.signal })
      .then(validateRecentSimulations)
      .then(result => {
        if (!controller.signal.aborted) setItems(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [token, attempt]);

  if (!token) return <p className={s.state}>Iniciá sesión para consultar las simulaciones de tus fincas.</p>;
  if (failed) return (
    <div className={s.state}>
      <p role="alert">No pudimos cargar las simulaciones recientes.</p>
      <button className={s.secondary} type="button" onClick={() => { setFailed(false); setAttempt(count => count + 1); }}>Reintentar</button>
    </div>
  );
  if (items === null) return <p className={s.state} role="status">Cargando simulaciones recientes…</p>;
  if (items.length === 0) return <p className={s.state}>Todavía no tenés simulaciones guardadas.</p>;
  return <RecentSimulationTable items={items} labelledBy="recent-simulations-title" showFarm />;
}

export default function IrrigationPage() {
  const { isLoggedIn, token } = useContext(AuthContext);
  const activeToken = isLoggedIn ? token : null;

  return (
    <div className={s.page}>
      <header className={s.hero}>
        <div className={`${s.container} ${s.heroInner}`}>
          <span className={s.heroIcon}><FiDroplet aria-hidden="true" /></span>
          <div className={s.heroCopy}>
            <h1>{IRRIGATION_MODULE_NAME}</h1>
            <p>Evaluá escenarios de riego y optimizá el uso del agua en tus fincas.</p>
          </div>
        </div>
      </header>

      <div className={`${s.container} ${s.content}`}>
        <div className={s.overview}>
          <section className={s.wizard} aria-labelledby="irrigation-wizard-title">
            <div className={s.heading}>
              <span className={s.headingIcon}><FiPlay aria-hidden="true" /></span>
              <div>
                <h2 id="irrigation-wizard-title">Asistente de simulación</h2>
                <p>Calculá la eficiencia del riego por surcos en cinco pasos.</p>
              </div>
            </div>
            <ol className={s.steps}>
              {STEPS.map(({ title }, index) => {
                const Icon = stepIcons[index];
                return (
                  <li key={title}>
                    <span className={s.stepIcon}><Icon aria-hidden="true" /></span>
                    <span className={s.stepName}>{index + 1}. {title}</span>
                  </li>
                );
              })}
            </ol>
            <div className={s.wizardAction}>
              {simulationPreparationAvailable
                ? <Link className={s.primary} to="/fincas?ver=simular"><FiPlay aria-hidden="true" /> Iniciar nueva simulación</Link>
                : <p>Podés consultar los resultados guardados. La creación de simulaciones está desactivada en este entorno.</p>}
              <Link className={s.guideLink} to="/guia"><FiBookOpen aria-hidden="true" /> Guía de eficiencia de riego</Link>
              {realSimulationPreparation && <Link className={s.secondary} to="/modo-de-campo">Modo de campo sin señal</Link>}
            </div>
          </section>

          <ul className={s.benefits} aria-label="Qué podés evaluar">
            {benefits.map(({ Icon, title, description }) => (
              <li key={title}>
                <span className={s.benefitIcon}><Icon aria-hidden="true" /></span>
                <div><strong>{title}</strong><p>{description}</p></div>
              </li>
            ))}
          </ul>
        </div>

        <section className={s.history} aria-labelledby="recent-simulations-title">
          <div className={s.historyHead}>
            <div className={s.heading}>
              <span className={s.headingIcon}><FiClock aria-hidden="true" /></span>
              <div>
                <h2 id="recent-simulations-title">Simulaciones recientes</h2>
                <p>Consultá los últimos resultados guardados en tus fincas.</p>
              </div>
            </div>
            <Link className={s.secondary} to="/fincas?ver=historial"><FiList aria-hidden="true" /> Ver historial completo</Link>
          </div>
          <RecentSimulations key={activeToken} token={activeToken} />
        </section>
      </div>
    </div>
  );
}
