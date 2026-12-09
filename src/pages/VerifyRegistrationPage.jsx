import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FiMail } from "react-icons/fi";
import { verifyRegistrationEmail } from "../services/apiService.js";
import PasswordField from "../components/PasswordField/PasswordField.jsx";
import PageFrame from "../components/PageFrame/PageFrame.jsx";
import s from "../components/RegisterForm/RegisterForm.module.scss";

export default function VerifyRegistrationPage() {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const validToken = typeof token === "string" && /^[a-f0-9]{64}$/.test(token);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);

  async function confirm(event) {
    event.preventDefault();
    if (busy || !validToken) return;
    setBusy(true);
    setError("");
    try {
      await verifyRegistrationEmail(token, password);
      setVerified(true);
      setPassword("");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <PageFrame title="Confirmá tu correo" icon={FiMail} focused>
    <div className={s.formContainer}>
      {verified ? <>
        <p className={s.successText} role="status">Confirmaste tu correo. Ya podés iniciar sesión.</p>
        <Link className={s.secondaryLink} to="/login" replace>Iniciar sesión</Link>
      </> : <>
        {validToken ? <form onSubmit={confirm}>
          <PasswordField id="verify-registration-password" label="Contraseña que elegiste al registrarte"
            autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          {error && <p className={s.errorText} role="alert">{error}</p>}
          <button type="submit" className={s.submitBtn} disabled={busy}>
            {busy ? "Confirmando…" : "Confirmar correo"}
          </button>
        </form> : <p className={s.errorText} role="alert">Este enlace está incompleto. Podés pedir uno nuevo desde el registro.</p>}
        <Link className={s.secondaryLink} to="/registro" replace>Volver al registro</Link>
      </>}
    </div>
  </PageFrame>;
}
