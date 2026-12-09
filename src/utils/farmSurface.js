const hectares = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 });

export function farmSurface(value, { allowZero = false } = {}) {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) && (number > 0 || (allowZero && number === 0)) ? number : null;
}

export function formatFarmSurface(value, options) {
  const surface = farmSurface(value, options);
  return surface === null ? "Sin cargar" : hectares.format(surface) + " ha";
}
