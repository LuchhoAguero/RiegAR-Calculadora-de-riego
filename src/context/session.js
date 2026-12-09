export const SESSION_INVALIDATED = "riegar:session-invalidated";

// Comprobación de UX: la firma y los permisos siempre los valida el backend.
function tokenClaims(token) {
  try {
    if (typeof token !== "string" || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload));
  } catch {
    return null;
  }
}

export function tokenExpiresAt(token) {
  const exp = tokenClaims(token)?.exp;
  return typeof exp === "number" && Number.isFinite(exp * 1000) ? exp * 1000 : null;
}

export function sessionOwnerId(token) {
  const userId = tokenClaims(token)?.userId;
  return Number.isSafeInteger(userId) && userId > 0 && userId <= 4294967295 ? userId : null;
}

export function isTokenCurrent(token, now = Date.now()) {
  const expiresAt = tokenExpiresAt(token);
  return expiresAt !== null && expiresAt > now;
}

export function invalidateSession(requestToken) {
  // Una respuesta vieja no invalida un login posterior.
  if (requestToken && localStorage.getItem("token") === requestToken) {
    localStorage.removeItem("token");
    window.dispatchEvent(new Event(SESSION_INVALIDATED));
  }
}
