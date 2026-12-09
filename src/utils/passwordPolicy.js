export const PASSWORD_HINT = "Usá al menos 8 caracteres e incluí una mayúscula y una minúscula.";

export function newPasswordError(value) {
  if (!value) return "Ingresá una contraseña.";
  if (new TextEncoder().encode(value).length > 72) return "La contraseña es demasiado larga. Probá una más corta.";
  if ([...value].length < 8) return "Usá al menos 8 caracteres.";
  if (!/\p{Lu}/u.test(value) || !/\p{Ll}/u.test(value)) {
    return "Incluí una mayúscula y una minúscula.";
  }
  return null;
}
