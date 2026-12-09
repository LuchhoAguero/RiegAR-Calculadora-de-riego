export function localIrrigationDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function parseLocalIrrigationDate(raw) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(raw) || raw.slice(0, 4) < "1000") return null;
  const date = new Date(raw);
  return Number.isFinite(date.getTime()) && localIrrigationDateInput(date) === raw ? date.toISOString() : null;
}
