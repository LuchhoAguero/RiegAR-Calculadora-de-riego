import { localIrrigationDateInput, parseLocalIrrigationDate } from "./irrigationDate.js";

export const taskStatuses = { pendiente: "Pendiente", en_progreso: "En progreso", completada: "Completada", cancelada: "Cancelada", vencida: "Vencida" };
export const taskCategories = {
  riego: "Riego", plagas: "Control de plagas", fertilizacion: "Fertilización", poda: "Poda", cosecha: "Cosecha",
  mantenimiento: "Mantenimiento", canales: "Limpieza de canales", filtros: "Revisión de filtros", malezas: "Control de malezas",
  inspeccion: "Inspección técnica", reparaciones: "Reparaciones", general: "Tarea general", otra: "Otra",
};
export const taskPriorities = { baja: "Baja", media: "Media", alta: "Alta", urgente: "Urgente" };
export const waterSources = { canal: "Canal", pozo: "Pozo", perforacion: "Perforación", reservorio: "Reservorio", red: "Red de riego", otra: "Otra" };
export const volumeMethods = { medido: "Medido", calculado: "Calculado", estimado: "Estimado", no_disponible: "Sin datos" };
export const frequencies = { diaria: "Diaria", semanal: "Semanal", mensual: "Mensual", intervalo: "Cada cierta cantidad de días" };
export const localDate = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short", timeZone: "America/Argentina/Buenos_Aires",
});
export const localTime = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires",
});
export const measurement = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 });

export function wateringFields(record) {
  return {
    realizadoEn: localIrrigationDateInput(record?.realizadoEn ?? new Date()),
    sector: record?.sector ?? "",
    duracionMin: String(record?.duracionMin ?? ""),
    volumenM3: String(record?.volumenM3 ?? ""),
    observaciones: record?.observaciones ?? "",
  };
}

export function fieldIssue(field, message) {
  return Object.assign(new Error(message), { field });
}

export function readMeasurement(raw, label, max = 1e9, field) {
  const text = raw.trim().replace(",", ".");
  if (!text) return null;
  if (!/^\d+(?:\.\d{1,3})?$/.test(text) || Number(text) <= 0 || Number(text) >= max) {
    throw fieldIssue(field, label + " debe ser un número positivo con hasta tres decimales.");
  }
  return Number(text);
}

export function wateringPayload(fields, now = Date.now()) {
  const date = parseLocalIrrigationDate(fields.realizadoEn);
  if (!date || Date.parse(date) > now) throw fieldIssue("realizadoEn", "Ingresá la fecha y hora de un riego que ya se realizó.");
  return {
    realizadoEn: date, sector: fields.sector.trim() || null,
    duracionMin: readMeasurement(fields.duracionMin, "La duración", 1e6, "duracionMin"),
    volumenM3: readMeasurement(fields.volumenM3, "El volumen", 1e9, "volumenM3"),
    observaciones: fields.observaciones.trim() || null,
  };
}

export function taskFields(task) {
  return {
    titulo: task?.titulo ?? "", tipo: task?.tipo ?? "general",
    programadaEn: localIrrigationDateInput(task?.programadaEn), observaciones: task?.observaciones ?? "",
  };
}

export function taskPayload(fields) {
  const titulo = fields.titulo.trim();
  const programadaEn = parseLocalIrrigationDate(fields.programadaEn);
  if (!titulo) throw fieldIssue("titulo", "Ingresá el título de la tarea.");
  if (fields.programadaEn && !programadaEn) throw fieldIssue("programadaEn", "Ingresá una fecha y hora previstas válidas.");
  return { titulo, tipo: fields.tipo, programadaEn, observaciones: fields.observaciones.trim() || null };
}
