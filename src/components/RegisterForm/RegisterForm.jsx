// src/components/RegisterForm/RegisterForm.jsx

import React, { useState } from "react";
import { Link } from "react-router-dom";
import PasswordField from "../PasswordField/PasswordField.jsx";
import s from "./RegisterForm.module.scss";
import { registerUser } from "../../services/apiService";
import { newPasswordError, PASSWORD_HINT } from "../../utils/passwordPolicy.js";
export default function RegisterForm() {
  const [formData, setFormData] = useState({
    nombre: "",
    email: "",
    password: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(previous => ({ ...previous, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    const passwordError = newPasswordError(formData.password);
    if (passwordError) {
      setApiError(passwordError);
      setSuccessMessage(null);
      return;
    }
    setIsLoading(true);
    setApiError(null);
    setSuccessMessage(null);

    try {
      const data = await registerUser(formData);
      setSuccessMessage(data.verificationRequired
        ? `${data.message} Revisá también la carpeta de correo no deseado.`
        : data.message);
      setFormData({ nombre: "", email: "", password: "" });
    } catch (error) {
      setApiError(error.message);
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <form onSubmit={handleSubmit} className={s.formContainer}>
      <div className={s.field}>
        <label htmlFor="nombre">Nombre</label>
        <input
          type="text"
          id="nombre"
          name="nombre"
          value={formData.nombre}
          onChange={handleInputChange}
          autoComplete="name"
          required
        />
      </div>
      <div className={s.field}>
        <label htmlFor="email">Email</label>
        <input
          type="email"
          id="email"
          name="email"
          value={formData.email}
          onChange={handleInputChange}
          autoComplete="email"
          required
        />
      </div>
      <PasswordField id="password" label="Contraseña" name="password" value={formData.password} aria-describedby="register-password-hint"
        onChange={handleInputChange} autoComplete="new-password" />
      <p id="register-password-hint" className={s.passwordHint}>{PASSWORD_HINT}</p>
      {apiError && <p role="alert" className={s.errorText}>{apiError}</p>}
      {successMessage && <p role="status" className={s.successText}>{successMessage}</p>}
      <button type="submit" className={s.submitBtn} disabled={isLoading}>
        {isLoading ? "Registrando…" : "Registrarse"}
      </button>

      <div className={s.formFooter}>
        <span className={s.secondaryText}>¿Ya tenés cuenta?</span>
        <Link to="/login" className={s.secondaryLink}>Iniciar sesión</Link>
      </div>
    </form>
  );
}
