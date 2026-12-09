const textFields = ["provincia", "departamento", "localidad_finca", "cultivo_principal", "sistema_riego", "observaciones"];

export const emptyFarmDraft = {
  nombre_finca: "",
  provincia: "",
  departamento: "",
  localidad_finca: "",
  superficie_ha: "",
  superficie_irrigada_ha: "",
  cultivo_principal: "",
  sistema_riego: "",
  observaciones: "",
};

export function farmDraft(farm) {
  return {
    ...Object.fromEntries(Object.keys(emptyFarmDraft).map(key => [key, String(farm[key] ?? "")])),
    superficie_ha: String(farm.superficie_ha ?? "").replace(".", ","),
    superficie_irrigada_ha: String(farm.superficie_irrigada_ha ?? "").replace(".", ","),
  };
}

function decimal(value, irrigated = false) {
  const trimmed = String(value ?? "").trim().replace(",", ".");
  if (!trimmed) return null;
  if (/^\d{1,7}(?:\.\d{1,3})?$/.test(trimmed) && (irrigated || Number(trimmed) > 0)) return trimmed;
}

export function irrigationShare(total, irrigated) {
  const surface = decimal(total);
  const irrigatedSurface = decimal(irrigated, true);
  if (surface == null || irrigatedSurface == null || Number(irrigatedSurface) > Number(surface)) return null;
  return Number(irrigatedSurface) / Number(surface);
}

export function farmPayload(draft, original = emptyFarmDraft) {
  const nombre_finca = draft.nombre_finca.trim();
  if (!nombre_finca) throw new Error("El nombre de la finca es obligatorio.");

  const surface = decimal(draft.superficie_ha);
  if (surface === undefined) throw new Error("Ingresá una superficie total mayor que cero, con hasta 7 dígitos enteros y 3 decimales.");
  const irrigated = decimal(draft.superficie_irrigada_ha, true);
  if (irrigated === undefined) throw new Error("Ingresá una superficie irrigada no negativa, con hasta 7 dígitos enteros y 3 decimales.");
  if (surface !== null && irrigated !== null && Number(irrigated) > Number(surface)) {
    throw new Error("La superficie irrigada no puede superar la superficie total.");
  }

  const values = { nombre_finca };
  for (const key of textFields) {
    if (draft[key] !== undefined && draft[key] !== original[key]) values[key] = draft[key].trim() || null;
  }
  if (draft.superficie_ha !== original.superficie_ha) values.superficie_ha = surface;
  if (draft.superficie_irrigada_ha !== original.superficie_irrigada_ha) values.superficie_irrigada_ha = irrigated;
  return values;
}

export function farmLocation(farm) {
  return [...new Set([farm.localidad_finca, farm.departamento, farm.provincia].filter(Boolean))].join(", ") || farm.ubicacion || "";
}
