import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AuthContext } from "./AuthContext.jsx";
import { isTokenCurrent, sessionOwnerId } from "./session.js";
import { createFarmWatering, createIrrigationSimulation, getIrrigationCreationCapability, isValidResourceId } from "../services/apiService.js";
import { realSimulationPreparation } from "../utils/irrigationAvailability.js";
import { listFieldData, setFieldSyncResult } from "../utils/fieldStorage.js";
import { FIELD_ACCESS_CHANGED, FIELD_ACCESS_KEY, readFieldAccess } from "../utils/fieldAccess.js";
import { submissionError, verifiedFieldCreation } from "../utils/irrigationSubmission.js";

export const FieldModeContext = createContext(null);

function AccountFieldMode({ children, ownerId, token, accessUntil }) {
  const [data, setData] = useState(null);
  const [storageError, setStorageError] = useState("");
  const [syncStatus, setSyncStatus] = useState({ busy: false, message: "", syncedCount: 0 });
  const mounted = useRef(false);
  const syncing = useRef(false);
  const syncRequested = useRef(false);
  const reloadId = useRef(0);

  const reload = useCallback(async () => {
    const sequence = ++reloadId.current;
    try {
      const next = await listFieldData(ownerId);
      if (mounted.current && sequence === reloadId.current) {
        setData(next);
        setStorageError("");
      }
    } catch {
      if (mounted.current && sequence === reloadId.current) setStorageError("No pudimos abrir el almacenamiento de este celular.");
    }
  }, [ownerId]);

  const sync = useCallback(async function synchronize() {
    const token = localStorage.getItem("token");
    if (sessionOwnerId(token) !== ownerId) return;
    const current = () => mounted.current && isTokenCurrent(token) && localStorage.getItem("token") === token;
    if (!navigator.onLine || !current()) return;
    if (syncing.current) {
      syncRequested.current = true;
      return;
    }
    syncing.current = true;
    syncRequested.current = false;
    let started = false;
    let message = "";
    let syncedCount = 0;
    try {
      const { records } = await listFieldData(ownerId);
      const pending = records.filter(record => record.status === "queued").reverse();
      if (!pending.length || !current()) return;
      started = true;
      setSyncStatus({ busy: true, message: "", syncedCount: 0 });
      for (const record of pending) {
        if (!current() || !navigator.onLine) break;
        try {
          if (record.kind === "watering") {
            const watering = await createFarmWatering(record.farmId, record.payload, token);
            if (!current()) break;
            if (!isValidResourceId(watering?.id) || String(watering.fincaId) !== record.farmId || watering.registroId !== record.id) {
              message = "No pudimos confirmar el riego. El registro sigue pendiente.";
              break;
            }
            const saved = await setFieldSyncResult(ownerId, record.id, { status: "synced", wateringId: watering.id });
            if (saved) syncedCount++;
            continue;
          }
          const permit = await getIrrigationCreationCapability(token);
          if (!current()) break;
          const snapshot = await createIrrigationSimulation(record.farmId, record.payload, permit, {
            fieldRecordId: record.id, irrigatedAt: record.irrigatedAt,
          });
          if (!current()) break;
          if (!verifiedFieldCreation(snapshot, record)) {
            message = "No pudimos confirmar el resultado. El registro sigue pendiente.";
            break;
          }
          const saved = await setFieldSyncResult(ownerId, record.id, { status: "synced", simulationId: snapshot.simulation.id });
          if (saved) syncedCount++;
        } catch (error) {
          if (!current()) break;
          const wateringRecord = record.kind === "watering";
          const rejected = wateringRecord && error.status === 400 && error.code === "INVALID_FARM_MANAGEMENT_INPUT"
            ? { status: "rejected", message: error.message } : submissionError(error);
          if (rejected.status === "rejected") {
            await setFieldSyncResult(ownerId, record.id, { status: "rejected", error: rejected.message, fields: rejected.fields });
          } else if ((error.status === 404 && (!wateringRecord || error.code === "RESOURCE_NOT_FOUND")) ||
              ["FIELD_RECORD_CONFLICT", "FARM_MANAGEMENT_CONFLICT"].includes(error.code)) {
            await setFieldSyncResult(ownerId, record.id, {
              status: "blocked",
              error: error.status !== 404
                ? "Este registro ya está asociado a otros datos. Revisá la ficha de la finca."
                : "La finca ya no está disponible para esta cuenta. Revisá Mis fincas.",
            });
          } else {
            if (error.code === "FIELD_SYNC_UNAVAILABLE") {
              message = "El servicio todavía no tiene habilitada la sincronización. Los registros siguen en este dispositivo.";
            } else if (error.code === "FIELD_DATE_UNAVAILABLE") {
              message = "El servidor todavía no admite la fecha del riego. Tu registro sigue pendiente en este dispositivo.";
            } else {
              message = "La sincronización quedó pendiente. Podés volver a intentar cuando tengas conexión.";
            }
            break;
          }
        }
      }
    } catch {
      if (started) message = "No pudimos actualizar el registro local. Podés reintentar la sincronización.";
    } finally {
      if (started && mounted.current) {
        await reload();
        if (mounted.current) setSyncStatus({ busy: false, message, syncedCount });
      }
      syncing.current = false;
      if (syncRequested.current && mounted.current) void synchronize();
    }
  }, [ownerId, reload]);

  useEffect(() => {
    mounted.current = true;
    void reload();
    function onReturn() {
      if (document.visibilityState !== "visible") return;
      void reload();
      void sync();
    }
    window.addEventListener("online", onReturn);
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      mounted.current = false;
      window.removeEventListener("online", onReturn);
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [reload, sync]);

  useEffect(() => { void sync(); }, [sync, token]);

  return <FieldModeContext.Provider value={{ ownerId, accessUntil, data, storageError, reload, sync, syncStatus }}>
    {children}
  </FieldModeContext.Provider>;
}

export default function FieldModeProvider({ children }) {
  const { isLoggedIn, token } = useContext(AuthContext);
  const [access, setAccess] = useState(() => readFieldAccess(localStorage.getItem(FIELD_ACCESS_KEY)));
  useEffect(() => {
    let timer;
    function refresh() {
      clearTimeout(timer);
      const next = readFieldAccess(localStorage.getItem(FIELD_ACCESS_KEY));
      setAccess(next);
      if (next) timer = setTimeout(refresh, Math.max(1, next.expiresAt - Date.now()));
    }
    function onStorage(event) {
      if (event.key === FIELD_ACCESS_KEY || event.key === null) refresh();
    }
    refresh();
    window.addEventListener(FIELD_ACCESS_CHANGED, refresh);
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(FIELD_ACCESS_CHANGED, refresh);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const ownerId = isLoggedIn ? sessionOwnerId(token) : access?.ownerId;
  if (!realSimulationPreparation || !ownerId || !("indexedDB" in window) || !globalThis.crypto?.randomUUID) return children;
  return <AccountFieldMode key={ownerId} ownerId={ownerId} token={token}
    accessUntil={access?.ownerId === ownerId ? access.expiresAt : null}>{children}</AccountFieldMode>;
}
