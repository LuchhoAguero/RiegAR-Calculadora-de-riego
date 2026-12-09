import React from "react";
import { Link } from "react-router-dom";
import { FiArrowLeft, FiCompass } from "react-icons/fi";
import PageFrame from "../components/PageFrame/PageFrame.jsx";
import frame from "../components/PageFrame/PageFrame.module.scss";

export default function NotFoundPage() {
  return <PageFrame title="Página no encontrada" icon={FiCompass} focused>
    <p>Revisá la dirección o volvé al inicio para continuar.</p>
    <Link className={frame.primary} to="/"><FiArrowLeft aria-hidden="true" /> Volver al inicio</Link>
  </PageFrame>;
}
