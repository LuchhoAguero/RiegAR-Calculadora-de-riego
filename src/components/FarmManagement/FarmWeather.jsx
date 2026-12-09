import React, { useEffect, useRef, useState } from "react";
import { getFarmResource, getFarmWeather, searchFarmLocalities, updateFarmResource } from "../../services/apiService.js";
import { farmLocation } from "../../utils/farmProfile.js";
import frame from "../PageFrame/PageFrame.module.scss";
import s from "./FarmManagement.module.scss";
import FarmWeatherForecast from "./FarmWeatherForecast.jsx";

const empty = { localidad: "", latitud: "", longitud: "" };
const fieldValues = location => Object.fromEntries(Object.keys(empty).map(key => [key, String(location[key] ?? "")]));
const localityLabel = place => [...new Set([place.nombre, place.departamento, place.provincia].filter(Boolean))].join(", ");
const compareProvince = new Intl.Collator("es-AR", { sensitivity: "base" }).compare;

function parseCoordinate(value) {
  const clean = value.trim().replace(/^−/, "-").replace(",", ".");
  if (!clean) return null;
  if (!/^[+-]?\d+(\.\d+)?$/.test(clean)) throw new Error("Ingresá coordenadas en grados decimales.");
  return Number(clean);
}

export default function FarmWeather({ fincaId }) {
  return <FarmWeatherPanel key={fincaId} fincaId={fincaId} />;
}

