import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyFarmDraft, farmDraft, farmLocation, farmPayload, irrigationShare } from "../src/utils/farmProfile.js";
import { formatFarmSurface } from "../src/utils/farmSurface.js";

test("el formulario normaliza decimales y envía los datos cargados", () => {
  assert.deepEqual(farmPayload({
    ...emptyFarmDraft,
    nombre_finca: " Viñedo ",
    provincia: "Mendoza",
    departamento: "San Martín",
    localidad_finca: " Alto Verde ",
    superficie_ha: "12,5",
    superficie_irrigada_ha: "10,0",
    cultivo_principal: "Vid",
    sistema_riego: "Por surcos",
    observaciones: "Cuartel norte",
  }), {
    nombre_finca: "Viñedo",
    provincia: "Mendoza",
    departamento: "San Martín",
    localidad_finca: "Alto Verde",
    superficie_ha: "12.5",
    superficie_irrigada_ha: "10.0",
    cultivo_principal: "Vid",
    sistema_riego: "Por surcos",
    observaciones: "Cuartel norte",
  });
});

test("una edición distingue campos sin modificar de campos borrados", () => {
  const farm = { nombre_finca: "Viñedo", ubicacion: "Ubicación anterior", superficie_ha: "12.500", superficie_irrigada_ha: "10.000", observaciones: "Notas" };
  const draft = farmDraft(farm);
  assert.deepEqual(farmPayload({ ...draft, observaciones: "", provincia: "Mendoza" }, draft), {
    nombre_finca: "Viñedo", observaciones: null, provincia: "Mendoza",
  });
  assert.equal(draft.superficie_ha, "12,500");
  assert.equal(farmLocation(farm), "Ubicación anterior");
  assert.equal(farmLocation({ ...farm, provincia: "Mendoza", departamento: "San Martín" }), "San Martín, Mendoza");
  const locationDraft = farmDraft({ ...farm, provincia: "Mendoza", departamento: "San Martín", localidad_finca: "Alto Verde" });
  assert.equal(farmLocation(locationDraft), "Alto Verde, San Martín, Mendoza");
  assert.deepEqual(farmPayload({ ...locationDraft, localidad_finca: "" }, locationDraft), {
    nombre_finca: "Viñedo", localidad_finca: null,
  });
});

test("la proporción usa ambos valores válidos y conserva el cero explícito", () => {
  assert.equal(irrigationShare("12,5", "10"), 0.8);
  assert.equal(irrigationShare("12,5", "0"), 0);
  assert.equal(irrigationShare("12,5", "12,5"), 1);
  assert.equal(irrigationShare("12,5", ""), null);
  assert.equal(irrigationShare("", "10"), null);
  assert.equal(irrigationShare("12,5", "12,501"), null);
  assert.equal(formatFarmSurface("0.000", { allowZero: true }), "0 ha");
  assert.equal(formatFarmSurface(null, { allowZero: true }), "Sin cargar");
  assert.throws(() => farmPayload({ ...emptyFarmDraft, nombre_finca: "Viñedo", superficie_ha: "10", superficie_irrigada_ha: "11" }), /no puede superar/);
});
