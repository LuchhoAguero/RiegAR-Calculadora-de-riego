import { ApiError } from "../services/apiService.js";
import { V1_CONTRACT, V1_MODEL, V1_SOURCE } from "./irrigationV1Results.js";
import { V2_CONTRACT, V2_MODEL, V2_SOURCE, record, jsonData, isSimulationIdentity } from "./irrigationV2Results.js";

export const HISTORY_LIMIT = 20;

const INVALID_HISTORY_RESPONSE = "INVALID_HISTORY_RESPONSE";
const supportedContract = contract => contract === V1_CONTRACT || contract === V2_CONTRACT;

function validHistoryItem(item) {
  if (!record(item) || !isSimulationIdentity(item.simulation) || !record(item.model) || !record(item.summary) ||
    !["contractVersion", "modelVersion", "sourceHash"].every(key => typeof item.model[key] === "string" && item.model[key].trim())) return false;
  const { contractVersion, modelVersion, sourceHash } = item.model;
  if (!supportedContract(contractVersion)) return true;
  if (modelVersion !== (contractVersion === V1_CONTRACT ? V1_MODEL : V2_MODEL) || sourceHash !== (contractVersion === V1_CONTRACT ? V1_SOURCE : V2_SOURCE)) return false;
  const summary = item.summary;
  for (const [key, min, positive, max] of [["targetDepthMm", 0], ["appliedVolumeL", 0, true], ["applicationEfficiencyPct", 0, false, 100]]) {
    const value = summary[key];
    if (typeof value !== "number" || !Number.isFinite(value) || (positive ? value <= min : value < min) || (max !== undefined && value > max)) return false;
  }
  const d = summary.diagnostics;
  if (!record(d) || !Number.isSafeInteger(d.count) || d.count < 0 || !Array.isArray(d.severities) || d.severities.some(s => !["info", "warning"].includes(s)) || new Set(d.severities).size !== d.severities.length || (d.count === 0 ? d.severities.length !== 0 : !d.severities.length || d.severities.length > d.count)) return false;
  if (contractVersion === V2_CONTRACT) {
    return Number.isSafeInteger(summary.furrowCount) && summary.furrowCount >= 1 &&
      Number.isFinite(summary.totalAppliedVolumeL) && summary.totalAppliedVolumeL > 0;
  }
  return !Object.hasOwn(summary, "furrowCount") && !Object.hasOwn(summary, "totalAppliedVolumeL");
}

export function validateRecentSimulations(response) {
  if (!record(response) || !jsonData(response) || !Array.isArray(response.items) || response.items.length > 5 ||
    response.items.some(item => !validHistoryItem(item) || !supportedContract(item.model.contractVersion) ||
      typeof item.farmName !== "string" || !item.farmName.trim())) {
    throw new ApiError("Las simulaciones recientes contienen datos inválidos.", { code: INVALID_HISTORY_RESPONSE });
  }
  return response.items;
}

export function validateFarmSimulationOverview(response, fincaId) {
  if (!record(response) || !jsonData(response)) {
    throw new ApiError("El resumen de simulaciones contiene datos inválidos.", { code: INVALID_HISTORY_RESPONSE });
  }
  const { count, averageEfficiencyPct, items } = response;
  if (!Number.isSafeInteger(count) || count < 0 ||
      (count === 0 ? averageEfficiencyPct !== null : !Number.isFinite(averageEfficiencyPct) || averageEfficiencyPct < 0 || averageEfficiencyPct > 100) ||
      !Array.isArray(items) || items.length !== Math.min(count, 5) ||
      items.some(item => !validHistoryItem(item) || !supportedContract(item.model.contractVersion) ||
        String(item.simulation.fincaId) !== String(fincaId))) {
    throw new ApiError("El resumen de simulaciones contiene datos inválidos.", { code: INVALID_HISTORY_RESPONSE });
  }
  return response;
}

export function validateHistoryPage(page, fincaId) {
  const fail = () => { throw new ApiError("El historial recibido está incompleto o contiene datos inválidos. Volvé a consultar.", { code: "INVALID_HISTORY_RESPONSE" }); };
  try {
    if (!record(page) || !jsonData(page) || !Array.isArray(page.items) || !record(page.pagination)) return fail();
    const { limit, hasMore, nextCursor } = page.pagination;
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || page.items.length > limit || typeof hasMore !== "boolean" ||
      (hasMore ? typeof nextCursor !== "string" || !nextCursor.length || !page.items.length : nextCursor !== null)) return fail();
    if (page.items.some(item => !validHistoryItem(item) || String(item.simulation.fincaId) !== String(fincaId))) return fail();
    return page;
  } catch (error) { if (error instanceof ApiError) throw error; return fail(); }
}
export function appendHistory(previous, incoming) {
  const seen = new Set(previous.map(item => item.simulation.id));
  const result = [...previous];
  for (const item of incoming) if (!seen.has(item.simulation.id)) { seen.add(item.simulation.id); result.push(item); }
  return result;
}
export function readErrorMessage(error) {
  if (error.status === 404) return "El recurso no está disponible para esta sesión o no tenés permiso para consultarlo.";
  if (error.code === "NETWORK_ERROR") return "No se pudo conectar con el servidor. Volvé a consultar cuando tengas conexión.";
  return error.message;
}