function FarmWeatherPanel({ fincaId }) {
  const [location, setLocation] = useState(null);
  const [fields, setFields] = useState(empty);
  const [name, setName] = useState("");
  const [province, setProvince] = useState("");
  const [department, setDepartment] = useState("");
  const [matches, setMatches] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [retry, setRetry] = useState(0);
  const [manualOpen, setManualOpen] = useState(false);
  const request = useRef(null);
  const resultsHeading = useRef(null);
  const forecastStatus = useRef(null);
  const coordinateToggle = useRef(null);
  const latitudeInput = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    getFarmResource(fincaId, "ubicacion", controller.signal).then(value => {
      if (controller.signal.aborted) return;
      setLocation(value);
      setFields(fieldValues(value));
      setManualOpen(value.estadoCoordenadas === "fuera_de_rango");
      setName(value.perfil?.localidad_finca ?? "");
      const profileProvince = value.perfil?.provincia;
      setProvince(value.provincias?.find(item => profileProvince
        ? compareProvince(profileProvince, item) === 0
        : value.localidad?.endsWith(`, ${item}`)) ?? "");
      setDepartment("");
    }).catch(reason => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [fincaId, retry]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (matches?.length > 1) resultsHeading.current?.focus();
  }, [matches]);

  const dirty = location && Object.keys(empty).some(key => fields[key] !== String(location[key] ?? ""));
  const invalidLocation = location?.estadoCoordenadas === "fuera_de_rango";
  const lat = Math.abs(Number(fields.latitud));
  const lon = Math.abs(Number(fields.longitud));
  const canFixSigns = invalidLocation && (Number(fields.latitud) > 0 || Number(fields.longitud) > 0)
    && lat >= 21 && lat <= 56 && lon >= 53 && lon <= 74;
  const forecast = report?.forecast;
  const coordinateForecast = forecast?.origenUbicacion === "coordenadas_consulta";
  const place = report?.place;
  const departments = location?.departamentosPorProvincia?.[province] ?? [];
  const profileLabel = location?.perfil ? farmLocation(location.perfil) : "";
  const usesProfileCenter = location?.estadoCoordenadas === "sin_coordenadas" && Boolean(location.centroLocalidad);
  const hasSavedCoordinates = location?.estadoCoordenadas === "valida";
  const saved = place && (usesProfileCenter ? location.centroLocalidad.id === place.id
    : hasSavedCoordinates && location.latitud === place.latitud && location.longitud === place.longitud);

  function changeSearch(setValue, value) {
    setValue(value);
    setMatches(null);
    setError("");
  }

  function changeFields(values) {
    setFields(current => ({ ...current, ...values }));
    setError("");
    setSaveMessage("");
  }

  async function consult(selectedPlace, { bySearch = false, point } = {}) {
    if (busy) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(bySearch ? "search" : "forecast");
    setError("");
    setSaveMessage("");
    setReport(null);
    setMatches(null);
    try {
      let target = selectedPlace;
      if (bySearch) {
        const data = await searchFarmLocalities(fincaId, name.trim(), province, department, controller.signal);
        if (controller.signal.aborted) return;
        if (data.localidades.length !== 1) {
          setMatches(data.localidades);
          return;
        }
        [target] = data.localidades;
        setBusy("forecast");
      }
      const query = point ?? (target ? { localidadId: target.id } : undefined);
      const forecast = location.proveedorHabilitado
        ? await getFarmWeather(fincaId, query, controller.signal)
        : { estado: "deshabilitado" };
      if (!controller.signal.aborted) {
        setReport({ place: target, forecast });
        requestAnimationFrame(() => forecastStatus.current?.focus());
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      if (!controller.signal.aborted) setBusy("");
    }
  }

  async function saveLocation(values, savePreview = false) {
    if (busy) return;
    setBusy(savePreview ? "save-preview" : "save");
    setError("");
    setSaveMessage("");
    try {
      const value = await updateFarmResource(fincaId, "ubicacion", values);
      setLocation(current => ({ ...current, ...value }));
      setFields(fieldValues(value));
      setManualOpen(false);
      if (!savePreview) {
        if (!report?.place) setReport(null);
        requestAnimationFrame(() => coordinateToggle.current?.focus());
      }
      setSaveMessage("Ubicación guardada en la finca.");
    } catch (failure) { setError(failure.message); }
    finally { setBusy(""); }
  }

  function saveManual() {
    if (!dirty) return;
    try {
      saveLocation({
        localidad: fields.localidad,
        latitud: parseCoordinate(fields.latitud),
        longitud: parseCoordinate(fields.longitud),
      });
    } catch (failure) { setError(failure.message); }
  }

  function submitCoordinates(event) {
    event.preventDefault();
    if (!location.proveedorHabilitado) {
      saveManual();
      return;
    }
    try {
      const latitud = parseCoordinate(fields.latitud);
      const longitud = parseCoordinate(fields.longitud);
      if (latitud === null || longitud === null) throw new Error("Ingresá la latitud y la longitud.");
      consult(null, { point: { latitud, longitud } });
    } catch (failure) { setError(failure.message); }
  }

  function toggleCoordinates() {
    setManualOpen(!manualOpen);
    if (!manualOpen) requestAnimationFrame(() => latitudeInput.current?.focus());
  }

  function searchForecast(event) {
    event.preventDefault();
    if (name.trim().length < 3) {
      setError("Ingresá al menos tres caracteres del nombre de la localidad.");
      return;
    }
    consult(null, { bySearch: true });
  }

  const savePreview = place && !saved && (dirty
    ? <p className={s.help}>Guardá o descartá la edición de coordenadas para guardar esta localidad.</p>
    : <button className={frame.secondary} type="button" disabled={Boolean(busy)}
    onClick={() => {
      const label = localityLabel(place);
      saveLocation({ localidad: label.length <= 120 ? label : place.nombre, latitud: place.latitud, longitud: place.longitud }, true);
    }}>{busy === "save-preview" ? "Guardando…" : "Guardar como ubicación de la finca"}</button>);

  return <section className={frame.card} aria-labelledby="clima-finca">
    <h2 id="clima-finca" tabIndex={-1}>Clima</h2>
    {error && <p role="alert" className={s.error}>{error}</p>}
    {!location ? (error
      ? <button type="button" className={frame.secondary} onClick={() => setRetry(value => value + 1)}>Reintentar</button>
      : <p role="status">Cargando ubicación de la finca…</p>) : <>
      <div className={s.wateringFilters}>
        <form className={s.localitySearch} onSubmit={searchForecast}>
          <label className={s.filter}>Localidad
            <input type="search" value={name} placeholder="Ej. Montecaseros" minLength={3} maxLength={120} required
              disabled={Boolean(busy)} onChange={event => changeSearch(setName, event.target.value)} />
          </label>
          <label className={s.filter}>Provincia
            <select value={province} disabled={Boolean(busy)} required onChange={event => {
              changeSearch(setProvince, event.target.value);
              setDepartment("");
            }}>
              <option value="" disabled>Elegí una provincia</option>
              {location.provincias?.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className={s.filter}>Departamento (opcional)
            <select value={department} disabled={Boolean(busy) || !departments.length}
              onChange={event => changeSearch(setDepartment, event.target.value)}>
              <option value="">Todos los departamentos</option>
              {departments.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <button className={frame.primary} type="submit" disabled={Boolean(busy)}>
            {location.proveedorHabilitado ? "Consultar pronóstico" : "Buscar localidad"}
          </button>
        </form>
        <div className={s.weatherSearchFooter}>
          <p className={s.help}>El pronóstico usa el centro de la localidad elegida.</p>
          <button type="button" ref={coordinateToggle} className={frame.secondary} aria-expanded={manualOpen}
            aria-controls="coordenadas-clima" onClick={toggleCoordinates} disabled={Boolean(busy)}>
            {manualOpen ? "Ocultar coordenadas" : "Usar coordenadas"}
          </button>
        </div>
        {matches?.length === 0 && <p role="status" className={s.help}>
          {department ? `No encontramos esa localidad en ${department}, ${province}. Revisá el nombre o probá con todos los departamentos.`
            : `No encontramos esa localidad en ${province}. Revisá el nombre o seleccioná otra provincia.`}
        </p>}
        {matches?.length > 1 && <>
          <h3 className={s.weatherResultTitle} tabIndex={-1} ref={resultsHeading}>Elegí la localidad</h3>
          <ul className={s.localityResults}>{matches.map(item => <li key={item.id}>
            <button className={frame.secondary} type="button" disabled={Boolean(busy)} onClick={() => consult(item)}>
              <strong>{item.nombre}</strong>
              <small>{[item.departamento, item.provincia].filter(Boolean).join(" · ")}</small>
            </button>
          </li>)}</ul>
        </>}
        <div id="coordenadas-clima" hidden={!manualOpen} className={s.weatherCoordinatePanel}>
          <h3>Coordenadas</h3>
          <form onSubmit={submitCoordinates}>
            <p className={s.help}>Ingresá la latitud sur y la longitud oeste con signo menos.</p>
            <div className={s.filterFields}>
              {Object.entries({ latitud: "Latitud sur", longitud: "Longitud oeste", localidad: "Nombre de referencia (opcional)" }).map(([key, label]) =>
                <label key={key}>{label}<input value={fields[key]} onChange={event => changeFields({ [key]: event.target.value })}
                  ref={key === "latitud" ? latitudeInput : undefined}
                  disabled={Boolean(busy)} maxLength={key === "localidad" ? 120 : 16} inputMode={key === "localidad" ? "text" : "decimal"} /></label>)}
            </div>
            <div className={s.actions}>
              {location.proveedorHabilitado && <button className={frame.primary} type="submit" disabled={Boolean(busy)}>Consultar por coordenadas</button>}
              {canFixSigns && <button className={frame.secondary} type="button" disabled={Boolean(busy)}
                onClick={() => changeFields({ latitud: String(-lat), longitud: String(-lon) })}>Corregir signos a sur y oeste</button>}
              {dirty && <>
                <button className={location.proveedorHabilitado ? frame.secondary : frame.primary}
                  type={location.proveedorHabilitado ? "button" : "submit"} onClick={location.proveedorHabilitado ? saveManual : undefined}
                  disabled={Boolean(busy)}>{busy === "save" ? "Guardando…" : "Guardar ubicación"}</button>
                <button className={frame.secondary} type="button" disabled={Boolean(busy)} onClick={() => changeFields(fieldValues(location))}>Descartar cambios</button>
              </>}
            </div>
          </form>
        </div>
      </div>
      <div className={s.weatherStatus} tabIndex={-1} ref={forecastStatus}>
        {busy === "search" && <p role="status">Buscando la localidad…</p>}
        {busy === "forecast" && <p role="status">Consultando el pronóstico en Open-Meteo…</p>}
        {place && forecast.estado !== "disponible" && <div className={s.weatherBar}>
          <h3>{localityLabel(place)}</h3>
          {savePreview}
        </div>}
        {!location.proveedorHabilitado && <p>El pronóstico no está habilitado en este entorno.</p>}
        {forecast?.estado === "no_disponible" && <p role="status">Open-Meteo no respondió. Volvé a consultar en unos minutos.</p>}
        {["ubicacion_invalida", "sin_ubicacion"].includes(forecast?.estado) &&
          <p role="status">Guardá una ubicación válida para consultar el pronóstico de la finca.</p>}
        {forecast?.estado === "disponible" && <FarmWeatherForecast forecast={forecast}
          title={place ? localityLabel(place) : forecast.localidad || (coordinateForecast ? "Pronóstico por coordenadas" : "Pronóstico de la finca")}
          localityPreview={Boolean(place)} saveAction={savePreview} saved={saved} />}
        {saveMessage && <p role="status" className={s.success}>{saveMessage}</p>}
      </div>
      <div className={s.weatherSaved}>
        <div className={s.weatherBar}>
          <div>
            <h3>Ubicación de la finca</h3>
            <p className={s.help}>{profileLabel || location.localidad || (hasSavedCoordinates ? "Coordenadas guardadas" : "Sin ubicación guardada")}</p>
            {usesProfileCenter && <p className={s.help}>El pronóstico usa el centro de {location.centroLocalidad.nombre}.</p>}
            {hasSavedCoordinates && profileLabel && <p className={s.help}>
              {location.localidad && location.localidad !== profileLabel
                ? `Pronóstico configurado para ${location.localidad}.`
                : "El pronóstico usa las coordenadas guardadas."}
            </p>}
            {location.estadoCoordenadas === "sin_coordenadas" && !location.centroLocalidad && profileLabel && <p className={s.help}>
              {location.perfil?.localidad_finca && location.perfil?.provincia
                ? "No encontramos una coincidencia única. Revisá los datos en Editar finca o ingresá las coordenadas."
                : "Completá la localidad y la provincia en Editar finca para consultar su pronóstico."}
            </p>}
          </div>
          {(hasSavedCoordinates || usesProfileCenter) && location.proveedorHabilitado &&
            <button className={frame.secondary} type="button" disabled={Boolean(busy) || dirty} onClick={() => consult(null)}>
              Consultar pronóstico de la finca
            </button>}
        </div>
        {invalidLocation && !dirty && <p role="alert" className={s.error}>Corregí las coordenadas guardadas para usar el pronóstico de la finca.</p>}
      </div>
    </>}
  </section>;
}
