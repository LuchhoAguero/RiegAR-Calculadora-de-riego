import React from "react";
import { fieldId, parseNumber } from "../../utils/irrigationV2Form.js";
import s from "./SimulationWizard.module.scss";

export function focusVisible(element) {
  if (!element) return;
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
}

export default function IrrigationField({ field, raw, resolution, error, onChange, onBlur, onResolve }) {
  const id = fieldId(field.path);
  const parsed = field.type === "number" ? parseNumber(raw, { integer: field.integer, resolution }) : null;
  const ambiguous = parsed?.status === "ambiguous";
  const unit = field.unit === "adimensional" ? null : field.unit;
  const help = field.help;
  return <div className={s.field}>
    <label htmlFor={id}>{field.label} {field.optional ? <small>Opcional</small> : <span aria-hidden="true">*</span>}</label>
    <div className={s.inputWrap}>
      <input id={id} name={field.path} type="text" value={raw} onChange={event => onChange(event.target.value)} onBlur={onBlur}
        inputMode={field.type === "number" ? field.integer ? "numeric" : "decimal" : "text"}
        autoComplete="off" spellCheck={false} aria-required={!field.optional} aria-invalid={Boolean(error || ambiguous)}
        aria-describedby={[unit && `${id}-unit`, help && `${id}-help`, error && `${id}-error`, ambiguous && `${id}-ambiguity`].filter(Boolean).join(" ") || undefined} />
      {unit && <span className={s.inputUnit} id={`${id}-unit`}>{unit}</span>}
    </div>
    {help && <p id={`${id}-help`} className={s.hint}>{help}</p>}
    {ambiguous && <div className={s.ambiguity} id={`${id}-ambiguity`} role="group" aria-label={`Aclarar ${field.label}`}>
      <p><strong>¿Qué número querés ingresar?</strong> {parsed.message}</p>
      <button type="button" onClick={() => onResolve("decimal")}>Usar como decimal: {parsed.choices.decimal.replace(".", ",")} {field.unit}</button>
      <button type="button" onClick={() => onResolve("integer")}>Usar como entero: {parsed.choices.integer} {field.unit}</button>
      <button type="button" onClick={() => focusVisible(document.getElementById(id))}>Editar el número</button>
    </div>}
    {resolution?.raw === raw && parsed?.status === "valid" && <p className={s.hint} role="status">Se usará {parsed.text.replace(".", ",")} {field.unit}.</p>}
    {error && <p id={`${id}-error`} className={s.fieldError}>{error}</p>}
  </div>;
}
