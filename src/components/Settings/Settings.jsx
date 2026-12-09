import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiDroplet, FiHelpCircle, FiSettings, FiUser } from "react-icons/fi";
import { AuthContext } from "../../context/AuthContext";
import { IRRIGATION_MODULE_PATH } from "../../utils/irrigationAvailability.js";
import PageFrame from "../PageFrame/PageFrame.jsx";
import frame from "../PageFrame/PageFrame.module.scss";
import s from "./Settings.module.scss";

export default function Settings() {
  const { isLoggedIn } = useContext(AuthContext);
  const cards = [
    { Icon: FiUser, title: "Acceso a tu cuenta", text: isLoggedIn ? "Tu sesión está activa." : "Ingresá para acceder a tus fincas.", links: isLoggedIn
      ? [["/fincas", "Ir a Mis fincas"]] : [["/login", "Iniciar sesión"], ["/registro", "Crear cuenta"]] },
    { Icon: FiDroplet, title: "Herramientas de riego", text: "Consultá el asistente y las simulaciones guardadas.", links: [[IRRIGATION_MODULE_PATH, "Ir a Simulación"]] },
    { Icon: FiHelpCircle, title: "Ayuda", text: "Consultá la guía de eficiencia de riego o ponete en contacto con RiegAR.", links: [["/guia", "Ver guía de riego"], ["/contacto", "Contacto"]] },
  ];

  return <PageFrame title="Configuración" description="Accesos de tu cuenta, herramientas y ayuda de RiegAR." icon={FiSettings}>
    <div className={s.cards}>
      {cards.map(({ Icon, title, text, links }) => <section className={frame.card} key={title}>
        <h2 className={frame.cardHeading}><span className={frame.cardIcon}><Icon aria-hidden="true" /></span>{title}</h2>
        <p>{text}</p>
        <div className={s.links}>
          {links.map(([to, label]) => <Link key={to} className={frame.secondary} to={to}>{label} <FiArrowRight aria-hidden="true" /></Link>)}
        </div>
      </section>)}
    </div>
  </PageFrame>;
}
