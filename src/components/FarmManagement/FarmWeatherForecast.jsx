import React from "react";
import {
  LuArrowUpRight, LuCalendarDays, LuCloud, LuCloudDrizzle, LuCloudFog, LuCloudHail, LuCloudLightning,
  LuCloudMoon, LuCloudRain, LuCloudSun, LuDroplets, LuMapPin, LuMoon, LuSnowflake, LuSun, LuTriangleAlert, LuWind,
} from "react-icons/lu";
import { measurement } from "../../utils/farmManagement.js";
import { DateTime } from "./FarmManagement.jsx";
import s from "./FarmWeatherForecast.module.scss";

const conditions = new Map([
  [[0], { label: "Despejado", icon: LuSun, nightIcon: LuMoon, tone: "clear" }],
  [[1], { label: "Mayormente despejado", icon: LuCloudSun, nightIcon: LuCloudMoon, tone: "clear" }],
  [[2], { label: "Parcialmente nublado", icon: LuCloudSun, nightIcon: LuCloudMoon, tone: "cloudy" }],
  [[3], { label: "Nublado", icon: LuCloud, tone: "cloudy" }],
  [[45, 48], { label: "Niebla", icon: LuCloudFog, tone: "cloudy" }],
  [[51, 53, 55], { label: "Llovizna", icon: LuCloudDrizzle, tone: "rain" }],
  [[56, 57], { label: "Llovizna helada", icon: LuCloudDrizzle, tone: "rain" }],
  [[61, 63, 65], { label: "Lluvia", icon: LuCloudRain, tone: "rain" }],
  [[66, 67], { label: "Lluvia helada", icon: LuCloudRain, tone: "rain" }],
  [[71, 73, 75, 77, 85, 86], { label: "Nieve", icon: LuSnowflake, tone: "cloudy" }],
  [[80, 81, 82], { label: "Chaparrones", icon: LuCloudRain, tone: "rain" }],
  [[95, 97], { label: "Tormentas", icon: LuCloudLightning, tone: "rain" }],
  [[96, 99], { label: "Tormentas con granizo", icon: LuCloudHail, tone: "rain" }],
].flatMap(([codes, condition]) => codes.map(code => [code, condition])));
const weekday = new Intl.DateTimeFormat("es-AR", { weekday: "long", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "UTC" });
const measured = (value, unit) => Number.isFinite(value) ? `${measurement.format(value)} ${unit}` : "Sin datos";

function ForecastDay({ day, today, low, high }) {
  const condition = conditions.get(day.codigoTiempo);
  const Icon = condition?.icon;
  const date = new Date(day.fecha + "T00:00:00Z");
  const hasRange = Number.isFinite(day.minima) && Number.isFinite(day.maxima);
  const span = high - low;
  return <li className={s.day} data-today={today || undefined}>
    <h5><time dateTime={day.fecha}><strong>{today ? "Hoy" : weekday.format(date)}</strong><span>{shortDate.format(date)}</span></time></h5>
    <div className={s.dayCondition} data-tone={condition?.tone}>
      {Icon && <Icon aria-hidden="true" />}
      <span>{condition?.label ?? "Condición sin datos"}</span>
    </div>
    <div className={s.dayTemperature}>
      <div><span>Mín.</span><strong>{measured(day.minima, "°C")}</strong></div>
      <div><span>Máx.</span><strong>{measured(day.maxima, "°C")}</strong></div>
    </div>
    <div className={s.range} aria-hidden="true">
      {hasRange && <span style={{ left: span > 0 ? `${(day.minima - low) * 100 / span}%` : "50%",
        width: span > 0 ? `${(day.maxima - day.minima) * 100 / span}%` : "0%" }} />}
    </div>
    <dl className={s.dayDetails}>
      <div className={s.rainChance}><dt>Prob. de lluvia</dt><dd>{measured(day.probabilidad, "%")}</dd></div>
      <div><dt>Lluvia</dt><dd>{measured(day.lluvia, "mm")}</dd></div>
      <div><dt>ET₀</dt><dd>{measured(day.et0, "mm")}</dd></div>
    </dl>
  </li>;
}

