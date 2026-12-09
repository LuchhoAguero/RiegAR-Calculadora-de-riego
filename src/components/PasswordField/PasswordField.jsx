import React, { useState } from "react";
import s from "./PasswordField.module.scss";

export default function PasswordField({ id, label, ...input }) {
  const [visible, setVisible] = useState(false);
  return <div className={s.field}>
    <label htmlFor={id}>{label}</label>
    <div className={s.control}>
      <input {...input} id={id} type={visible ? "text" : "password"} spellCheck={false} required />
      <button type="button" aria-controls={id} aria-label={`${visible ? "Ocultar" : "Mostrar"} ${label.toLowerCase()}`}
        onClick={() => setVisible(value => !value)}>{visible ? "Ocultar" : "Mostrar"}</button>
    </div>
  </div>;
}
