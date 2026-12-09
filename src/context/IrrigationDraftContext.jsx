import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AuthContext } from "./AuthContext";
import { emptyValues } from "../utils/irrigationV2Form.js";
import { createSubmissionController } from "../utils/irrigationSubmission.js";
import { isSimulationSandbox, realSimulationPreparation } from "../utils/irrigationAvailability.js";
import { createIrrigationSimulation, getIrrigationCreationCapability } from "../services/apiService.js";
import { isTokenCurrent } from "./session.js";

export const IrrigationDraftContext = createContext(null);

function SessionDraft({ children, sessionToken }) {
  const [draft, updateDraft] = useState(null), draftRef = useRef(null);
  draftRef.current = draft;
  const [submission, setSubmission] = useState({ status: "idle", attempt: null, snapshot: null, message: "", fields: {} });
  const [availability, setAvailability] = useState({
    status: realSimulationPreparation ? "loading" : "disabled",
    message: realSimulationPreparation ? "Estamos preparando el simulador…" : "El guardado de simulaciones está desactivado.",
  });
  const [capabilityAttempt, setCapabilityAttempt] = useState(0);
  useEffect(() => {
    if (!realSimulationPreparation || !isTokenCurrent(sessionToken)) return;
    let current = true;
    setAvailability({ status: "loading", message: "Estamos preparando el simulador…" });
    getIrrigationCreationCapability(sessionToken).then(capability => {
      if (current && localStorage.getItem("token") === sessionToken) {
        setAvailability({ status: "enabled", message: "", fieldSync: capability.fieldSync === true, irrigationDate: capability.irrigationDate === true, wateringLink: capability.wateringLink === true });
      }
    }).catch(() => {
      if (current && localStorage.getItem("token") === sessionToken) setAvailability({ status: "disabled", message: "El guardado no está disponible en este momento." });
    });
    return () => { current = false; };
  }, [sessionToken, capabilityAttempt]);
  const refreshCapability = useCallback(() => setCapabilityAttempt(value => value + 1), []);
  const controller = useRef(null);
  if (!controller.current) controller.current = createSubmissionController({
    enabled: isSimulationSandbox() || realSimulationPreparation, real: realSimulationPreparation,
    send: async (fincaId, payload, irrigatedAt, riegoId, sectorId) => {
      const capability = realSimulationPreparation ? await getIrrigationCreationCapability(sessionToken) : undefined;
      return createIrrigationSimulation(fincaId, payload, capability, { irrigatedAt, riegoId, sectorId });
    },
    isCurrent: () => isTokenCurrent(sessionToken) && localStorage.getItem("token") === sessionToken,
    onChange: value => { setSubmission(value); if (value.status === "confirmed") updateDraft(null); },
  });
  useEffect(() => () => controller.current.dispose(), []);
  const setDraft = useCallback(update => { if (!controller.current.locked()) updateDraft(update); }, []);
  const start = useCallback((farm, watering = null) => {
    if (!controller.current.reset()) return;
    const values = emptyValues(), resolutions = {};
    if (watering?.duracionMin > 0) {
      const path = "irrigation.durationMin";
      values[path] = String(watering.duracionMin);
      resolutions[path] = { raw: values[path], kind: "decimal" };
    }
    updateDraft({ fincaId: String(farm.id), farmName: farm.nombre_finca, watering, values, initialValues: values, resolutions, step: 0, reached: 0 });
  }, []);
  const discard = useCallback(() => { if (controller.current.reset()) updateDraft(null); }, []);
  const submit = useCallback(irrigatedAt => {
    const current = draftRef.current;
    return current ? controller.current.submit(current.fincaId, current.values, current.resolutions,
      irrigatedAt, current.watering?.id, current.sectorId || undefined) : Promise.resolve(false);
  }, []);
  const authorizeRepeat = useCallback(() => controller.current.authorizeRepeat(), []);
  const clearField = useCallback(path => controller.current.clearField(path), []);
  const value = useMemo(() => ({ draft, setDraft, start, discard, submission, submit, authorizeRepeat, clearField, availability, refreshCapability, real: realSimulationPreparation }), [draft, setDraft, start, discard, submission, submit, authorizeRepeat, clearField, availability, refreshCapability]);
  return <IrrigationDraftContext.Provider value={value}>{children}</IrrigationDraftContext.Provider>;
}

export default function IrrigationDraftProvider({ children }) {
  const { token, isLoggedIn } = useContext(AuthContext);
  // Un único estado en memoria, nuevo para cada sesión; nunca se persiste el borrador.
  return <SessionDraft key={isLoggedIn ? token : "signed-out"} sessionToken={token}>{children}</SessionDraft>;
}
