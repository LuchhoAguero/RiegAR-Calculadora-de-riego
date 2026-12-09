import React from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiBarChart2, FiCalendar, FiDroplet, FiLayers } from "react-icons/fi";
import { FaPlay, FaTractor } from "react-icons/fa";
import { LuLeaf } from "react-icons/lu";
import { IRRIGATION_MODULE_PATH } from "../../utils/irrigationAvailability.js";
import s from "./Hero.module.scss";

const features = [
  { icon: FiBarChart2, title: "Simulaciones de riego", description: "Evaluá escenarios con los datos de tu cultivo, suelo y terreno." },
  { icon: FiLayers, title: "Gestión por finca", description: "Organizá tus fincas y sus simulaciones en un solo lugar." },
  { icon: FiDroplet, title: "Eficiencia hídrica", description: "Estimá cuánta agua aplicás, aprovechás y perdés en cada riego." },
];

const shortcuts = [
  { icon: FaTractor, label: "Mis fincas", to: "/fincas" },
  { icon: FiCalendar, label: "Historial", to: "/fincas?ver=historial" },
  { icon: FiBarChart2, label: "Resultados", to: "/fincas?ver=resultados" },
];

export default function Hero() {
  return (
    <section className={s.hero} aria-labelledby="home-title">
      <div className={s.layout}>
        <div className={s.mainGrid}>
          <div className={s.intro}>
            <p className={s.eyebrow}><LuLeaf aria-hidden="true" /> Gestión inteligente del agua</p>
            <h1 className={s.title} id="home-title">
              El riego del futuro <span className={s.titleLine}>empieza con</span>
              <em>cada gota.</em>
            </h1>
            <p className={s.subtitle}>
              RiegAR ayuda a ingenieros agrónomos, técnicos y productores a gestionar fincas,
              simular escenarios y mejorar el uso del agua en el riego por surcos.
            </p>
            <div className={s.actions}>
              <Link className={s.primary} to={IRRIGATION_MODULE_PATH}>
                <FaPlay aria-hidden="true" /> Iniciar simulación
              </Link>
              <Link className={s.secondary} to="/fincas">
                <FiLayers aria-hidden="true" /> Ver mis fincas
              </Link>
            </div>
          </div>

          <ul className={s.features} aria-label="Herramientas de RiegAR">
            {features.map(({ icon: Icon, title, description }) => (
              <li className={s.feature} key={title}>
                <span className={s.featureIcon}><Icon aria-hidden="true" /></span>
                <div>
                  <h2>{title}</h2>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <nav className={s.shortcuts} aria-label="Accesos rápidos de RiegAR">
          <p className={s.shortcutsIntro}>Explorá las principales herramientas de <strong>RiegAR</strong></p>
          {shortcuts.map(({ icon: Icon, label, to }) => (
            <Link className={s.shortcut} key={to} to={to}>
              <Icon className={s.shortcutIcon} aria-hidden="true" />
              <span>{label}</span>
              <FiArrowRight className={s.arrow} aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
