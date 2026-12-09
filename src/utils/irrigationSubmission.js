import { FIELDS, buildV2Payload } from "./irrigationV2Form.js";
import { inspectV2Snapshot } from "./irrigationV2Results.js";

export const UNCERTAIN_MESSAGE = "La simulación puede haberse guardado. Revisá el historial de tu finca antes de volver a intentarlo.";
const copy = value => JSON.parse(JSON.stringify(value));
function freeze(value) {
  if (value && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
const valueAt = (input, path) => path.split(".").reduce((value, key) => value?.[key], input);
const text = value => value === undefined || value === null ? null : value.trim() || null;
const inputField = path => typeof path === "string" ? path.replace(/^(?:body|input)\./, "") : undefined;
export function compareSubmissionInputs(attempt, snapshot) {
  if (!attempt || String(snapshot?.simulation?.fincaId) !== attempt.fincaId || inspectV2Snapshot(snapshot).status !== "supported") return null;
  const rows = FIELDS.map(field => {
    const sent = field.path === "name" ? attempt.payload.name : valueAt(attempt.payload, field.path);
    const stored = field.path === "name" ? snapshot.simulation.name : valueAt(snapshot.input, field.path);
    const expected = field.type === "text" ? text(sent) : sent;
    const received = field.type === "text" ? text(stored) : stored;
    return { field, sent: expected, stored: received, matches: expected === received };
  });
  if (attempt.irrigatedAt !== undefined) {
    const stored = snapshot.simulation.irrigatedAt ?? null;
    rows.push({ field: { path: "irrigatedAt", label: "Fecha y hora del riego" },
      sent: attempt.irrigatedAt, stored, matches: attempt.irrigatedAt === stored });
  }
  return rows;
}
export function verifiedCreation(snapshot, attempt) {
  const comparison = compareSubmissionInputs(attempt, snapshot);
  return Boolean(comparison && comparison.every(row => row.matches) &&
    (attempt.riegoId === undefined || String(snapshot.simulation.riegoId) === String(attempt.riegoId)) &&
    (attempt.sectorId === undefined || String(snapshot.simulation.sectorId) === String(attempt.sectorId)));
}
export function verifiedFieldCreation(snapshot, record) {
  return verifiedCreation(snapshot, { fincaId: record.farmId, payload: record.payload, irrigatedAt: record.irrigatedAt });
}
export function submissionError(error) {
  if (error?.phase === "capability" || error?.code === "SIMULATION_CAPABILITY_MISMATCH") return { status: "denied", message: "El simulador no respondió antes de guardar. Tu borrador sigue disponible.", fields: {} };
  if (error?.status === 409 && error.code === "PILOT_ALREADY_SAVED") {
    return { status: "pilot-spent", message: "Tu cuenta ya guardó la simulación disponible. Podés volver a verla en el historial de la finca donde la guardaste.", fields: {} };
  }
  if (error?.code === "SIMULATION_CREATION_DISABLED") return { status: "denied", message: "El guardado está desactivado para esta sesión.", fields: {} };
  if (["FIELD_DATE_UNAVAILABLE", "WATERING_LINK_UNAVAILABLE"].includes(error?.code)) return { status: "denied", message: error.message, fields: {} };
  if (["NETWORK_ERROR", "INVALID_RESPONSE"].includes(error?.code)) return { status: "uncertain", message: UNCERTAIN_MESSAGE, fields: {} };
  const rejected = (error?.status === 400 && ["INVALID_REQUEST", "INVALID_ROUTE_PARAMETER", "INVALID_APPLICATION_INPUT", "INVALID_IRRIGATION_INPUT", "invalid_input"].includes(error.code)) ||
    (error?.status === 422 && error.code === "IRRIGATION_MODEL_INCONSISTENCY");
  if (rejected) {
    const fields = {};
    const errors = Array.isArray(error.errors) ? error.errors : [];
    for (const item of [...errors, ...(error.field ? [{ field: error.field, message: error.message }] : [])]) {
      const path = inputField(item.field);
      if ((path === "irrigatedAt" || FIELDS.some(field => field.path === path)) && typeof item.message === "string") fields[path] = item.message;
    }
    const issues = errors.filter(item => typeof item.message === "string" && !Object.hasOwn(fields, inputField(item.field))).map(item => ({ field: item.field, message: item.message }));
    return { status: "rejected", message: error.message, fields, issues };
  }
  if ([401, 403, 404].includes(error?.status)) return { status: "denied", message: error.status === 404 ? "La finca no está disponible para esta sesión o no tenés permiso para usarla." : error.message, fields: {} };
  return { status: "uncertain", message: UNCERTAIN_MESSAGE, fields: {} };
}

// Un único intento por proveedor de sesión. Ningún timer, retry o persistencia.
export function createSubmissionController({ enabled, send, isCurrent, onChange, now = () => Date.now(), real = false }) {
  let state = { status: "idle", attempt: null, snapshot: null, message: "", fields: {} }, sequence = 0, disposed = false;
  const current = () => !disposed && isCurrent();
  const publish = next => { state = next; if (current()) onChange(state); };
  return {
    getState: () => state,
    locked: () => ["pending", "uncertain"].includes(state.status),
    reset() {
      if (state.status === "pending") return false;
      if (state.status === "pilot-spent") return true;
      sequence++; publish({ status: "idle", attempt: null, snapshot: null, message: "", fields: {} }); return true;
    },
    authorizeRepeat() {
      if (!current() || state.status !== "uncertain") return false;
      publish({ ...state, status: "ready", message: "Pulsá Calcular y guardar para volver a intentarlo. Si el primer guardado se completó, podrías duplicar la simulación." }); return true;
    },
    clearField(path) {
      if (state.status !== "rejected" || !Object.hasOwn(state.fields, path)) return;
      const fields = { ...state.fields }; delete fields[path]; publish({ ...state, fields });
    },
    dispose() { disposed = true; sequence++; state = { status: "idle", attempt: null, snapshot: null, message: "", fields: {} }; },
    async submit(fincaId, values, resolutions, irrigatedAt, riegoId, sectorId) {
      if (!current() || !enabled || ["pending", "uncertain", "confirmed", "pilot-spent"].includes(state.status)) return false;
      const built = buildV2Payload(values, resolutions);
      if (!built.ok) { publish({ ...state, status: "rejected", message: "Revisá los datos indicados antes de enviar.", fields: built.errors }); return false; }
      const request = ++sequence, attempt = freeze({
        fincaId: String(fincaId), payload: copy(built.payload), startedAt: now(),
        ...(irrigatedAt !== undefined && { irrigatedAt }),
        ...(riegoId !== undefined && { riegoId }),
        ...(sectorId !== undefined && { sectorId }),
      });
      publish({ status: "pending", attempt, snapshot: null, message: "Estamos calculando y guardando los resultados. Puede tardar unos segundos.", fields: {}, issues: [] });
      try {
        const extras = sectorId !== undefined ? [irrigatedAt, riegoId, sectorId]
          : riegoId !== undefined ? [irrigatedAt, riegoId] : irrigatedAt !== undefined ? [irrigatedAt] : [];
        const response = await send(fincaId, attempt.payload, ...extras);
        if (!current() || request !== sequence) return false;
        if (!verifiedCreation(response, attempt)) { publish({ ...state, status: "uncertain", message: UNCERTAIN_MESSAGE }); return false; }
        publish({ ...state, status: "confirmed", snapshot: freeze(copy(response)), message: real ? "Podés volver a ver los resultados en el historial de tu finca." : "Resultado guardado en la demostración local." });
        return true;
      } catch (error) {
        if (current() && request === sequence) publish({ ...state, ...submissionError(error) });
        return false;
      }
    },
  };
}
