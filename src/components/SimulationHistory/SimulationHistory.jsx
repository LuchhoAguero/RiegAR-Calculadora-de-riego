import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { FaSyncAlt } from "react-icons/fa";
import { ApiError, getIrrigationSimulationHistory } from "../../services/apiService.js";
import { HISTORY_LIMIT, appendHistory, readErrorMessage, validateHistoryPage } from "../../utils/irrigationHistory.js";
import RecentSimulationTable from "./RecentSimulationTable.jsx";
import s from "./SimulationHistory.module.scss";

const restartRequired = error => ["INVALID_PAGINATION", "REPEATED_HISTORY_CURSOR"].includes(error?.code);

export default function SimulationHistory({ fincaId, sessionToken, title = "Riegos" }) {
  const [view, setView] = useState({ items: [], pagination: null, index: 0, busy: true, error: null });
  const active = useRef(false), inFlight = useRef(false), sequence = useRef(0), trail = useRef([]);
  const lastAttempt = useRef({ index: 0, cursor: undefined });
  const root = useRef(null), pendingFocus = useRef(null), errorText = useRef(null);
  const heading = useRef(null), location = useLocation();
  const load = async (index = 0, cursor) => {
    if (inFlight.current || !active.current || localStorage.getItem("token") !== sessionToken) return;
    inFlight.current = true;
    lastAttempt.current = { index, cursor };
    const trigger = root.current?.contains(document.activeElement) && document.activeElement.tagName === "BUTTON" ? document.activeElement : null;
    const request = ++sequence.current;
    const current = () => active.current && sequence.current === request && localStorage.getItem("token") === sessionToken;
    setView(previous => ({ ...previous, busy: true, error: null }));
    try {
      const page = await getIrrigationSimulationHistory(fincaId, { limit: HISTORY_LIMIT, ...(cursor === undefined ? {} : { cursor }) });
      if (!current()) return;
      validateHistoryPage(page, fincaId);
      const prefix = trail.current.slice(0, index);
      const next = page.pagination.nextCursor;
      if (page.pagination.hasMore && (next === cursor || prefix.some(entry => entry.cursor === next))) {
        throw new ApiError("El historial no avanzó. Volvé a la primera página para continuar.", { code: "REPEATED_HISTORY_CURSOR" });
      }
      const seen = new Set(prefix.flatMap(entry => entry.ids));
      const items = appendHistory([], page.items).filter(item => !seen.has(item.simulation.id));
      trail.current = [...prefix, { cursor, ids: items.map(item => item.simulation.id) }];
      if (trigger) pendingFocus.current = { trigger };
      setView({ items, pagination: page.pagination, index, busy: false, error: null });
    } catch (error) {
      if (current()) {
        const accessLost = error.status === 403 || error.status === 404;
        if (accessLost) {
          trail.current = [];
          lastAttempt.current = { index: 0, cursor: undefined };
        }
        if (trigger) pendingFocus.current = { trigger, error: true };
        setView(previous => ({ ...previous, ...(accessLost ? { items: [], pagination: null, index: 0 } : {}), busy: false, error }));
      }
    }
    finally { if (sequence.current === request) inFlight.current = false; }
  };
  useEffect(() => {
    active.current = true; trail.current = []; load();
    return () => { active.current = false; sequence.current++; inFlight.current = false; };
  }, [fincaId, sessionToken]);
  useEffect(() => {
    if (location.hash === "#historial-simulaciones") { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: "start" }); }
  }, [location.hash]);
  useEffect(() => {
    if (view.busy || !pendingFocus.current) return;
    const intent = pendingFocus.current; pendingFocus.current = null;
    if (document.activeElement !== document.body && document.activeElement !== intent.trigger) return;
    const target = intent.error ? errorText.current : heading.current;
    target?.focus({ preventScroll: true }); target?.scrollIntoView({ block: "center" });
  }, [view.busy, view.items, view.error]);

  return <section className={s.history} aria-labelledby="historial-simulaciones" aria-busy={view.busy} ref={root}>
    <div className={s.head}>
      <h2 id="historial-simulaciones" tabIndex={-1} ref={heading}>{title}</h2>
      <button className={s.secondary} type="button" disabled={view.busy} onClick={() => load()}><FaSyncAlt aria-hidden="true" /> Actualizar historial</button>
    </div>
    {view.error && <p role="alert" tabIndex={-1} ref={errorText} className={s.error}>{readErrorMessage(view.error)}{view.items.length > 0 && " Se conserva el listado mostrado."}</p>}
    {view.busy && <p role="status" className={s.loading}>Cargando simulaciones guardadas...</p>}
    {!view.busy && !view.error && view.pagination && !view.items.length && <p role="status" className={s.neutral}>{view.index === 0 ? "Todavía no hay simulaciones de riego guardadas para esta finca." : "No hay simulaciones nuevas para mostrar en esta página."}</p>}
    {view.items.length > 0 && <RecentSimulationTable items={view.items} labelledBy="historial-simulaciones" history />}
    {view.error && (restartRequired(view.error)
      ? <button className={s.secondary} type="button" onClick={() => load()}>Volver a la primera página</button>
      : <button className={s.secondary} type="button" onClick={() => load(lastAttempt.current.index, lastAttempt.current.cursor)}>Volver a consultar historial</button>)}
    {!view.error && view.pagination && (view.index > 0 || view.pagination.hasMore) &&
      <nav className={s.pagination} aria-label="Paginación del historial">
        <button className={s.secondary} type="button" disabled={view.busy || view.index === 0} onClick={() => load(view.index - 1, trail.current[view.index - 1].cursor)}>Página anterior</button>
        <span role="status">Página {view.index + 1}</span>
        <button className={s.primary} type="button" disabled={view.busy || !view.pagination.hasMore} onClick={() => load(view.index + 1, view.pagination.nextCursor)}>Página siguiente</button>
      </nav>}
  </section>;
}
