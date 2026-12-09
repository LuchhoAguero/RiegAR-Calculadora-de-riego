import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FiKey } from "react-icons/fi";
import { requestPasswordReset, resetPassword } from "../services/apiService.js";
import PasswordField from "../components/PasswordField/PasswordField.jsx";
import { newPasswordError, PASSWORD_HINT } from "../utils/passwordPolicy.js";
import PageFrame from "../components/PageFrame/PageFrame.jsx";
import s from "../components/RegisterForm/RegisterForm.module.scss";

export default function PasswordRecoveryPage({ reset = false }) {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const validLink = !reset || (token !== null && /^[a-f0-9]{64}$/.test(token));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (reset && password !== repeat) {
      setError("Las contraseñas tienen que coincidir.");
      return;
    }
    const passwordError = reset && newPasswordError(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    setBusy(true);
    try {
      const result = reset ? await resetPassword(token, password) : await requestPasswordReset(email);
      setMessage(result.message);
      setPassword("");
      setRepeat("");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <PageFrame title={reset ? "Elegí una contraseña nueva" : "Recuperá tu contraseña"}
    description={reset ? undefined : "Ingresá el correo de tu cuenta para recibir un enlace de recuperación."} icon={FiKey} focused>
    <div className={s.formContainer}>
      {message ? <>
        <p className={s.successText} role="status">{message}</p>
        {!reset && <>
          <p className={s.secondaryText}>El enlace vence en 30 minutos. Revisá también el correo no deseado.</p>
          <button type="button" className={s.textButton} onClick={() => setMessage("")}>Volver a pedir el enlace</button>
        </>}
      </> : validLink ? <form onSubmit={submit}>
        {reset ? <>
          <PasswordField id="new-password" label="Nueva contraseña" autoComplete="new-password" aria-describedby="reset-password-hint"
            value={password} onChange={(event) => setPassword(event.target.value)} />
          <p id="reset-password-hint" className={s.passwordHint}>{PASSWORD_HINT}</p>
          <PasswordField id="repeat-password" label="Repetí la contraseña" autoComplete="new-password"
            value={repeat} onChange={(event) => setRepeat(event.target.value)} />
        </> : <>
          <div className={s.field}>
            <label htmlFor="recovery-email">Correo electrónico</label>
            <input id="recovery-email" type="email" autoComplete="email" value={email} maxLength={254}
              onChange={(event) => setEmail(event.target.value)} required />
          </div>
        </>}
        {error && <p className={s.errorText} role="alert">{error}</p>}
        <button type="submit" className={s.submitBtn} disabled={busy}>
          {reset ? (busy ? "Guardando…" : "Guardar contraseña") : (busy ? "Enviando…" : "Enviar enlace")}
        </button>
      </form> : <p className={s.errorText} role="alert">Este enlace está incompleto. Podés pedir uno nuevo.</p>}
      {reset && !message && <Link className={s.secondaryLink} to="/recuperar-contrasena" replace>Pedir otro enlace</Link>}
      <Link className={s.secondaryLink} to="/login" replace>{reset && message ? "Iniciar sesión" : "Volver al inicio de sesión"}</Link>
    </div>
  </PageFrame>;
}
