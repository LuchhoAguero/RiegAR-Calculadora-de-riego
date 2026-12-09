import React from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiBookOpen } from "react-icons/fi";
import PageFrame from "../PageFrame/PageFrame.jsx";
import frame from "../PageFrame/PageFrame.module.scss";
import TrapezoidalDiagram from "../Diagrams/TrapezoidalDiagram.jsx";
import RectangularDiagram from "../Diagrams/RectangularDiagram.jsx";
import TriangularDiagram from "../Diagrams/TriangularDiagram.jsx";
import s from "./Guide.module.scss";

const geometries = [
  { title: "Canal rectangular", description: "Medí el ancho del fondo (b) y la profundidad del agua (h).", Diagram: RectangularDiagram },
  { title: "Canal triangular", description: "Medí la profundidad del agua (h) y la pendiente lateral (z).", Diagram: TriangularDiagram },
  { title: "Canal trapezoidal", description: "Medí el ancho del fondo (b), la profundidad del agua (h) y la pendiente lateral (z).", Diagram: TrapezoidalDiagram },
];

export default function Guide() {
  return <PageFrame title="Guía Manning" description="Identificá la geometría de tu canal y los datos que necesitás para estimar su caudal." icon={FiBookOpen}
    action={<Link className={frame.secondary} to="/calculadora">Abrir calculadora <FiArrowRight aria-hidden="true" /></Link>}>
    <section className={`${frame.card} ${s.formulaCard}`} aria-labelledby="manning-formula">
      <div>
        <h2 id="manning-formula">Fórmula de Manning</h2>
        <div className={s.formula}>Q = (1/n) · A · R<sup>2/3</sup> · S<sup>1/2</sup></div>
      </div>
      <dl className={s.parameters}>
        {[["n", "Rugosidad del canal"], ["A", "Área mojada"], ["R", "Radio hidráulico"], ["S", "Pendiente longitudinal (m/m)"]].map(([symbol, label]) => (
          <div key={symbol}><dt>{symbol}</dt><dd>{label}</dd></div>
        ))}
      </dl>
    </section>
    <section className={s.geometries} aria-labelledby="manning-geometries">
      <h2 id="manning-geometries">Qué medir según el tipo de canal</h2>
      <div className={s.cards}>
        {geometries.map(({ title, description, Diagram }) => (
          <article className={frame.card} key={title}>
            <h3>{title}</h3>
            <p>{description}</p>
            <div className={s.diagram}><Diagram /></div>
          </article>
        ))}
      </div>
    </section>
  </PageFrame>;
}
