import React, { useRef, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { FiArrowLeft, FiDroplet } from "react-icons/fi";
import Calculator from "../Calculator/Calculator.jsx";
import { saveCalculo } from "../../services/apiService.js";
import Modal from "../Modal/Modal.jsx";
import PageFrame from "../PageFrame/PageFrame.jsx";
import frame from "../PageFrame/PageFrame.module.scss";

export default function NuevoCalculo() {
  const { id: fincaId } = useParams();
  const navigate = useNavigate();
  const history = `/finca/${fincaId}`;
  const pending = useRef(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(values) {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError("");
    try {
      await saveCalculo(fincaId, values);
      setShowSuccessModal(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return <PageFrame title="Nuevo cálculo Manning" description="Estimá el caudal y guardá el resultado en el historial de esta finca." icon={FiDroplet}
    action={<Link className={frame.secondary} to={history}><FiArrowLeft aria-hidden="true" /> Volver a los cálculos</Link>}>
    <Calculator onSave={save} saving={saving} saveError={error} />
    <Modal isOpen={showSuccessModal} onClose={() => navigate(history)}
      title="¡Guardado!" message="El cálculo quedó guardado en tu finca." type="success" />
  </PageFrame>;
}
