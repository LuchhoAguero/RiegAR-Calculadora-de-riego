import React from "react";
import { Link } from "react-router-dom";
import { FiBookOpen, FiDroplet } from "react-icons/fi";
import Calculator from "../components/Calculator/Calculator.jsx";
import PageFrame from "../components/PageFrame/PageFrame.jsx";
import frame from "../components/PageFrame/PageFrame.module.scss";

export default function CalculatorPage() {
  return <PageFrame title="Calculadora de caudal" description="Estimá el caudal de un canal con la fórmula de Manning." icon={FiDroplet}
    action={<Link className={frame.secondary} to="/guia-manning"><FiBookOpen aria-hidden="true" /> Ver guía Manning</Link>}>
    <Calculator />
  </PageFrame>;
}
