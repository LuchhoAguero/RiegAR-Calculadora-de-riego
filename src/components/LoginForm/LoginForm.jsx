import React, { useContext, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import PasswordField from "../PasswordField/PasswordField.jsx";
import s from "../RegisterForm/RegisterForm.module.scss";
import { getAccountCapabilities, loginUser } from "../../services/apiService";

export default function LoginForm() {
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const destination = useLocation().state?.from;

  useEffect(() => {
    let current = true;
    getAccountCapabilities().then(capabilities => {
      if (current) setPasswordRecovery(capabilities?.passwordRecovery === true);
    }).catch(() => {});
    return () => { current = false; };
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(previous => ({ ...previous, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setIsLoading(true);
    setApiError(null);

    try {
      const data = await loginUser(formData);

      login(data.token);
      const pathname = destination?.pathname;
      const isInternal = typeof pathname === "string" && /^\/(?![\/\\])/.test(pathname);
      navigate(isInternal ? destination : "/dashboard", { replace: true });
    } catch (error) {
      setApiError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={s.formContainer}>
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
      <PasswordField id="password" label="Contraseña" name="password" value={formData.password}
        onChange={handleInputChange} autoComplete="current-password" />
      {passwordRecovery && <Link to="/recuperar-contrasena" className={s.secondaryLink}>Olvidé mi contraseña</Link>}
      {apiError && <p role="alert" className={s.errorText}>{apiError}</p>}
      <button type="submit" className={s.submitBtn} disabled={isLoading}>
        {isLoading ? "Ingresando…" : "Ingresar"}
      </button>
      <div className={s.formFooter}>
        <span className={s.secondaryText}>¿Todavía no tenés cuenta?</span>
        <Link to="/registro" className={s.secondaryLink}>Crear cuenta</Link>
      </div>
    </form>
  );
}
