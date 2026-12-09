export const FIELD_ACCESS_KEY = "riegar:field-access";
export const FIELD_ACCESS_CHANGED = "riegar:field-access-changed";
const fieldAccessDuration = 24 * 60 * 60 * 1000;

export function readFieldAccess(raw, now = Date.now()) {
  try {
    const access = JSON.parse(raw);
    if (Number.isSafeInteger(access?.ownerId) && access.ownerId > 0 &&
        Number.isSafeInteger(access.expiresAt) && access.expiresAt > now &&
        access.expiresAt <= now + fieldAccessDuration) return access;
  } catch { /* Ignore a damaged local access record. */ }
  return null;
}

export function enableFieldAccess(ownerId, now = Date.now()) {
  const expiresAt = now + fieldAccessDuration;
  localStorage.setItem(FIELD_ACCESS_KEY, JSON.stringify({ ownerId, expiresAt }));
  window.dispatchEvent(new Event(FIELD_ACCESS_CHANGED));
  return expiresAt;
}

export function clearFieldAccess(nextOwnerId = null) {
  const access = readFieldAccess(localStorage.getItem(FIELD_ACCESS_KEY));
  if (access && access.ownerId === nextOwnerId) return;
  localStorage.removeItem(FIELD_ACCESS_KEY);
  window.dispatchEvent(new Event(FIELD_ACCESS_CHANGED));
}
