import React from "react";
import { irrigationShare } from "../../utils/farmProfile.js";
import { formatFarmSurface } from "../../utils/farmSurface.js";
import s from "./Dashboard.module.scss";

const percent = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 2 });
const crops = ["Vid", "Olivo", "Frutales", "Hortalizas", "Cereales", "Pasturas"];
const irrigationSystems = ["Por surcos", "Por goteo", "Por aspersión", "Por microaspersión", "Por manto", "Sin riego"];


export default function FarmFields({ prefix, draft, onChange, nameInput }) {
  const nameId = prefix ? `${prefix}nombre-finca` : "nombreFinca";
  const areasHint = `${prefix}area-hint`;
  const cropList = `${prefix}cultivos`;
  const irrigationList = `${prefix}sistemas-riego`;
  const share = irrigationShare(draft.superficie_ha, draft.superficie_irrigada_ha);

  function field(name) {
    return { name, value: draft[name], onChange: event => onChange(name, event.target.value) };
  }

  return (
    <div className={s.formFields}>
      <fieldset className={s.fieldGroup}>
        <legend>Información general</legend>
        <div className={s.field}>
          <label htmlFor={nameId}>{prefix ? "Nombre de la Finca" : "Nombre de la Finca (*)"}</label>
          <input id={nameId} ref={nameInput} maxLength={255} aria-required="true" {...field("nombre_finca")} />
        </div>
        <div className={s.fieldRow}>
          <label className={s.field}>
            <span>Provincia</span>
            <input maxLength={120} {...field("provincia")} />
          </label>
          <label className={s.field}>
            <span>Departamento</span>
            <input maxLength={120} {...field("departamento")} />
          </label>
        </div>
        <label className={s.field}>
          <span>Localidad</span>
          <input maxLength={120} placeholder="Ej. Alto Verde" {...field("localidad_finca")} />
        </label>
      </fieldset>
      <fieldset className={s.fieldGroup}>
        <legend>Características agrícolas</legend>
        <div className={s.fieldRow}>
          <label className={s.field}>
            <span>Superficie total (ha)</span>
            <input inputMode="decimal" placeholder="Ej. 12,5" aria-describedby={areasHint} {...field("superficie_ha")} />
          </label>
          <label className={s.field}>
            <span>Superficie irrigada (ha)</span>
            <input inputMode="decimal" placeholder="Ej. 10" aria-describedby={areasHint} {...field("superficie_irrigada_ha")} />
          </label>
        </div>
        <small className={s.areaHint} id={areasHint}>Usá coma o punto con hasta tres decimales.</small>
        {share !== null && (
          <div className={s.irrigationShare}>
            <div><span>Proporción de superficie bajo riego</span><strong>{percent.format(share)}</strong></div>
            <meter min="0" max="1" value={share} aria-label="Proporción de superficie bajo riego" />
            <small>{formatFarmSurface(draft.superficie_irrigada_ha.trim().replace(",", "."), { allowZero: true })} bajo riego de {formatFarmSurface(draft.superficie_ha.trim().replace(",", "."))} totales.</small>
          </div>
        )}
        <div className={s.fieldRow}>
          <label className={s.field}>
            <span>Cultivo principal</span>
            <input list={cropList} maxLength={120} {...field("cultivo_principal")} />
          </label>
          <datalist id={cropList}>{crops.map(crop => <option key={crop} value={crop} />)}</datalist>
          <label className={s.field}>
            <span>Sistema de riego</span>
            <input list={irrigationList} maxLength={80} {...field("sistema_riego")} />
          </label>
          <datalist id={irrigationList}>{irrigationSystems.map(system => <option key={system} value={system} />)}</datalist>
        </div>
        <label className={s.field}>
          <span>Observaciones</span>
          <textarea rows={3} maxLength={1500} {...field("observaciones")} />
        </label>
      </fieldset>
    </div>
  );
}