export default function FarmWeatherForecast({ forecast, title, localityPreview, saveAction, saved }) {
  const { actual, dias } = forecast;
  const condition = conditions.get(actual.codigoTiempo);
  const locationLabel = {
    centro_localidad: "Centro de la localidad",
    coordenadas_consulta: "Coordenadas ingresadas",
  }[forecast.origenUbicacion] ?? (localityPreview ? "Centro de la localidad" : "Ubicación de la finca");
  const night = actual.esDeDia === false;
  const HeroIcon = (night && condition?.nightIcon) || condition?.icon;
  const today = dias.find(day => day.fecha === actual.fecha);
  const values = dias.flatMap(day => [day.minima, day.maxima]).filter(Number.isFinite);
  const low = Math.min(...values), high = Math.max(...values);
  const rainDays = dias.filter(day => Number.isFinite(day.probabilidad) && day.probabilidad >= 60).length;
  const current = [
    ["Humedad", measured(actual.humedad, "%"), LuDroplets],
    ["Viento", measured(actual.viento, "km/h"), LuWind, Number.isFinite(actual.direccionViento) ? measurement.format(actual.direccionViento) + "°" : ""],
    ["Precipitación actual", measured(actual.precipitacion, "mm"), LuCloudRain],
    ["Lluvia últimos 2 días", measured(forecast.precipitacionRecienteMm, "mm"), LuCalendarDays],
  ];
  const alerts = [
    dias.some(day => Number.isFinite(day.minima) && day.minima <= 0) && "Se esperan mínimas de 0 °C o menos.",
    dias.some(day => Number.isFinite(day.maxima) && day.maxima >= 35) && "Se esperan máximas de 35 °C o más.",
    rainDays > 0 && `${rainDays === 1 ? "Un día tiene" : `${rainDays} días tienen`} una probabilidad de lluvia del 60 % o más.`,
    Number.isFinite(actual.viento) && actual.viento >= 40 && "Viento actual de 40 km/h o más.",
  ].filter(Boolean);

  return <section className={s.forecast} aria-labelledby="pronostico-finca">
    <div className={s.hero} data-tone={night ? "night" : condition?.tone}>
      <div className={s.heroHeader}>
        <div>
          <p className={s.location}><LuMapPin aria-hidden="true" />
            {locationLabel}
          </p>
          <h3 id="pronostico-finca">{title}</h3>
        </div>
        {saveAction}
        {localityPreview && saved && <span className={s.saved}>Ubicación guardada</span>}
      </div>
      <div className={s.heroCurrent}>
        <div>
          <p className={s.currentLabel}>Tiempo actual</p>
          <div className={s.temperature} data-missing={!Number.isFinite(actual.temperatura) || undefined}>
            {Number.isFinite(actual.temperatura) ? <>{measurement.format(actual.temperatura)}<span>°C</span></> : "Sin datos"}
          </div>
          <p className={s.currentCondition}>{condition?.label ?? "Condición sin datos"}</p>
          {today && <p className={s.todayRange}>
            <span>Mín. <strong>{measured(today.minima, "°C")}</strong></span>
            <span>Máx. <strong>{measured(today.maxima, "°C")}</strong></span>
          </p>}
        </div>
        {HeroIcon && <div className={s.heroIcon} aria-hidden="true"><HeroIcon /></div>}
      </div>
    </div>
    <dl className={s.metrics}>
      {current.map(([label, value, Icon, note]) => <div key={label}>
        <dt><span className={s.metricIcon} aria-hidden="true"><Icon /></span>{label}</dt>
        <dd>{value}{note && <small> · {note}</small>}</dd>
      </div>)}
    </dl>
    {alerts.length > 0 && <div className={s.alerts}>
      <LuTriangleAlert aria-hidden="true" />
      <div><h4>Avisos del pronóstico</h4><ul>{alerts.map(alert => <li key={alert}>{alert}</li>)}</ul></div>
    </div>}
    {dias.length > 0 && <div className={s.outlook}>
      <div className={s.outlookHeading}>
        <h4>Pronóstico de {dias.length} {dias.length === 1 ? "día" : "días"}</h4>
        <p>ET₀ · Evapotranspiración de referencia</p>
      </div>
      <ul className={s.days}>
        {dias.map(day => <ForecastDay key={day.fecha} day={day} today={day.fecha === actual.fecha} low={low} high={high} />)}
      </ul>
    </div>}
    <div className={s.source}>
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo <LuArrowUpRight aria-hidden="true" /></a>
      <span>Actualizado <DateTime value={forecast.actualizadoEn} /></span>
      {forecast.puntoConsultado && <span>Punto consultado ({forecast.puntoConsultado.latitud}, {forecast.puntoConsultado.longitud})</span>}
    </div>
  </section>;
}
